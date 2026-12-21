import { permissionLabels, type Permission } from "../../shared/types/domain";
import { actionInfo, type Patch } from "./admin-undo";
import type Database from "better-sqlite3";
import { z } from "zod";
import { createError } from "h3";

const kinds = [
  "news-visibility",
  "admin-undo",
  "account",
  "password-recovery",
  "admin-edit",
  "record",
  "record-delete",
  "record-date",
  "player-delete",
  "player-district",
  "district-extra",
  "extra-delete",
  "level-exclusion",
  "history-create",
  "history-edit",
  "history-delete",
  "restore",
  "sync",
  "media-upload",
] as const;
const querySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  actorId: z.coerce.number().int().positive().optional(),
  kind: z.enum(kinds).optional(),
  search: z.string().trim().max(200).default(""),
});
const fieldLabels: Record<string, string> = {
  equivalentToId: "Приравнен к уровню",
  importedPercent: "Импортированный процент",
  importedVideo: "Видео из глобала",
  importedId: "ID импорта",
  sourceVideo: "Видео для даты",
  status: "Раздел",
  localRank: "Место в СПб",
  enteredAt: "Дата входа",
  exitReason: "Причина выхода",
  lastMainRank: "Последнее место",
  url: "Изображение",
  value: "Значение",
  firstVictorOverride: "Отметка первенства",
  reason: "Причина",
  entityId: "Объект",
  login: "Логин",
  nickname: "Ник",
  name: "Название",
  playerId: "Профиль игрока",
  districtId: "Район",
  levelId: "Уровень",
  accountId: "Аккаунт",
  gdlId: "ID в глобале",
  avatarUrl: "Аватарка",
  avatarLocked: "Запрет смены аватарки",
  permissions: "Права",
  disabled: "Блокировка",
  headAdmin: "Главный администратор",
  seniorAdmin: "Старший администратор",
  adminContact: "Контакт",
  transferHeadAdminTo: "Передача управления",
  unlinkDiscord: "Привязка Discord",
  bio: "Описание",
  hidden: "Скрыт из рейтинга",
  inactive: "Неактивный игрок",
  verifiedLocal: "Местная верификация",
  verificationPlayerId: "Верифер",
  verificationRegion: "Регион верификации",
  verificationDate: "Дата верификации",
  creator: "Автор",
  previewImage: "Превью",
  video: "Видео",
  showcaseVideo: "Видео-превью",
  globalRank: "Глобальная позиция",
  manualPosition: "Ручная позиция",
  listPercent: "Лист-процент",
  endPercent: "Эндинг-процент",
  thresholdName: "Прогресс",
  thresholdSource: "Источник процентов",
  exitedAt: "Дата вылета в Legacy",
  listExcluded: "Исключение из листа",
  ingameId: "ID уровня",
  length: "Длина",
  gameVersion: "Версия игры",
  region: "Регион",
  manualPercent: "Процент",
  manualVideo: "Видео рекорда",
  active: "Участие рекорда в рейтинге",
  isFirstRk: "Первый РК виктор",
  isFirstSpb: "Первый СПб виктор",
  isFirstLo: "Первый ЛО виктор",
  isVerifier: "Верифер",
  achievedAt: "Дата прохождения",
  dateSource: "Источник даты",
  title: "Текст события",
  note: "Примечание",
  createdAt: "Дата события",
  rank: "Позиция",
  fromRank: "Предыдущая позиция",
  toRank: "Новая позиция",
  fromTier: "Прежний лист",
  toTier: "Новый лист",
  score: "Рейтинг",
  deletedAt: "Удаление",
};

function auditObject(value: string | null) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function changedFields(beforeJson: string | null, afterJson: string | null) {
  const before = auditObject(beforeJson);
  const after = auditObject(afterJson);
  const beforeValue = before?.event ?? before;
  const afterValue = after?.event ?? after;
  const explicit = Array.isArray(after?.fields) ? after.fields : [];
  const changed = Object.keys(afterValue ?? {}).filter(
    (key) =>
      JSON.stringify(beforeValue?.[key]) !== JSON.stringify(afterValue[key]),
  );
  return [
    ...new Set(
      [...explicit, ...changed]
        .filter(
          (key): key is string =>
            typeof key === "string" && Object.hasOwn(fieldLabels, key),
        )
        .map((key) => fieldLabels[key]!),
    ),
  ];
}

export function listAdminAudit(
  connection: Database.Database,
  query: unknown,
  head = false,
) {
  const hasAudit = !!connection
    .prepare("SELECT 1 FROM sqlite_master WHERE name='adminActions'")
    .get();
  const parsed = querySchema.safeParse(query);
  if (!parsed.success)
    throw createError({
      statusCode: 400,
      message: "Некорректные фильтры журнала",
    });
  const input = parsed.data;
  const base = `c.actorId IS NOT NULL AND c.kind IN (${kinds.map(() => "?").join(",")})`;
  const conditions = [base];
  if (hasAudit)
    conditions.push("NOT EXISTS(SELECT 1 FROM auditLinks WHERE changeId=c.id)");
  const params: (string | number)[] = [...kinds];
  if (input.actorId) {
    conditions.push("c.actorId=?");
    params.push(input.actorId);
  }
  if (input.kind) {
    conditions.push("c.kind=?");
    params.push(input.kind);
  }
  if (input.search) {
    conditions.push("c.title LIKE ? ESCAPE '\\'");
    params.push(`%${input.search.replace(/[\\%_]/g, "\\$&")}%`);
  }
  const where = conditions.join(" AND ");
  const total = (
    connection
      .prepare(`SELECT COUNT(*) AS total FROM changes c WHERE ${where}`)
      .get(...params) as { total: number }
  ).total;
  const page = Math.min(input.page, Math.max(1, Math.ceil(total / 50)));
  const actorName =
    "COALESCE(NULLIF(p.name,''),NULLIF(a.nickname,''),a.login,'Аккаунт удалён')";
  const join =
    "LEFT JOIN accounts a ON a.id=c.actorId LEFT JOIN players p ON p.accountId=a.id AND p.deletedAt IS NULL";
  const items = (
    connection
      .prepare(
        `SELECT c.id,c.kind,c.title,c.actorId,${actorName} AS actorName,c.entityId,c.createdAt,c.beforeJson,c.afterJson FROM changes c ${join} WHERE ${where} ORDER BY c.createdAt DESC,c.id DESC LIMIT 50 OFFSET ?`,
      )
      .all(...params, (page - 1) * 50) as {
      id: number;
      kind: string;
      title: string;
      actorId: number;
      actorName: string;
      entityId: number | null;
      createdAt: string;
      beforeJson: string | null;
      afterJson: string | null;
    }[]
  ).map(({ beforeJson, afterJson, ...item }) => ({
    ...item,
    fields: changedFields(beforeJson, afterJson),
    ...(head && hasAudit
      ? {
          action:
            connection
              .prepare(
                "SELECT blocked,undoneAt FROM adminActions WHERE changeId=?",
              )
              .get(item.id) ?? null,
        }
      : {}),
  }));
  const actors = connection
    .prepare(
      `SELECT DISTINCT c.actorId AS id,${actorName} AS name FROM changes c ${join} WHERE ${base} ORDER BY name`,
    )
    .all(...kinds) as { id: number; name: string }[];
  const presentKinds = connection
    .prepare(
      `SELECT DISTINCT c.kind FROM changes c WHERE ${base} ORDER BY c.kind`,
    )
    .all(...kinds) as { kind: string }[];
  return {
    items,
    total,
    page,
    actors,
    kinds: presentKinds.map((row) => row.kind),
  };
}

const subjects: Record<string, string> = {
  levels: "Уровень",
  players: "Игрок",
  records: "Рекорд",
  districtExtras: "Достижение района",
  districts: "Район",
  accounts: "Аккаунт",
  changes: "Событие",
  levelHistory: "История уровня",
  ratingHistory: "История рейтинга",
  settings: "Настройка",
  deletedRecordImports: "Запрет импорта",
};
const flags = new Set([
  "inactive",
  "isVerifier",
  "isFirstRk",
  "isFirstLo",
  "isFirstSpb",
  "avatarLocked",
  "hidden",
  "verifiedLocal",
  "active",
  "disabled",
  "listExcluded",
  "headAdmin",
  "seniorAdmin",
  "firstVictorOverride",
]);
export function auditDetails(connection: Database.Database, id: number) {
  const entry = connection
    .prepare(
      "SELECT kind,entityId,beforeJson,afterJson FROM changes WHERE actorId IS NOT NULL AND id=?",
    )
    .get(id) as
    | {
        kind: string;
        entityId: number | null;
        beforeJson: string | null;
        afterJson: string | null;
      }
    | undefined;
  if (!entry || !kinds.some((k) => k === entry.kind))
    throw createError({ statusCode: 404 });
  const action = actionInfo(connection, id);
  const old = auditObject(entry.beforeJson),
    next = auditObject(entry.afterJson);
  const legacy: Patch = {
    table: next?.resource ?? "changes",
    key: { id: entry.entityId },
    before: old?.event ?? old,
    after: next?.event ?? next,
  };
  const patches: Patch[] = action ? JSON.parse(action.patches) : [legacy];
  const cache = new Map<string, string>();
  function value(k: string, v: unknown) {
    if (v == null || v === "") return "—";
    if (flags.has(k)) return v ? "Да" : "Нет";
    if (k === "permissions") {
      let permissions = v;
      if (typeof v === "string") {
        try {
          permissions = JSON.parse(v);
        } catch {
          return "—";
        }
      }
      if (Array.isArray(permissions))
        return (
          permissions
            .map((p: Permission) => permissionLabels[p] ?? p)
            .join(", ") || "Нет прав"
        );
    }
    if (
      [
        "status",
        "fromTier",
        "toTier",
        "region",
        "verificationRegion",
        "dateSource",
        "thresholdSource",
      ].includes(k)
    ) {
      const labels: Record<string, string> = {
        catalog: "Каталог",
        main: "Main list",
        extended: "Extended list",
        legacy: "Legacy list",
        spb: "Санкт-Петербург",
        lo: "Ленинградская область",
        manual: "Вручную",
        video: "По видео",
      };
      if (Object.hasOwn(labels, String(v))) return labels[String(v)]!;
    }
    const table = (
      {
        levelId: "levels",
        equivalentToId: "levels",
        verificationPlayerId: "players",
        playerId: "players",
        districtId: "districts",
        accountId: "accounts",
      } as Record<string, string>
    )[k];
    if (table && typeof v === "number") {
      const key = table + v;
      if (!cache.has(key)) {
        const name = connection
          .prepare(
            "SELECT " +
              (table === "accounts" ? "login" : "name") +
              " FROM " +
              table +
              " WHERE id=?",
          )
          .pluck()
          .get(v);
        cache.set(key, (name ? name + " · " : "") + "#" + v);
      }
      return cache.get(key)!;
    }
    return Array.isArray(v) ? v.join(", ") : String(v);
  }
  const details = patches.flatMap(({ key, table, before, after }) => {
    if (table === "ratingHistoryCauses") return [];
    const fields = [
      ...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
    ].filter(
      (k) => Object.hasOwn(fieldLabels, k) && before?.[k] !== after?.[k],
    );
    const changes = fields
      .map((k) => ({
        label: fieldLabels[k]!,
        before: value(k, before?.[k]),
        after: value(k, after?.[k]),
      }))
      .filter((field) => field.before !== field.after);
    if (!action && !changes.length) {
      for (const field of changedFields(entry.beforeJson, entry.afterJson))
        changes.push({ label: field, before: "Нет данных", after: "Изменено" });
    }
    const subject = subjects[table] ?? "Запись";
    const ref = (
      {
        levels: "levelId",
        players: "playerId",
        districts: "districtId",
        accounts: "accountId",
      } as Record<string, string>
    )[table];
    let name = ref
      ? value(ref, key.id)
      : key.id
        ? "#" + key.id
        : String(key.key ?? "");
    const record =
      table === "records" && key.id
        ? (connection
            .prepare("SELECT playerId,levelId FROM records WHERE id=?")
            .get(key.id) as { playerId: number; levelId: number } | undefined)
        : undefined;
    if (record)
      name +=
        " · " +
        value("playerId", record.playerId) +
        " / " +
        value("levelId", record.levelId);
    if (!record && table === "records" && before?.playerId && before?.levelId)
      name +=
        " · " +
        value("playerId", before.playerId) +
        " / " +
        value("levelId", before.levelId);
    if (table === "settings" && typeof key.key === "string") {
      const labels: Record<string, string> = {
        coreUpdatedAt: "Обновление Coreboard",
        globalUpdatedAt: "Обновление Global Demonlist",
        videoDatesUpdatedAt: "Обновление дат видео",
        mikaGlobalCutoff: "Позиция Mika",
      };
      name = labels[key.key] ?? name;
    }
    if (key.key === "newsHidden") {
      name = "Видимость новостей";
      changes.splice(0, changes.length, {
        label: "Новости",
        before: before?.value === "1" ? "Скрыты" : "Видны",
        after: after?.value === "1" ? "Скрыты" : "Видны",
      });
    }
    return [
      {
        subject: table === "settings" ? name : subject + " " + name,
        operation: !action
          ? ""
          : key.key === "newsHidden"
            ? "Изменено"
            : !before
              ? "Добавлено"
              : !after
                ? "Удалено"
                : "Изменено",
        changes,
      },
    ];
  });
  const special: Record<string, string> = {
    "password-recovery":
      "Пароли не сохраняются в журнале. При необходимости выдайте новый временный пароль.",
    "media-upload":
      "Файл уже загружен. Чтобы убрать его со страницы, отмените изменение соответствующей записи.",
    "admin-undo": "Отмена уже выполнена.",
    sync: "Запуск источника не меняет записи. Результат синхронизации отображается отдельно.",
  };
  return {
    details,
    reason: action?.undoneAt
      ? "Уже отменено"
      : action
        ? action.blocked
        : (special[entry.kind] ??
          "Для этой записи не сохранились данные для безопасной отмены."),
  };
}
