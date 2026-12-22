import { beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATABASE_PATH = join(
  mkdtempSync(join(tmpdir(), "spb-list-controls-")),
  "test.sqlite",
);
const { db, all, one, dataset } = await import("../server/database");
const { mutate } = await import("../server/services/changes");
const { applyGlobal, mergeRecords } = await import("../server/services/sync");
const { rankings } = await import("../server/services/rankings");
const { completedLevels, playerRating, reconcileList } =
  await import("../shared/utils/rating");
const globals = Array.from({ length: 151 }, (_, i) => ({
  id: i + 1,
  name: `Level ${i + 1}`,
  placement: i + 1,
}));
beforeEach(() => {
  db().exec(
    "DELETE FROM levelHistory;DELETE FROM ratingHistory;DELETE FROM changes;DELETE FROM districtExtras;DELETE FROM records;DELETE FROM players;DELETE FROM levels;",
  );
  db().prepare("DELETE FROM settings WHERE key='mikaGlobalCutoff'").run();
  const seed = db().prepare("INSERT INTO levels(id,gdlId,name) VALUES(?,?,?)");
  for (const level of globals) seed.run(level.id, level.id, level.name);
  applyGlobal(globals, null);
  mutate("Seed", null, () =>
    db().prepare("UPDATE levels SET verifiedLocal=1").run(),
  );
  db().exec(
    "DELETE FROM levelHistory;DELETE FROM ratingHistory;DELETE FROM changes;",
  );
});

describe("Границы листа, удаления и история", () => {
  it("разделяет Main и Extended, не создаёт Legacy для первоначального #151", () => {
    expect(one<any>("SELECT status FROM levels WHERE id=75").status).toBe(
      "main",
    );
    expect(one<any>("SELECT status FROM levels WHERE id=76").status).toBe(
      "extended",
    );
    expect(one<any>("SELECT status FROM levels WHERE id=150").status).toBe(
      "extended",
    );
    expect(
      one<any>("SELECT status,localRank FROM levels WHERE id=151"),
    ).toEqual({ status: "catalog", localRank: null });
  });
  it("объединяет постановку и переходы 75/150 с подробной историей уровней", () => {
    mutate("New", null, () =>
      db()
        .prepare(
          "INSERT INTO levels(id,name,globalRank,verifiedLocal) VALUES(200,'New hardest',0,1)",
        )
        .run(),
    );
    const events = all<any>(
      "SELECT * FROM changes WHERE public=1 AND kind='level' ORDER BY id",
    );
    expect(events).toHaveLength(1);
    expect(events[0].title).toContain("New hardest поставлен в топ на 1 место");
    expect(events.map((e) => e.title)).toEqual([
      "New hardest поставлен в топ на 1 место, выше Level 1, Level 75 вылетает в Extended list, Level 150 вылетает в Legacy list",
    ]);
    expect(all("SELECT * FROM levelHistory")).toHaveLength(151);
    expect(
      one<any>("SELECT status,localRank FROM levels WHERE id=150"),
    ).toEqual({ status: "legacy", localRank: null });
    expect(one<any>("SELECT status FROM levels WHERE id=151").status).toBe(
      "catalog",
    );
  });
  it("распознаёт одно понижение, не публикует149побочных повышений", () => {
    mutate("Move", null, () =>
      db().prepare("UPDATE levels SET globalRank=149.5 WHERE id=1").run(),
    );
    const events = all<any>(
      "SELECT title FROM changes WHERE public=1 AND kind='level' ORDER BY id",
    );
    expect(events).toHaveLength(2);
    expect(events[1].title).toBe("Level 76 вернулся в Main list");
    expect(events[0].title).toContain(
      "Level 1 вылетает в Extended list на 149 место (был на 1 месте)",
    );
    expect(events[0].title).not.toContain("Level 2 был повышен");
  });
  it("удалённый из листа уровень не становится Legacy и не возвращается после global sync", () => {
    mutate("Remove", null, () =>
      db().prepare("UPDATE levels SET listExcluded=1 WHERE id=1").run(),
    );
    mutate("Sync", null, () => applyGlobal(globals, null));
    expect(
      one<any>("SELECT status,localRank,listExcluded FROM levels WHERE id=1"),
    ).toEqual({ status: "catalog", localRank: null, listExcluded: 1 });
    expect(completedLevels(dataset()).some((level) => level.id === 1)).toBe(
      false,
    );
  });
  it("удалённый рекорд не восстанавливается новым принятым импортом", () => {
    db().prepare("INSERT INTO players(id,name) VALUES(1,'Player')").run();
    const record = {
      id: 1,
      percent: 100,
      status: "accepted",
      level: { id: 1, name: "Level 1", placement: 1 },
    };
    mergeRecords(1, [record]);
    db().prepare("UPDATE records SET active=0,deletedAt='2026-10-06'").run();
    mergeRecords(1, [{ ...record, id: 2 }]);
    expect(one<any>("SELECT importedId,active,deletedAt FROM records")).toEqual(
      { importedId: 1, active: 0, deletedAt: "2026-10-06" },
    );
    expect(playerRating(dataset(), 1).score).toBe(150);
  });
  it("не принимает новые импортированные результаты Legacy, сохраняя старые", () => {
    db().exec(
      "INSERT INTO players(id,name) VALUES(1,'Player'),(2,'Other'); INSERT INTO records(playerId,levelId,importedPercent,importedId) VALUES(1,150,90,1);",
    );
    mutate("New", null, () =>
      db()
        .prepare(
          "INSERT INTO levels(id,name,globalRank,verifiedLocal) VALUES(200,'New hardest',0,1)",
        )
        .run(),
    );
    const record = {
      id: 2,
      percent: 100,
      status: "accepted",
      level: { id: 150, name: "Level 150", placement: 150 },
    };
    mergeRecords(1, [record]);
    mergeRecords(2, [record]);
    expect(
      one<any>("SELECT importedPercent FROM records WHERE playerId=1")
        .importedPercent,
    ).toBe(90);
    expect(all("SELECT * FROM records WHERE playerId=2")).toHaveLength(0);
  });
  it("район с единственным#150 имеет rank несмотря наscore150; пустой районranknull", () => {
    mutate("District proof", null, () =>
      db()
        .prepare("INSERT INTO districtExtras(districtId,levelId) VALUES(1,150)")
        .run(),
    );
    const districts = rankings().districts;
    expect(districts.find((district) => district.id === 1)).toMatchObject({
      score: 150,
      completionCount: 1,
      rank: 1,
    });
    expect(districts.find((district) => district.id === 2)).toMatchObject({
      score: 150,
      completionCount: 0,
      rank: null,
    });
  });
  it("изменение балла без изменения места не создаёт историю рейтинга", () => {
    mutate("Player", null, () =>
      db().exec(
        "INSERT INTO players(id,name) VALUES(1,'Player'); INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,100,100);",
      ),
    );
    db().exec("DELETE FROM ratingHistory;DELETE FROM changes;");
    mutate("Better", null, () =>
      db()
        .prepare(
          "INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,1,100)",
        )
        .run(),
    );
    expect(
      all("SELECT * FROM ratingHistory WHERE entityType='players'"),
    ).toHaveLength(0);
    expect(
      all("SELECT * FROM changes WHERE kind='player-rating'"),
    ).toHaveLength(0);
  });
  it("customlevel получает ручное место, затем связывается поID без потери локальногоid/рекордов", () => {
    mutate("Custom", null, () =>
      db().exec(
        "INSERT INTO players(id,name) VALUES(1,'Player'); INSERT INTO levels(id,name,ingameId,manualPosition,verifiedLocal,showcaseVideo) VALUES(200,'Custom',987654,4,1,'https://example.com/custom'); INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,200,100);",
      ),
    );
    expect(
      one<any>("SELECT localRank FROM levels WHERE id=200").localRank,
    ).toBe(4);
    mutate("Link", null, () =>
      applyGlobal(
        [
          ...globals,
          { id: 5000, name: "Custom final", placement: 2, ingame_id: 987654 },
        ],
        null,
      ),
    );
    expect(
      one<any>(
        "SELECT id,gdlId,manualPosition,showcaseVideo FROM levels WHERE gdlId=5000",
      ),
    ).toEqual({
      id: 200,
      gdlId: 5000,
      manualPosition: null,
      showcaseVideo: "https://example.com/custom",
    });
    expect(one<any>("SELECT levelId FROM records").levelId).toBe(200);
  });
  it("не связывает custom с неоднозначным совпадением названия", () => {
    db().exec(
      "INSERT INTO levels(id,name,manualPosition,verifiedLocal) VALUES(200,'Duplicate',4,1)",
    );
    applyGlobal(
      [
        ...globals,
        { id: 5000, name: "Duplicate", placement: 2 },
        { id: 5001, name: "Duplicate", placement: 3 },
      ],
      null,
    );
    expect(one<any>("SELECT gdlId FROM levels WHERE id=200").gdlId).toBeNull();
  });
  it("чистыйreconcile убирает уровень без прохождений вcatalog, неLegacy", () => {
    const data = dataset();
    data.levels.find((level) => level.id === 1)!.verifiedLocal = 0;
    expect(reconcileList(data).find((level) => level.id === 1)).toMatchObject({
      status: "catalog",
      localRank: null,
    });
  });
});

describe("Постановки, ручные места и приравнивания", () => {
  function local(id: number, position: number) {
    mutate("Локальная постановка", null, () =>
      db()
        .prepare(
          "INSERT INTO levels(id,name,manualPosition,verifiedLocal) VALUES (?,?,?,1)",
        )
        .run(id, "Local " + id, position),
    );
  }
  function globalEntry(id: number, rank: number) {
    mutate("Постановка", null, () =>
      db()
        .prepare(
          "INSERT INTO levels(id,name,globalRank,verifiedLocal) VALUES (?,?,?,1)",
        )
        .run(id, "New " + id, rank),
    );
  }
  function places() {
    return all(
      "SELECT id,manualPosition,localRank,status FROM levels WHERE manualPosition IS NOT NULL ORDER BY manualPosition",
    );
  }
  it("двигает два соседних локальных уровня только при постановке выше, учитывает перенос и повторный пересчёт", () => {
    local(201, 4);
    local(202, 5);
    globalEntry(210, 1.5);
    globalEntry(211, 12.5);
    mutate("Пересчёт", null, () => {});
    expect(places()).toEqual([
      { id: 201, manualPosition: 5, localRank: 5, status: "main" },
      { id: 202, manualPosition: 6, localRank: 6, status: "main" },
    ]);
    local(203, 5);
    expect(places()).toMatchObject([
      { id: 203, localRank: 5 },
      { id: 201, localRank: 6 },
      { id: 202, localRank: 7 },
    ]);
    mutate("Перенос", null, () =>
      db().exec("UPDATE levels SET manualPosition=12 WHERE id=201"),
    );
    expect(places()).toMatchObject([
      { id: 203, localRank: 5 },
      { id: 202, localRank: 6 },
      { id: 201, localRank: 12 },
    ]);
    mutate("Удаление", null, () =>
      db().exec("UPDATE levels SET listExcluded=1 WHERE id=210"),
    );
    expect(places()).toMatchObject([
      { id: 203, localRank: 4 },
      { id: 202, localRank: 5 },
      { id: 201, localRank: 11 },
    ]);
  });
  it("даёт игроку место за реальный #150, скрывает после ухода всех уровней в Legacy, восстанавливает при возврате", () => {
    local(200, 150);
    mutate("Результат", null, () =>
      db().exec(
        "INSERT INTO players(id,name) VALUES(1,'Last'); INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,200,100);",
      ),
    );
    expect(rankings().players[0]).toMatchObject({ rank: 1, score: 150 });
    globalEntry(210, 1.5);
    expect(places()).toEqual([
      { id: 200, manualPosition: 151, localRank: null, status: "legacy" },
    ]);
    expect(rankings().players[0]).toMatchObject({
      id: 1,
      rank: null,
      score: 150,
    });
    mutate("Убрали", null, () =>
      db().exec("UPDATE levels SET listExcluded=1 WHERE id=210"),
    );
    expect(places()).toEqual([
      { id: 200, manualPosition: 150, localRank: 150, status: "extended" },
    ]);
    expect(rankings().players[0]).toMatchObject({ rank: 1, score: 150 });
  });
  it("будущий рейтинг предсказывает ту же позицию и балл при сдвиге ручного уровня", async () => {
    const { forecastRating } = await import("../shared/utils/forecast");
    local(200, 6);
    db().exec(
      "INSERT INTO players(id,name) VALUES(1,'Local'); INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,200,100); INSERT INTO levels(id,name,globalRank) VALUES(210,'New in GDL',2.5)",
    );
    const source = dataset();
    const predicted = forecastRating(source, "players", 1, [
      { levelId: 210, percent: 100 },
    ]);
    expect(predicted.levels.find((l) => l.id === 200)?.localRank).toBe(7);
    expect(source.levels.find((l) => l.id === 200)?.localRank).toBe(6);
    mutate("Подтверждён", null, () =>
      db().exec(
        "INSERT INTO records(playerId,levelId,manualPercent) VALUES(1,210,100)",
      ),
    );
    expect(rankings().players[0]?.score).toBeCloseTo(
      (3 * 7 * 150 ** 4) ** (1 / 6),
      9,
    );
    expect(predicted.after.score).toBeCloseTo(rankings().players[0]!.score, 9);
  });
  it("снимает приравнивание только при получении номера GDL, сохраняя id, обложку и запись", () => {
    mutate("Приравнен", null, () =>
      db().exec(
        "INSERT INTO players(id,name) VALUES(1,'Solo'); INSERT INTO levels(id,name,ingameId,equivalentToId,listExcluded,previewImage) VALUES(200,'Alternate',111,17,1,'test.jpg'); INSERT INTO records(id,playerId,levelId,manualPercent) VALUES(17,1,200,100)",
      ),
    );
    expect(rankings().players[0]?.top[0]).toMatchObject({
      levelId: 200,
      position: 17,
    });
    const sync = (placement: number | null) =>
      mutate("Синхронизация", null, () =>
        applyGlobal(
          [
            ...globals,
            { id: 4700, name: "New alias", ingame_id: 111, placement },
          ],
          null,
        ),
      );
    sync(null);
    expect(
      one("SELECT gdlId,equivalentToId,localRank FROM levels WHERE id=200"),
    ).toEqual({ gdlId: 4700, equivalentToId: 17, localRank: null });
    sync(2.5);
    sync(2.5);
    expect(
      one(
        "SELECT id,listExcluded,status,localRank,equivalentToId,previewImage FROM levels WHERE gdlId=4700",
      ),
    ).toEqual({
      id: 200,
      listExcluded: 0,
      status: "main",
      localRank: 3,
      equivalentToId: null,
      previewImage: "test.jpg",
    });
    expect(
      one("SELECT levelId,manualPercent FROM records WHERE id=17"),
    ).toEqual({ levelId: 200, manualPercent: 100 });
    expect(rankings().players[0]?.top[0]).toMatchObject({
      levelId: 200,
      position: 3,
    });
    expect(
      all(
        "SELECT id FROM changes WHERE public=1 AND kind='level' AND entityId=200",
      ),
    ).toHaveLength(1);
  });
  it("не связывает приравненный уровень с одноимённым уровнем другого игрового ID", () => {
    db().exec(
      "INSERT INTO levels(id,name,ingameId,equivalentToId) VALUES(200,'Other Game',111,17)",
    );
    applyGlobal(
      [
        ...globals,
        { id: 4700, name: "Other Game", ingame_id: 222, placement: 2 },
      ],
      null,
    );
    expect(one("SELECT gdlId,equivalentToId FROM levels WHERE id=200")).toEqual(
      { gdlId: null, equivalentToId: 17 },
    );
  });
  it("при нескольких постановках объединяет только собственные последствия каждой", () => {
    mutate("Две постановки", null, () =>
      db().exec(
        "INSERT INTO levels(id,name,globalRank,verifiedLocal) VALUES(200,'Alpha',8.5,1),(201,'Beta',99.5,1)",
      ),
    );
    const events = all<{ id: number; title: string }>(
      "SELECT id,title FROM changes WHERE kind='level' AND public=1 ORDER BY entityId",
    );
    expect(events.map((e) => e.title)).toEqual([
      "Alpha поставлен в топ на 9 место, выше Level 9 ниже Level 8, Level 75 вылетает в Extended list, Level 150 вылетает в Legacy list",
      "Beta поставлен в топ на 101 место, выше Level 100 ниже Level 99, Level 149 вылетает в Legacy list",
    ]);
    expect(
      all(
        "SELECT levelId,changeId,note FROM levelHistory WHERE levelId IN(75,149,150) ORDER BY levelId",
      ),
    ).toEqual([
      {
        levelId: 75,
        changeId: events[0]!.id,
        note: "Alpha поставлен выше этого уровня",
      },
      {
        levelId: 149,
        changeId: events[1]!.id,
        note: "Beta поставлен выше этого уровня",
      },
      {
        levelId: 150,
        changeId: events[0]!.id,
        note: "Alpha поставлен выше этого уровня",
      },
    ]);
  });
});
