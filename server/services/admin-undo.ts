import { reconcileList } from "../../shared/utils/rating";
import type { DataSet } from "../../shared/types/domain";
import { refreshRegionalVictorFlags } from "../database/record-controls";
import type Database from "better-sqlite3";
import { createError } from "h3";
import { randomUUID } from "node:crypto";

type DB = Database.Database;
type Row = Record<string, string | number | null>;
type Patch = { table: string; key: Row; before: Row | null; after: Row | null };
const keys: Record<string, string[]> = {
  levels: ["id"],
  players: ["id"],
  districts: ["id"],
  districtExtras: ["id"],
  records: ["id"],
  accounts: ["id"],
  changes: ["id"],
  levelHistory: ["id"],
  ratingHistory: ["id"],
  ratingHistoryCauses: ["historyId", "changeId"],
  deletedRecordImports: ["playerId", "levelId"],
  settings: ["key"],
};
const accountColumns = new Set([
  "id",
  "login",
  "nickname",
  "adminContact",
  "headAdmin",
  "seniorAdmin",
  "disabled",
  "permissions",
  "avatarLocked",
  "avatarUrl",
]);
const trackedSettings = [
  "coreUpdatedAt",
  "videoDatesUpdatedAt",
  "globalUpdatedAt",
  "newsHidden",
  "mikaGlobalCutoff",
  "sheetImported",
  "playersSheetImported",
  "districtsSheetImported",
];
const privateKinds = [
  "record",
  "record-date",
  "admin-edit",
  "account",
  "district-extra",
  "extra-delete",
  "player-delete",
  "record-delete",
  "level-exclusion",
  "history-create",
  "history-edit",
  "history-delete",
  "restore",
  "player-district",
  "sync",
  "news-visibility",
];
const initialized = new WeakSet<DB>();
const active = new WeakSet<DB>();
export function migrateAudit(db: DB) {
  db.exec(`CREATE TABLE IF NOT EXISTS adminActions (
    changeId INTEGER PRIMARY KEY REFERENCES changes(id) ON DELETE CASCADE, patches TEXT NOT NULL, blocked TEXT, undoneBy INTEGER, undoneAt TEXT
  );
  CREATE TABLE IF NOT EXISTS auditLinks (changeId INTEGER PRIMARY KEY REFERENCES changes(id) ON DELETE CASCADE,actionId INTEGER NOT NULL REFERENCES adminActions(changeId) ON DELETE CASCADE);`);
}
function columns(db: DB, table: string) {
  if (!Object.hasOwn(keys, table)) throw new Error("Неизвестный тип записи");
  return (
    db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]
  )
    .map((c) => c.name)
    .filter((k) => table !== "accounts" || accountColumns.has(k));
}
// Connection-local triggers capture only rows written inside a synchronous admin transaction.
// Auth secrets never enter the journal. Ordinary scheduler runs create no snapshots.
function prepareCapture(db: DB) {
  if (initialized.has(db)) return;
  db.exec(
    "CREATE TEMP TABLE captureEnabled(active INTEGER); CREATE TEMP TABLE captureRows(tbl TEXT,oldRow TEXT,newRow TEXT)",
  );
  for (const [table] of Object.entries(keys)) {
    const fields = columns(db, table);
    const object = (side: string) =>
      "json_object(" +
      fields.map((key) => `'${key}',${side}."${key}"`).join(",") +
      ")";
    for (const action of ["INSERT", "DELETE", "UPDATE"]) {
      const side = action === "DELETE" ? "OLD" : "NEW";
      const condition =
        table === "changes"
          ? ` AND ${side}.kind IN ('level','player-rating','district-rating','news')`
          : table === "settings"
            ? ` AND ${side}.key IN ('${trackedSettings.join("','")}')`
            : "";
      const changed =
        action === "UPDATE"
          ? ` AND (${fields.map((key) => `OLD."${key}" IS NOT NEW."${key}"`).join(" OR ")})`
          : "";
      db.exec(`CREATE TEMP TRIGGER audit_${table}_${action} AFTER ${action} ON main."${table}"
        WHEN EXISTS(SELECT 1 FROM captureEnabled)${condition}${changed}
        BEGIN INSERT INTO captureRows VALUES('${table}',${action === "INSERT" ? "NULL" : object("OLD")},${action === "DELETE" ? "NULL" : object("NEW")}); END;`);
    }
  }
  initialized.add(db);
}
function patchesFor(db: DB) {
  const patches: Patch[] = [];
  for (const r of db
    .prepare("SELECT tbl,oldRow,newRow FROM captureRows ORDER BY rowid")
    .iterate() as Iterable<{
    tbl: string;
    oldRow: string | null;
    newRow: string | null;
  }>) {
    const before: Row | null = r.oldRow ? JSON.parse(r.oldRow) : null;
    const after: Row | null = r.newRow ? JSON.parse(r.newRow) : null;
    const key = Object.fromEntries(
      keys[r.tbl]!.map((k) => [k, (before ?? after)![k]!]),
    );
    if (before && after)
      for (const k of Object.keys(before))
        if (before[k] === after[k]) {
          delete before[k];
          delete after[k];
        }
    patches.push({ table: r.tbl, key, before, after });
  }
  return patches;
}
export function withAudit<T>(
  db: DB,
  actorId: number | null,
  reason: string,
  run: () => T,
): T {
  if (!actorId || active.has(db)) return run();
  prepareCapture(db);
  active.add(db);
  try {
    return db.transaction(() => {
      const first = db
        .prepare("SELECT IFNULL(MAX(id),0) FROM changes")
        .pluck()
        .get() as number;
      db.exec("DELETE FROM captureRows; INSERT INTO captureEnabled VALUES (1)");
      const result = run();
      db.exec("DELETE FROM captureEnabled");
      const patches = patchesFor(db);
      db.exec("DELETE FROM captureRows");
      if (reason.startsWith("Синхронизация"))
        db.prepare(
          "INSERT INTO changes(kind,title,actorId,public) VALUES('sync',?,?,0)",
        ).run(reason + " завершена", actorId);
      const logs = (
        db
          .prepare(
            "SELECT id,kind,afterJson FROM changes WHERE actorId=? AND id>? AND public=0 ORDER BY id",
          )
          .all(actorId, first) as {
          id: number;
          kind: string;
          afterJson: string | null;
        }[]
      ).filter((l) => privateKinds.includes(l.kind));
      const main = logs.find((log) => log.kind === "sync") ?? logs[0];
      if (main) {
        let blocked = patches.length ? null : "Данные не изменились";
        if (
          main.kind === "account" &&
          main.afterJson &&
          JSON.parse(main.afterJson).unlinkDiscord
        )
          blocked =
            "Привязку Discord можно восстановить только через вход владельца";
        db.prepare(
          "INSERT INTO adminActions(changeId,patches,blocked) VALUES(?,?,?)",
        ).run(main.id, JSON.stringify(patches), blocked);
        for (const entry of logs)
          if (entry !== main)
            db.prepare("INSERT INTO auditLinks VALUES(?,?)").run(
              entry.id,
              main.id,
            );
      }
      return result;
    })();
  } finally {
    active.delete(db);
  }
}
const conflict = () =>
  createError({
    statusCode: 409,
    message:
      "Запись или связанные данные изменились позже. Отмена остановлена, данные сохранены.",
  });
function restore(db: DB, patch: Patch) {
  const { table, key, before, after } = patch;
  const valid = columns(db, table);
  if (
    ![
      ...Object.keys(key),
      ...Object.keys(before ?? {}),
      ...Object.keys(after ?? {}),
    ].every((k) => valid.includes(k)) ||
    JSON.stringify(Object.keys(key)) !== JSON.stringify(keys[table])
  )
    throw conflict();
  const where = Object.keys(key)
    .map((k) => `"${k}"=?`)
    .join(" AND ");
  const current = db
    .prepare(`SELECT * FROM "${table}" WHERE ${where}`)
    .get(...Object.values(key)) as Row | undefined;
  if (
    after
      ? !current || Object.entries(after).some(([k, v]) => current[k] !== v)
      : !!current
  )
    throw conflict();
  if (!before) {
    // Avoid cascading a newly added relationship or erasing an unrelated later edit.
    if (table === "accounts") throw conflict();
    if (
      table === "levels" &&
      db.prepare("SELECT 1 FROM levels WHERE equivalentToId=?").get(key.id)
    )
      throw conflict();
    if (
      table === "players" &&
      db
        .prepare("SELECT 1 FROM levels WHERE verificationPlayerId=?")
        .get(key.id)
    )
      throw conflict();
    if (
      table === "ratingHistory" &&
      db
        .prepare("SELECT 1 FROM ratingHistoryCauses WHERE historyId=?")
        .get(key.id)
    )
      throw conflict();
    db.prepare(`DELETE FROM "${table}" WHERE ${where}`).run(
      ...Object.values(key),
    );
  } else if (!after) {
    const fields = Object.keys(before);
    db.prepare(
      `INSERT INTO "${table}" ("${fields.join('","')}") VALUES(${fields.map(() => "?")})`,
    ).run(...Object.values(before));
  } else {
    db.prepare(
      `UPDATE "${table}" SET ${Object.keys(before).map((k) => `"${k}"=?`)} WHERE ${where}`,
    ).run(...Object.values(before), ...Object.values(key));
    if (table === "accounts")
      db.prepare("UPDATE accounts SET sessionKey=? WHERE id=?").run(
        randomUUID(),
        key.id,
      );
  }
}
export function actionInfo(db: DB, id: number) {
  return db
    .prepare(
      "SELECT a.*,c.title FROM adminActions a JOIN changes c ON c.id=a.changeId WHERE a.changeId=?",
    )
    .get(id) as
    | {
        patches: string;
        blocked: string | null;
        undoneAt: string | null;
        title: string;
      }
    | undefined;
}
export function undoAction(db: DB, id: number, actorId: number) {
  return db.transaction(() => {
    if (
      !db
        .prepare(
          "SELECT 1 FROM accounts WHERE id=? AND headAdmin=1 AND disabled=0",
        )
        .get(actorId)
    )
      throw createError({
        statusCode: 403,
        message: "Доступ только главному администратору",
      });
    const action = actionInfo(db, id);
    if (!action || action.blocked || action.undoneAt) throw conflict();
    const patches = JSON.parse(action.patches) as Patch[];
    try {
      for (const patch of patches.reverse()) {
        if (
          patch.table === "ratingHistory" &&
          !patch.before &&
          db
            .prepare(
              "SELECT 1 FROM ratingHistory WHERE entityType=? AND entityId=? AND id>? AND deletedAt IS NULL",
            )
            .get(patch.after!.entityType, patch.after!.entityId, patch.key.id)
        )
          throw conflict();
        if (
          patch.table === "levelHistory" &&
          !patch.before &&
          db
            .prepare(
              "SELECT 1 FROM levelHistory WHERE levelId=? AND id>? AND deletedAt IS NULL",
            )
            .get(patch.after!.levelId, patch.key.id)
        )
          throw conflict();
        restore(db, patch);
      }
      if (
        !db
          .prepare(
            "SELECT 1 FROM accounts a WHERE headAdmin=1 AND disabled=0 AND (a.passwordHash IS NOT NULL OR EXISTS (SELECT 1 FROM identities i WHERE i.accountId=a.id))",
          )
          .get()
      )
        throw conflict();
      if (
        patches.some((p) =>
          ["levels", "players", "records", "districts"].includes(p.table),
        )
      ) {
        const data = {
          levels: db.prepare("SELECT * FROM levels").all(),
          players: db.prepare("SELECT * FROM players").all(),
          records: db.prepare("SELECT * FROM records").all(),
          districts: [],
          extras: [],
        } as DataSet;
        const affected = new Set(
          patches.filter((p) => p.table === "levels").map((p) => p.key.id),
        );
        const resolved = reconcileList(data);
        if (
          data.levels.some(
            (level, i) =>
              affected.has(level.id) &&
              (resolved[i]!.localRank !== level.localRank ||
                resolved[i]!.status !== level.status),
          )
        )
          throw conflict();
        refreshRegionalVictorFlags(db);
      }
    } catch {
      throw conflict();
    }
    const stamp = new Date().toISOString();
    db.prepare(
      "UPDATE adminActions SET undoneAt=?,undoneBy=? WHERE changeId=?",
    ).run(stamp, actorId, id);
    db.prepare(
      "INSERT INTO changes(kind,entityId,title,actorId,public) VALUES('admin-undo',?,?,?,0)",
    ).run(id, "Отменено действие №" + id + " · " + action.title, actorId);
    return { ok: true };
  })();
}
export type { Patch };
