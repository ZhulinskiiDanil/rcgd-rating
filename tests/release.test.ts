import { beforeEach, describe, it, expect } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  migrateEventRevision,
  mergePlayerEvent,
} from "../server/database/event-revision";
import { undoAction, withAudit } from "../server/services/admin-undo";
import { auditDetails, listAdminAudit } from "../server/services/admin-audit";
import { regionalFirstVictors } from "../shared/utils/victors";

process.env.DATABASE_PATH = join(
  mkdtempSync(join(tmpdir(), "spb-release-")),
  "test.sqlite",
);
const { db, one, all, dataset } = await import("../server/database");
const { logChange, mutate } = await import("../server/services/changes");
const { editHistory } = await import("../server/services/history-editor");
beforeEach(() => {
  db()
    .exec(`DELETE FROM ratingHistory; DELETE FROM levelHistory; DELETE FROM changes; DELETE FROM records; DELETE FROM levels; DELETE FROM players; DELETE FROM accounts;
 INSERT INTO accounts(id,login,passwordHash,headAdmin) VALUES(1,'owner','hidden-hash',1),(2,'writer','private-value',0);
 INSERT INTO players(id,name,districtId) VALUES(1,'el1ot',1),(2,'Second',1);
 INSERT INTO levels(id,name,globalRank) VALUES(1,'The Golden',5),(2,'Other',7);`);
});
function playerEvent(before: number | null, after: number, timestamp: string) {
  const title =
    "el1ot " +
    (before ? "поднялся с " + before + " на " : "вошёл в рейтинг на ") +
    after +
    " место с 74.50 очками выше stefan_19 и ниже Nik1le24";
  const id = logChange(
    "player-rating",
    1,
    title,
    before ? { rank: before, score: 94.27 } : null,
    { rank: after, score: 74.5 },
  );
  db().prepare("UPDATE changes SET createdAt=? WHERE id=?").run(timestamp, id);
  const hid = db()
    .prepare(
      "INSERT INTO ratingHistory(entityType,entityId,fromRank,rank,score,results,reason,changeId) VALUES('players',1,?,?,74.5,'[]','Рекорд',?)",
    )
    .run(before, after, id).lastInsertRowid;
  db().prepare("INSERT INTO ratingHistoryCauses VALUES(?,?)").run(hid, id);
  return id;
}
describe("Обновление истории", () => {
  it("объединяет вход и подъём за пять минут, сохраняет соседей и ссылки", () => {
    playerEvent(null, 40, "2026-10-01T10:00:00.000Z");
    const second = playerEvent(40, 32, "2026-10-01T10:05:00.000Z");
    mergePlayerEvent(db(), second);
    expect(
      all("SELECT title FROM changes WHERE public=1 AND deletedAt IS NULL"),
    ).toEqual([
      {
        title:
          "el1ot вошёл в рейтинг на 32 место с 74.50 очками выше stefan_19 и ниже Nik1le24",
      },
    ]);
    expect(
      all(
        "SELECT fromRank,rank,changeId FROM ratingHistory WHERE deletedAt IS NULL",
      ),
    ).toEqual([{ fromRank: null, rank: 32, changeId: second }]);
    const third = playerEvent(32, 16, "2026-10-01T10:05:00.001Z");
    mergePlayerEvent(db(), third);
    expect(
      all("SELECT id FROM changes WHERE public=1 AND deletedAt IS NULL"),
    ).toHaveLength(2);
  });
  it("разделяет старые записи и исправляет причины сдвигов один раз", () => {
    const movements = [
      {
        levelId: 1,
        name: "A",
        fromRank: 2,
        toRank: 1,
        fromTier: "main",
        toTier: "main",
        note: "Подвинут",
      },
      {
        levelId: 2,
        name: "B",
        fromRank: 150,
        toRank: null,
        fromTier: "extended",
        toTier: "legacy",
        note: "A поставили выше этого уровня",
      },
    ];
    const id = logChange(
      "level",
      null,
      "A был повышен с 2 на 1 место выше C, B вылетает в Legacy list",
      null,
      { movements },
    );
    db()
      .prepare(
        "INSERT INTO levelHistory(levelId,changeId,note) VALUES(2,?,'A поставили выше этого уровня')",
      )
      .run(id);
    db().exec("DELETE FROM settings WHERE key='eventRevision202612'");
    migrateEventRevision(db());
    migrateEventRevision(db());
    expect(all("SELECT title FROM changes ORDER BY id")).toEqual([
      { title: "A был повышен с 2 на 1 место выше C" },
      { title: "B вылетает в Legacy list" },
    ]);
    expect(
      one(
        "SELECT h.note,c.entityId FROM levelHistory h JOIN changes c ON h.changeId=c.id",
      ),
    ).toEqual({ note: "A поднялся выше этого уровня", entityId: 2 });
  });
  it("разделяет старые записи без снимка и восстанавливает причину понижения", () => {
    const id = logChange(
      "level",
      null,
      "The Golden был понижен с 1 на 2 место, Other был повышен с 2 на 1 место",
      null,
      null,
    );
    db()
      .prepare(
        "INSERT INTO levelHistory(levelId,changeId,fromRank,toRank,fromTier,toTier,note) VALUES(1,?,1,2,'main','main','Подвинут'),(2,?,2,1,'main','main','The Golden поставили ниже этого уровня')",
      )
      .run(id, id);
    db().exec("DELETE FROM settings WHERE key='eventRevision202612'");
    migrateEventRevision(db());
    expect(all("SELECT entityId FROM changes ORDER BY id")).toEqual([
      { entityId: 1 },
      { entityId: 2 },
    ]);
    expect(one("SELECT note FROM levelHistory WHERE levelId=2")).toEqual({
      note: "The Golden опустился ниже этого уровня",
    });
  });
  it("различает Sonic Wave и Sonic Wave Rebirth в одной старой записи", () => {
    const names = [
      "CHROMA FINALE",
      "SUPER SERIOUS WORLD",
      "EUPHORIA",
      "Icotact",
      "Sonic Wave Rebirth",
      "Sonic Wave",
    ];
    const movements = names.map((name, i) => ({
      name,
      levelId: i + 1,
      fromRank: i < 3 ? null : 145 + i,
      toRank: i < 3 ? 124 + i : null,
      fromTier: i < 3 ? null : "extended",
      toTier: i < 3 ? "extended" : "legacy",
      note: "",
    }));
    const titles = names.map(
      (name, i) =>
        name +
        (i < 3
          ? " поставлен в топ на " + (124 + i) + " место выше A и ниже B"
          : " вылетает в Legacy list"),
    );
    logChange("level", null, titles.join(", "), null, { movements });
    db().exec("DELETE FROM settings WHERE key='eventRevision202612'");
    migrateEventRevision(db());
    expect(all("SELECT entityId,title FROM changes ORDER BY id")).toEqual(
      titles.map((title, i) => ({ title, entityId: i + 1 })),
    );
  });
  it("отмечает верифера из карточки и следующего игрока, включая первенство РК", () => {
    db()
      .exec(`UPDATE levels SET verificationPlayerId=1,verificationRegion='spb' WHERE id=1;
  INSERT INTO records(playerId,levelId,manualPercent,achievedAt,isFirstRk) VALUES(1,1,100,'2026-01-01',0),(2,1,100,'2026-01-02',1)`);
    mutate("Регион", null, () => {});
    const rows = regionalFirstVictors(dataset(), 1);
    expect(
      rows[0]?.victors.map((v) => [v.name, v.isVerifier, v.isFirstRk]),
    ).toEqual([
      ["el1ot", true, false],
      ["Second", false, true],
    ]);
    expect(all("SELECT isFirstSpb FROM records")).toEqual([
      { isFirstSpb: 1 },
      { isFirstSpb: 1 },
    ]);
  });
});
describe("Действия главного администратора", () => {
  function record() {
    return mutate("Добавление", 2, () => {
      db().exec(
        "INSERT INTO records(id,playerId,levelId,manualPercent) VALUES(1,1,1,100)",
      );
      return logChange(
        "admin-edit",
        1,
        "Добавлен рекорд",
        null,
        { fields: ["manualPercent"] },
        2,
        false,
      );
    });
  }
  it("отмена рекорда атомарно откатывает места, события и связанные строки, с проверкой роли и повторов", () => {
    const id = record();
    expect(auditDetails(db(), id).details[0]?.changes).toContainEqual({
      label: "Процент",
      before: "—",
      after: "100",
    });
    expect(() => undoAction(db(), id, 2)).toThrow();
    expect(all("SELECT * FROM levelHistory")).toHaveLength(1);
    expect(listAdminAudit(db(), {}, true).items[0]).toHaveProperty("action");
    undoAction(db(), id, 1);
    expect(dataset().records).toHaveLength(0);
    expect(dataset().levels[0]?.localRank).toBeNull();
    expect(all("SELECT * FROM ratingHistory")).toHaveLength(0);
    expect(all("SELECT * FROM levelHistory")).toHaveLength(0);
    expect(one("SELECT kind FROM changes ORDER BY id DESC")).toEqual({
      kind: "admin-undo",
    });
    expect(() => undoAction(db(), id, 1)).toThrow();
  });
  it("защищает более позднее изменение и не отменяет половину транзакции", () => {
    const id = record();
    db().exec("UPDATE records SET manualPercent=82 WHERE id=1");
    expect(() => undoAction(db(), id, 1)).toThrow();
    expect(dataset().records[0]?.manualPercent).toBe(82);
    expect(all("SELECT * FROM levelHistory")).toHaveLength(1);
  });
  it("не выводит из листа уровень, пройденный позже другим игроком", () => {
    const id = record();
    db().exec(
      "INSERT INTO records(playerId,levelId,manualPercent) VALUES(2,1,100)",
    );
    expect(() => undoAction(db(), id, 1)).toThrow();
    expect(dataset().records).toHaveLength(2);
    expect(dataset().levels[0]?.localRank).toBe(1);
  });
  it("восстанавливает удалённую историю и связанные данные", () => {
    record();
    const parent = one<{ id: number }>(
      "SELECT id FROM changes WHERE kind='level'",
    )!;
    editHistory("changes", parent.id, { updatedAt: null }, 2, true);
    expect(all("SELECT * FROM levelHistory")).toHaveLength(0);
    undoAction(
      db(),
      one<{ id: number }>("SELECT id FROM changes WHERE kind='history-delete'")!
        .id,
      1,
    );
    expect(all("SELECT * FROM levelHistory")).toHaveLength(1);
    expect(db().pragma("foreign_key_check")).toEqual([]);
  });
  it("не сохраняет секреты аккаунта даже в закрытой части журнала", () => {
    const id = withAudit(db(), 1, "Права", () => {
      db().exec(
        "UPDATE accounts SET seniorAdmin=1,sessionKey='sensitive-value' WHERE id=2",
      );
      return logChange(
        "account",
        2,
        "Изменены права",
        null,
        { fields: ["seniorAdmin"] },
        1,
        false,
      );
    });
    expect(JSON.stringify(all("SELECT * FROM adminActions"))).not.toMatch(
      /hidden-hash|private-value|sessionKey|passwordHash|sensitive-value/,
    );
    undoAction(db(), id, 1);
    expect(one("SELECT seniorAdmin FROM accounts WHERE id=2")).toEqual({
      seniorAdmin: 0,
    });
  });
});
