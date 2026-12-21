import type Database from "better-sqlite3";
import {
  readStoredMovements,
  withoutHistoryQuotes,
  type LevelMovement,
} from "../services/list-events";
import { refreshRegionalVictorFlags } from "./record-controls";

type EventRow = {
  id: number;
  entityId: number;
  actorId: number | null;
  title: string;
  createdAt: string;
  updatedAt: string | null;
  beforeJson: string | null;
  afterJson: string | null;
};
function snapshot(value: string | null) {
  try {
    const row = JSON.parse(value || "null");
    if (
      row &&
      (row.rank === null || Number.isInteger(row.rank)) &&
      Number.isFinite(row.score)
    )
      return row as {
        rank: number | null;
        score: number;
        windowStart?: string;
      };
  } catch {
    /* Older custom entries have no rating snapshot. */
  }
  return null;
}

// Keep the first origin and the most recent destination, including both neighbours.
export function mergePlayerEvent(db: Database.Database, id: number) {
  const event = db
    .prepare(
      "SELECT * FROM changes WHERE id=? AND kind='player-rating' AND public=1 AND deletedAt IS NULL",
    )
    .get(id) as EventRow | undefined;
  if (!event || event.updatedAt || !event.entityId) return;
  const previous = db
    .prepare(
      "SELECT * FROM changes WHERE kind='player-rating' AND entityId=? AND public=1 AND deletedAt IS NULL AND (createdAt<? OR (createdAt=? AND id<?)) ORDER BY createdAt DESC,id DESC LIMIT 1",
    )
    .get(event.entityId, event.createdAt, event.createdAt, id) as
    EventRow | undefined;
  if (!previous || previous.updatedAt) return;
  const middle = snapshot(previous.afterJson),
    last = snapshot(event.afterJson);
  if (
    !middle ||
    !last ||
    middle.rank !== (snapshot(event.beforeJson)?.rank ?? null)
  )
    return;
  const windowStart = middle.windowStart ?? previous.createdAt;
  const delta = Date.parse(event.createdAt) - Date.parse(windowStart);
  if (!(delta >= 0 && delta <= 300000)) return;
  const from = snapshot(previous.beforeJson)?.rank ?? null,
    to = last.rank;
  const match = event.title.match(
    /^(.+) (?:вошёл в рейтинг на \d+ место|(?:поднялся|опустился) с \d+ на \d+ место)( с [\d.]+ очками.*)$/,
  );
  if (to !== null && !match) return;
  const verb =
    from === null
      ? "вошёл в рейтинг на " + to + " место"
      : from === to
        ? "остался на " + to + " месте"
        : (to! < from ? "поднялся" : "опустился") +
          " с " +
          from +
          " на " +
          to +
          " место";
  const title = match ? match[1] + " " + verb + match[2] : event.title;
  const pair = db
    .prepare(
      "SELECT id,changeId,updatedAt FROM ratingHistory WHERE entityType='players' AND entityId=? AND changeId IN (?,?) AND deletedAt IS NULL",
    )
    .all(event.entityId, previous.id, id) as {
    id: number;
    changeId: number;
    updatedAt: string | null;
  }[];
  if (pair.some((r) => r.updatedAt)) return;
  const old = pair.find((r) => r.changeId === previous.id),
    current = pair.find((r) => r.changeId === id);
  if (old && current) {
    db.prepare(
      "INSERT OR IGNORE INTO ratingHistoryCauses(historyId,changeId) SELECT ?,changeId FROM ratingHistoryCauses WHERE historyId=?",
    ).run(current.id, old.id);
    db.prepare("UPDATE ratingHistory SET deletedAt=? WHERE id=?").run(
      event.createdAt,
      old.id,
    );
    const note =
      from === null
        ? "Вошёл в рейтинг"
        : to === null
          ? "Вышел из рейтинга"
          : from === to
            ? "Место не изменилось"
            : to < from
              ? "Поднялся в рейтинге"
              : "Опустился в рейтинге";
    if (from !== to)
      db.prepare("UPDATE ratingHistory SET fromRank=?,note=? WHERE id=?").run(
        from,
        note,
        current.id,
      );
  }
  db.prepare(
    "UPDATE ratingHistory SET changeId=? WHERE changeId=? AND deletedAt IS NULL",
  ).run(id, previous.id);
  db.prepare(
    "INSERT OR IGNORE INTO ratingHistoryCauses(historyId,changeId) SELECT historyId,? FROM ratingHistoryCauses WHERE changeId=?",
  ).run(id, previous.id);
  db.prepare("DELETE FROM ratingHistoryCauses WHERE changeId=?").run(
    previous.id,
  );
  db.prepare("UPDATE changes SET deletedAt=? WHERE id=?").run(
    event.createdAt,
    previous.id,
  );
  db.prepare(
    "UPDATE changes SET title=?,beforeJson=?,afterJson=?,public=? WHERE id=?",
  ).run(
    title,
    previous.beforeJson,
    JSON.stringify({ ...last, windowStart }),
    Number(from !== to),
    id,
  );
  if (from === to && current)
    db.prepare("UPDATE ratingHistory SET deletedAt=? WHERE id=?").run(
      event.createdAt,
      current.id,
    );
}

function fixNote(note: string, movements: LevelMovement[]) {
  // The old generator used «поставили» for moves, «поставлен» for entrants.
  for (const item of movements) {
    if (item.fromRank === null && item.fromTier !== "legacy") continue;
    const name = withoutHistoryQuotes(item.name);
    for (const word of ["поставили", "поставлен"]) {
      note = note
        .replaceAll(
          name + " " + word + " выше этого уровня",
          () => name + " поднялся выше этого уровня",
        )
        .replaceAll(
          name + " " + word + " ниже этого уровня",
          () => name + " опустился ниже этого уровня",
        );
    }
  }
  return note
    .replaceAll("поставили выше этого уровня", "поднялся выше этого уровня")
    .replaceAll("поставили ниже этого уровня", "опустился ниже этого уровня");
}
function splitTitle(title: string, movements: LevelMovement[]) {
  const parts: { name: string; id: number; offset: number }[] = [];
  for (const move of movements) {
    const name = withoutHistoryQuotes(move.name);
    for (let offset = 0; offset < title.length;) {
      if (
        title.startsWith(name + " ", offset) &&
        /^(?:поставлен в топ|был повышен|был понижен|вылетает в |вылетел в |вернулся в |удалён из листа)/.test(
          title.slice(offset + name.length + 1),
        )
      ) {
        parts.push({ name, id: move.levelId, offset });
        break;
      }
      const next = title.indexOf(", ", offset);
      if (next < 0) break;
      offset = next + 2;
    }
  }
  parts.sort((a, b) => a.offset - b.offset);
  if (
    parts[0]?.offset !== 0 ||
    new Set(parts.map((p) => p.offset)).size !== parts.length
  )
    return [];
  return parts.map((p, i) => ({
    entityId: p.id,
    title: title.slice(
      p.offset,
      parts[i + 1] ? parts[i + 1]!.offset - 2 : undefined,
    ),
  }));
}

export function migrateEventRevision(db: Database.Database) {
  db.transaction(() => {
    db.exec(
      "CREATE INDEX IF NOT EXISTS level_history_change ON levelHistory(changeId)",
    );
    db.exec(
      "CREATE INDEX IF NOT EXISTS changes_player_window ON changes(kind,entityId,createdAt,id)",
    );
    if (
      !(
        db.prepare("PRAGMA table_info(levels)").all() as { name: string }[]
      ).some((c) => c.name === "equivalentToId")
    )
      db.exec(
        "ALTER TABLE levels ADD COLUMN equivalentToId INTEGER REFERENCES levels(id) CHECK(equivalentToId<>id)",
      );
    if (
      db.prepare("SELECT 1 FROM settings WHERE key='eventRevision202612'").get()
    )
      return;
    refreshRegionalVictorFlags(db);
    const linkedMovements = db.prepare(
      "SELECT h.levelId,l.name,h.fromRank,h.toRank,h.fromTier,h.toTier,coalesce(h.note,'') AS note FROM levelHistory h JOIN levels l ON l.id=h.levelId WHERE h.changeId=? AND h.deletedAt IS NULL",
    );
    const updateNote = db.prepare("UPDATE levelHistory SET note=? WHERE id=?");
    const notes = db.prepare(
      "SELECT id,note FROM levelHistory WHERE changeId=? AND noteEdited=0 AND note LIKE '%постав%'",
    );
    for (const { id } of db
      .prepare(
        "SELECT id FROM changes WHERE kind='level' AND public=1 AND deletedAt IS NULL",
      )
      .all() as { id: number }[]) {
      const row = db
        .prepare("SELECT * FROM changes WHERE id=?")
        .get(id) as EventRow;
      const moves = readStoredMovements(row.afterJson);
      // Earlier versions stored only the related history rows.
      if (
        !moves.length &&
        (!row.afterJson || row.afterJson === "null") &&
        !row.updatedAt
      ) {
        for (const m of linkedMovements.all(id) as LevelMovement[]) {
          if (!moves.some((other) => other.levelId === m.levelId))
            moves.push(m);
        }
      }
      for (const h of notes.all(id) as { id: number; note: string }[]) {
        const corrected = fixNote(h.note, moves);
        if (h.note !== corrected) updateNote.run(corrected, h.id);
      }
      if (!moves.length) continue;
      for (const m of moves)
        if (m.note.includes("постав")) m.note = fixNote(m.note, moves);
      const title = row.updatedAt ? row.title : fixNote(row.title, moves);
      const parts = row.updatedAt ? [] : splitTitle(title, moves);
      const first = parts[0];
      const rest = new Set(parts.slice(1).map((p) => p.entityId));
      db.prepare(
        "UPDATE changes SET title=?,entityId=?,afterJson=? WHERE id=?",
      ).run(
        first?.title ?? title,
        first?.entityId ?? row.entityId,
        JSON.stringify({
          ...JSON.parse(row.afterJson ?? "{}"),
          movements: moves.filter((m) => !rest.has(m.levelId)),
        }),
        id,
      );
      for (const part of parts.slice(1)) {
        const inserted = db
          .prepare(
            "INSERT INTO changes(kind,entityId,title,afterJson,actorId,createdAt,public) VALUES('level',?,?,?,?,?,1)",
          )
          .run(
            part.entityId,
            part.title,
            JSON.stringify({
              movements: moves.filter((m) => m.levelId === part.entityId),
            }),
            row.actorId,
            row.createdAt,
          );
        db.prepare(
          "UPDATE levelHistory SET changeId=? WHERE changeId=? AND levelId=?",
        ).run(inserted.lastInsertRowid, id, part.entityId);
        db.prepare(
          "INSERT OR IGNORE INTO ratingHistoryCauses(historyId,changeId) SELECT historyId,? FROM ratingHistoryCauses WHERE changeId=?",
        ).run(inserted.lastInsertRowid, id);
      }
    }
    db.exec(
      "UPDATE levelHistory SET note=replace(replace(note,'поставили выше этого уровня','поднялся выше этого уровня'),'поставили ниже этого уровня','опустился ниже этого уровня') WHERE noteEdited=0 AND note LIKE '%поставили %'",
    );
    const events = db
      .prepare(
        "SELECT id FROM changes WHERE kind='player-rating' AND public=1 AND deletedAt IS NULL ORDER BY createdAt,id",
      )
      .all() as { id: number }[];
    for (const row of events) mergePlayerEvent(db, row.id);
    db.prepare(
      "INSERT INTO settings(key,value) VALUES('eventRevision202612',?)",
    ).run(new Date().toISOString());
  })();
}
