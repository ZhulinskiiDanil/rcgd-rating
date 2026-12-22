import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  groupPlacements,
  placementTitle,
  readStoredMovements,
  withoutHistoryQuotes,
  type LevelMovement,
} from "../services/list-events";

export const placementRevision = "placementGroups20261222";
interface Row {
  id: number;
  actorId: number | null;
  entityId: number | null;
  title: string;
  createdAt: string;
  updatedAt: string | null;
  afterJson: string | null;
  movements: LevelMovement[];
}

export function snapshotBeforeGrouping(db: Database.Database) {
  const folder = join(dirname(db.name), "backups");
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = join(
    folder,
    "before-placement-groups-" + Date.now() + ".sqlite",
  );
  db.prepare("VACUUM INTO ?").run(file);
  const snapshot = new Database(file, { readonly: true, fileMustExist: true });
  try {
    if (
      snapshot.pragma("integrity_check", { simple: true }) !== "ok" ||
      snapshot.prepare("SELECT count(*) FROM changes").pluck().get() !==
        db.prepare("SELECT count(*) FROM changes").pluck().get()
    )
      throw new Error(
        "Проверка резервной копии не пройдена. История не изменена.",
      );
  } finally {
    snapshot.close();
  }
  return file;
}

export function migratePlacementGroups(db: Database.Database) {
  if (db.prepare("SELECT 1 FROM settings WHERE key=?").get(placementRevision))
    return;
  if (
    process.env.RAILWAY_VOLUME_MOUNT_PATH &&
    db.prepare("SELECT 1 FROM changes LIMIT 1").get()
  )
    snapshotBeforeGrouping(db);
  db.transaction(() => {
    const rows = db
      .prepare(
        "SELECT id,actorId,entityId,title,createdAt,updatedAt,afterJson FROM changes WHERE public=1 AND kind='level' AND deletedAt IS NULL ORDER BY createdAt,id",
      )
      .all() as Row[];
    const history = db.prepare(
      "SELECT h.levelId,l.name,h.fromRank,h.toRank,h.fromTier,h.toTier,coalesce(h.note,'') AS note FROM levelHistory h JOIN levels l ON l.id=h.levelId WHERE h.changeId=? AND h.deletedAt IS NULL",
    );
    const replaceTitle = db.prepare("UPDATE changes SET title=? WHERE id=?");
    const save = db.prepare(
      "UPDATE changes SET title=?,afterJson=? WHERE id=?",
    );
    const moveHistory = db.prepare(
      "UPDATE levelHistory SET changeId=? WHERE changeId=?",
    );
    const updateNote = db.prepare(
      "UPDATE levelHistory SET note=? WHERE changeId=? AND levelId=? AND noteEdited=0 AND deletedAt IS NULL",
    );
    const moveRating = db.prepare(
      "UPDATE ratingHistory SET changeId=? WHERE changeId=?",
    );
    const copyCauses = db.prepare(
      "INSERT OR IGNORE INTO ratingHistoryCauses(historyId,changeId) SELECT historyId,? FROM ratingHistoryCauses WHERE changeId=?",
    );
    const retireCauses = db.prepare(
      "DELETE FROM ratingHistoryCauses WHERE changeId=?",
    );
    const retire = db.prepare(
      "UPDATE changes SET deletedAt=?,public=0 WHERE id=?",
    );
    const when = new Date().toISOString();
    let joined = 0;
    let batch: Row[] = [];
    const flush = () => {
      if (!batch.length) return;
      const bySubject = new Map(batch.map((row) => [row.entityId, row]));
      if (bySubject.size !== batch.length) {
        batch = [];
        return;
      }
      const movements = new Map<number, LevelMovement>();
      for (const row of batch)
        for (const m of row.movements) movements.set(m.levelId, m);
      const groups = groupPlacements(batch, [...movements.values()]);
      for (const event of groups) {
        if (event.members.length < 2) continue;
        const parent = bySubject.get(event.entityId)!;
        const own = new Map(parent.movements.map((m) => [m.levelId, m]));
        for (const childId of event.members.slice(1)) {
          const child = bySubject.get(childId)!;
          for (const m of child.movements) own.set(m.levelId, m);
          const displaced = movements.get(childId)!;
          own.set(childId, displaced);
          moveHistory.run(parent.id, child.id);
          updateNote.run(displaced.note, parent.id, childId);
          moveRating.run(parent.id, child.id);
          copyCauses.run(parent.id, child.id);
          retireCauses.run(child.id);
          // Keep the old row and its initial text for auditability and rollback.
          retire.run(when, child.id);
          joined++;
        }
        const original = readStoredMovements(parent.afterJson).length
          ? JSON.parse(parent.afterJson!)
          : {};
        save.run(
          event.title,
          JSON.stringify({ ...original, movements: [...own.values()] }),
          parent.id,
        );
      }
      batch = [];
    };
    for (const row of rows) {
      const title = placementTitle(row.title);
      if (title !== row.title) {
        replaceTitle.run(title, row.id);
        row.title = title;
      }
      if (row.updatedAt || row.entityId === null) continue; // Preserve editorial text and dates.
      row.movements = readStoredMovements(row.afterJson);
      if (!row.movements.length) {
        if (row.afterJson && row.afterJson !== "null") continue;
        row.movements = history.all(row.id) as LevelMovement[];
      }
      const m = row.movements.find((m) => m.levelId === row.entityId);
      if (!m) continue;
      const drop =
        / вылетает в (Legacy|Extended) list$/.test(row.title) &&
        m.fromRank !== null;
      const placement =
        m.fromRank === null &&
        m.fromTier === null &&
        row.title.includes(" поставлен в топ на ");
      if (!drop && !placement) continue;
      const last = batch.at(-1);
      const start = batch[0];
      // The old splitter copied the timestamp exactly. On newer direct inserts
      // SQLite could tick in between writes. Require a matching stored cause then.
      if (
        start &&
        last &&
        (row.actorId !== start.actorId ||
          (row.createdAt !== start.createdAt &&
            !(
              row.id === last.id + 1 &&
              Date.parse(row.createdAt) - Date.parse(start.createdAt) <= 1000 &&
              (drop
                ? batch.some((r) =>
                    r.movements.some(
                      (v) =>
                        v.fromRank === null &&
                        v.toRank !== null &&
                        m.note.includes(
                          withoutHistoryQuotes(v.name) +
                            " поставлен выше этого уровня",
                        ),
                    ),
                  )
                : row.movements.some(
                    (v) =>
                      v.fromRank === null &&
                      v.toRank !== null &&
                      start.movements.some((h) =>
                        h.note.includes(
                          withoutHistoryQuotes(v.name) +
                            " поставлен выше этого уровня",
                        ),
                      ),
                  ))
            )))
      )
        flush();
      batch.push(row);
    }
    flush();
    db.prepare("INSERT INTO settings(key,value) VALUES(?,?)").run(
      placementRevision,
      JSON.stringify({ when, joined }),
    );
  })();
}
