<script setup lang="ts">
defineProps<{ head: boolean }>();
const emit = defineEmits<{ undone: [] }>();
type Details = {
  reason: string | null;
  details: {
    subject: string;
    operation: string;
    changes: { label: string; before: string; after: string }[];
  }[];
};
const dialog = ref<HTMLDialogElement>(),
  selected = ref<AuditPage["items"][number]>(),
  detail = ref<Details>(),
  pending = ref(false),
  notice = ref(""),
  confirming = ref(false);
async function inspect(item: AuditPage["items"][number]) {
  if (pending.value) return;
  selected.value = item;
  detail.value = undefined;
  notice.value = "";
  confirming.value = false;
  pending.value = true;
  dialog.value?.showModal();
  try {
    detail.value = await $fetch<Details>("/api/admin/audit/" + item.id);
  } catch {
    notice.value = "Не удалось загрузить подробности.";
  } finally {
    pending.value = false;
  }
}
async function undo() {
  if (!selected.value || pending.value || detail.value?.reason) return;
  if (!confirming.value) {
    confirming.value = true;
    return;
  }
  pending.value = true;
  try {
    await $fetch("/api/admin/audit/" + selected.value.id + "/undo", {
      method: "POST",
    });
    notice.value = "Действие отменено.";
    dialog.value?.close();
    emit("undone");
    await Promise.all([
      refresh(),
      refreshNuxtData(["catalog", "visibility", "account", "/api/news"]),
    ]);
  } catch (e: any) {
    notice.value =
      e.data?.message || "Не удалось отменить действие. Обновите журнал.";
  } finally {
    pending.value = false;
    confirming.value = false;
  }
}
interface AuditPage {
  items: {
    id: number;
    kind: string;
    title: string;
    actorId: number | null;
    actorName: string;
    entityId: number | null;
    createdAt: string;
    fields: string[];
    action?: { blocked: string | null; undoneAt: string | null } | null;
  }[];
  total: number;
  page: number;
  actors: { id: number; name: string }[];
  kinds: string[];
}
const filters = reactive({ actorId: "", kind: "", search: "" });
const applied = ref({ ...filters });
const page = ref(1);
const { data, error, status, refresh } = await useFetch<AuditPage>(
  "/api/admin/audit",
  {
    query: computed(() => ({
      page: page.value,
      actorId: applied.value.actorId || undefined,
      kind: applied.value.kind || undefined,
      search: applied.value.search.trim() || undefined,
    })),
  },
);
const pageCount = computed(() =>
  Math.max(1, Math.ceil((data.value?.total ?? 0) / 50)),
);
const kindLabels: Record<string, string> = {
  "news-visibility": "Видимость новостей",
  "admin-undo": "Отмена действия",
  "admin-edit": "Изменение данных",
  account: "Настройки аккаунта",
  password: "Изменение пароля",
  "password-recovery": "Временный пароль",
  avatar: "Аватарка",
  record: "Рекорд",
  "record-delete": "Удаление рекорда",
  "record-date": "Дата прохождения",
  "player-delete": "Удаление игрока",
  "player-district": "Район игрока",
  "player-rating": "Рейтинг игрока",
  "district-rating": "Рейтинг района",
  "district-extra": "Достижение района",
  "extra-delete": "Удаление достижения района",
  level: "Позиция уровня",
  "level-exclusion": "Исключение уровня",
  "history-create": "Добавление события",
  "history-edit": "Редактирование события",
  "history-delete": "Удаление события",
  restore: "Восстановление записи",
  sync: "Синхронизация",
  "media-upload": "Загрузка изображения",
};
const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
});
function applyFilters() {
  page.value = 1;
  applied.value = { ...filters };
}
</script>

<template>
  <section class="admin-audit" aria-label="Лог действий администраторов">
    <dialog
      ref="dialog"
      class="audit-dialog"
      aria-labelledby="audit-title"
      @cancel="pending && $event.preventDefault()"
    >
      <header>
        <h2 id="audit-title">{{ selected?.title }}</h2>
        <button autofocus @click="dialog?.close()" :disabled="pending">
          Закрыть
        </button>
      </header>
      <p v-if="selected">
        {{ selected.actorName }} ·
        {{ dateFormatter.format(new Date(selected.createdAt)) }} МСК · №{{
          selected.id
        }}
      </p>
      <p v-if="pending" role="status">Загрузка…</p>
      <div class="audit-scroll">
        <section v-for="(row, i) in detail?.details" :key="i">
          <h3>
            {{ row.subject
            }}<template v-if="row.operation"> · {{ row.operation }}</template>
          </h3>
          <div
            class="audit-values"
            v-for="field in row.changes"
            :key="field.label"
          >
            <b>{{ field.label }}</b
            ><del>{{ field.before }}</del
            ><span aria-hidden="true">→</span><ins>{{ field.after }}</ins>
          </div>
        </section>
      </div>
      <p v-if="notice" role="alert">{{ notice }}</p>
      <p v-if="detail?.reason">{{ detail.reason }}</p>
      <template v-else-if="detail"
        ><p v-if="confirming">
          Вернуть все перечисленные значения и отменить связанные изменения
          истории?
        </p>
        <button class="danger" :disabled="pending" @click="undo">
          {{ confirming ? "Подтвердить отмену" : "Отменить действие" }}
        </button>
      </template>
    </dialog>
    <p v-if="notice && !dialog?.open" role="status">{{ notice }}</p>
    <form class="audit-filters" @submit.prevent="applyFilters">
      <label>
        Администратор
        <select v-model="filters.actorId">
          <option value="">Все администраторы</option>
          <option
            v-for="actor in data?.actors"
            :key="actor.id"
            :value="String(actor.id)"
          >
            {{ actor.name }}
          </option>
        </select>
      </label>
      <label>
        Действие
        <select v-model="filters.kind">
          <option value="">Все действия</option>
          <option v-for="kind in data?.kinds" :key="kind" :value="kind">
            {{ kindLabels[kind] || kind }}
          </option>
        </select>
      </label>
      <label class="audit-search">
        Поиск
        <input
          v-model="filters.search"
          type="search"
          placeholder="Описание действия"
          maxlength="200"
        />
      </label>
      <button type="submit" :disabled="status === 'pending'">Показать</button>
    </form>
    <div class="audit-toolbar">
      <p>Действий: {{ data?.total ?? 0 }}</p>
      <button type="button" :disabled="status === 'pending'" @click="refresh()">
        {{ status === "pending" ? "Загружаем…" : "Обновить" }}
      </button>
    </div>
    <p v-if="error" class="error" role="alert">
      Не удалось загрузить действия администраторов. Попробуйте обновить лог.
    </p>
    <div
      v-else-if="data?.items.length"
      class="table-wrap"
      tabindex="0"
      :aria-busy="status === 'pending'"
    >
      <table aria-label="Действия администраторов">
        <thead>
          <tr>
            <th scope="col">Дата, МСК</th>
            <th scope="col">Администратор</th>
            <th scope="col">Действие</th>
            <th scope="col">Изменённые поля</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in data.items" :key="item.id">
            <td class="audit-date">
              <time :datetime="item.createdAt">{{
                dateFormatter.format(new Date(item.createdAt))
              }}</time>
            </td>
            <td class="audit-actor">
              {{ item.actorName || "Аккаунт удалён" }}
            </td>
            <td>
              {{ item.title }}
              <span v-if="item.action?.undoneAt"> · отменено</span>
              <button v-if="head" class="audit-open" @click="inspect(item)">
                Подробности{{
                  item.action && !item.action.undoneAt && !item.action.blocked
                    ? " и отмена"
                    : ""
                }}
              </button>
            </td>
            <td class="audit-fields">{{ item.fields.join(", ") || "—" }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else-if="status !== 'pending'" class="empty-audit">
      По выбранным условиям действий пока нет.
    </p>
    <nav
      v-if="pageCount > 1"
      class="audit-pagination"
      aria-label="Страницы лога"
    >
      <button
        type="button"
        :disabled="page <= 1 || status === 'pending'"
        @click="page--"
      >
        Назад
      </button>
      <span>{{ page }} / {{ pageCount }}</span>
      <button
        type="button"
        :disabled="page >= pageCount || status === 'pending'"
        @click="page++"
      >
        Далее
      </button>
    </nav>
  </section>
</template>

<style scoped lang="scss">
.audit-filters {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 14px;
  label {
    min-width: 180px;
    flex: 1;
  }
  .audit-search {
    flex: 1.5;
  }
}
.audit-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 22px 0 16px;
  p {
    color: var(--muted);
    margin: 0;
    font-size: 14px;
  }
}
table {
  min-width: 700px;
  font-size: 14px;
  th,
  td {
    padding: 16px;
    text-align: left;
    vertical-align: top;
  }
  th {
    font-size: 13px;
    color: var(--muted);
    font-weight: 500;
  }
}
.audit-date {
  white-space: nowrap;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.audit-actor,
.audit-fields {
  overflow-wrap: anywhere;
}
.audit-fields {
  color: var(--muted);
  max-width: 240px;
}
.empty-audit {
  padding: 24px 0;
  color: var(--muted);
}
.audit-pagination {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-top: 22px;
  span {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
}
@media (max-width: 540px) {
  .audit-filters label {
    min-width: 100%;
  }
}
</style>
<style scoped>
.audit-dialog {
  width: min(810px, 94vw);
  max-height: 92dvh;
  background: var(--surface);
  color: var(--text);
  border: 1px solid var(--line);
  border-radius: 16px;
  padding: 22px;
}
.audit-dialog::backdrop {
  background: #061424aa;
}
.audit-dialog header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.audit-scroll {
  max-height: 48dvh;
  overflow: auto;
  overflow-wrap: anywhere;
  margin: 16px 0;
}
.audit-scroll h3 {
  margin: 14px 0 6px;
  font-size: 16px;
}
.audit-values {
  display: grid;
  grid-template-columns: 1fr 1.4fr 16px 1.4fr;
  gap: 8px;
  font-size: 14px;
  padding-block: 6px;
  border-bottom: 1px solid var(--line);
}
.audit-values del {
  color: var(--muted);
  text-decoration: none;
}
.audit-values ins {
  text-decoration: none;
  font-weight: 600;
}
.audit-open {
  display: block;
  margin-top: 8px;
  font-size: 13px;
}
@media (max-width: 600px) {
  .audit-values {
    grid-template-columns: 1fr 16px 1fr;
  }
  .audit-values b {
    grid-column: 1/-1;
  }
}
</style>
