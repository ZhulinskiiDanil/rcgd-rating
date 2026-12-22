<script setup lang="ts">
import { hasLevelPage } from "#shared/utils/rating";
import type { Permission } from "#shared/types/domain";
const { playful } = useDesign();
const { data: catalog } = await useCatalog();
const { showAdminControls } = useAdminView();
const { data: account } = useNuxtData<{
  user: { headAdmin: boolean; permissions: Permission[] } | null;
}>("account");
const canEdit = computed(
  () =>
    showAdminControls.value &&
    (account.value?.user?.headAdmin ||
      account.value?.user?.permissions.includes("history:write")),
);
const selected = ref<number[]>([]),
  deleting = ref(false),
  busy = ref(false),
  deleteError = ref("");
const page = ref(1),
  kind = ref("level"),
  search = ref("");
watch([kind, search], () => {
  page.value = 1;
});
const { data, error, status, refresh } = await useFetch("/api/changes", {
  query: { page, kind, search },
});
watch([page, kind, search], () => {
  selected.value = [];
  deleting.value = false;
});
async function refreshed() {
  selected.value = [];
  deleting.value = false;
  await refresh();
}
async function removeSelected() {
  busy.value = true;
  deleteError.value = "";
  try {
    await $fetch("/api/admin/history/batch", {
      method: "DELETE",
      body: {
        events: (data.value ?? [])
          .filter((event) => selected.value.includes(event.id))
          .map(({ id, updatedAt }) => ({ id, updatedAt })),
      },
    });
    await refreshed();
  } catch (cause: any) {
    deleteError.value = cause.data?.message || "Не удалось удалить события";
  } finally {
    busy.value = false;
  }
}
const labels: Record<string, string> = {
  level: "Уровни",
  "player-rating": "Игроки",
  "district-rating": "Районы",
};
function link(eventKind: string, id: number | null) {
  if (!id) return null;
  if (eventKind === "level")
    return catalog.value?.levels.some((l) => l.id === id && hasLevelPage(l))
      ? `/levels/${id}`
      : null;
  if (eventKind === "player-rating") return `/players/${id}`;
  if (eventKind === "district-rating")
    return catalog.value?.districts.some(
      (d) => d.id === id && (d.completionCount || d.legacyCompletionCount),
    )
      ? `/districts/${id}`
      : null;
  return null;
}
function icon(eventKind: string) {
  if (eventKind === "level" || eventKind === "threshold") return "list";
  if (eventKind.startsWith("record")) return "trophy";
  if (eventKind.startsWith("district")) return "map";
  if (eventKind.startsWith("player")) return "users";
  return "history";
}
const date = (value: string) =>
  new Date(value).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  });
const time = (value: string) =>
  new Date(value).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Moscow",
  });
const groups = computed(() => {
  const result: { date: string; events: NonNullable<typeof data.value> }[] = [];
  for (const event of data.value ?? []) {
    const day = date(event.createdAt);
    const last = result[result.length - 1];
    if (last?.date === day) last.events.push(event);
    else result.push({ date: day, events: [event] });
  }
  return result;
});
const toolbar = ref<HTMLElement>();
function turnToPage(next: number) {
  page.value = next;
  toolbar.value?.focus({ preventScroll: true });
  toolbar.value?.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
const levels = computed(
  () =>
    new Map(catalog.value?.levels.map((level) => [level.id, level] as const)),
);
const players = computed(
  () =>
    new Map(
      catalog.value?.players
        .filter((player) => !player.hidden)
        .map((player) => [player.id, player] as const),
    ),
);
useHead({ title: "История изменений · СПб Demonlist" });
</script>
<template>
  <section class="changelog-page" :class="{ playful }">
    <header class="page-heading">
      <div>
        <h1>История изменений</h1>
      </div>
      <span class="timezone"
        ><AppIcon name="clock" :size="17" />Московское время</span
      >
    </header>
    <div class="history-toolbar" ref="toolbar" tabindex="-1">
      <div class="segmented" role="group" aria-label="Тип события">
        <button
          v-for="(label, key) in labels"
          :key="key"
          type="button"
          :aria-pressed="kind === key"
          @click="kind = key"
        >
          {{ label }}
        </button>
      </div>
      <label class="search-field"
        ><AppIcon name="search" :size="19" /><input
          v-model="search"
          type="search"
          placeholder="Поиск по событиям"
          aria-label="Поиск по событиям"
      /></label>
    </div>
    <template v-if="canEdit">
      <HistoryEventCreator @saved="refreshed()" />
      <div v-if="data?.length" class="batch-toolbar">
        <label
          ><input
            type="checkbox"
            :checked="selected.length === data.length"
            :disabled="busy"
            @change="
              selected = ($event.target as HTMLInputElement).checked
                ? data.map((event) => event.id)
                : []
            "
          />
          Выбрать события на странице</label
        >
        <button
          type="button"
          :disabled="!selected.length || busy"
          @click="deleting = true"
        >
          Удалить выбранные ({{ selected.length }})
        </button>
      </div>
      <div v-if="deleting" class="batch-confirm panel" role="alert">
        <p>
          Удалить выбранные события ({{ selected.length }})? Связанные записи
          истории уровней, игроков и районов будут удалены. Отменить удаление
          сможет главный администратор в журнале действий.
        </p>
        <button type="button" :disabled="busy" @click="removeSelected">
          {{ busy ? "Удаляем…" : "Удалить события" }}
        </button>
        <button type="button" :disabled="busy" @click="deleting = false">
          Оставить
        </button>
      </div>
      <p v-if="deleteError" class="error" role="alert">{{ deleteError }}</p>
    </template>
    <div v-if="error" class="error">
      Не удалось загрузить историю.
      <button @click="refresh()">Повторить</button>
    </div>
    <div class="timeline" :aria-busy="status === 'pending'">
      <section v-for="group in groups" :key="group.date" class="day-group">
        <h2>{{ group.date }}</h2>
        <ol role="list">
          <li
            v-for="c in group.events"
            :key="c.id"
            class="event"
            :class="{ 'needs-review': c.kind === 'record-review' }"
          >
            <div class="event-figure" aria-hidden="true">
              <LevelArtwork
                v-if="
                  c.kind === 'level' && c.entityId && levels.has(c.entityId)
                "
                :level="levels.get(c.entityId)!"
              />
              <UserAvatar
                v-else-if="
                  c.kind === 'player-rating' &&
                  c.entityId &&
                  players.has(c.entityId)
                "
                :name="players.get(c.entityId)!.name"
                :url="players.get(c.entityId)!.avatar"
              />
              <AppIcon v-else :name="icon(c.kind)" />
            </div>
            <div class="event-content">
              <div class="event-meta">
                <label v-if="canEdit" class="select-event"
                  ><input
                    v-model="selected"
                    type="checkbox"
                    :value="c.id"
                    :disabled="busy"
                    :aria-label="`Выбрать событие: ${c.title}`"
                  />
                  Выбрать</label
                >
                <span>{{ labels[c.kind] || c.kind }}</span
                ><time :datetime="c.createdAt">{{ time(c.createdAt) }}</time>
              </div>
              <p class="event-title">
                <NuxtLink
                  v-if="link(c.kind, c.entityId)"
                  :to="link(c.kind, c.entityId)!"
                  >{{ c.title }}</NuxtLink
                ><span v-else>{{ c.title }}</span>
              </p>
              <HistoryEventEditor
                type="changes"
                :event="c"
                @saved="refreshed()"
              />
            </div>
          </li>
        </ol>
      </section>
    </div>
    <div v-if="!data?.length && !error" class="empty-history panel">
      <AppIcon name="history" />
      <h2>
        {{ status === "pending" ? "Загружаем историю" : "Событий пока нет" }}
      </h2>
      <p v-if="status !== 'pending'">
        Попробуйте другой запрос или тип события.
      </p>
    </div>
    <nav
      v-if="page > 1 || (data?.length ?? 0) >= 50"
      class="history-pagination"
      aria-label="Страницы истории"
    >
      <button
        :disabled="page === 1 || status === 'pending'"
        @click="turnToPage(page - 1)"
      >
        <AppIcon name="chevron" />Назад</button
      ><span aria-live="polite">Страница {{ page }}</span
      ><button
        :disabled="(data?.length ?? 0) < 50 || status === 'pending'"
        @click="turnToPage(page + 1)"
      >
        Далее<AppIcon name="chevron" />
      </button>
    </nav>
  </section>
</template>
<style scoped lang="scss">
.changelog-page {
  max-width: 1080px;
  margin: auto;
}
.page-heading {
  align-items: center;
}
.timezone,
.event-meta,
.batch-toolbar,
.select-event,
.batch-toolbar label,
.batch-confirm,
.history-pagination {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.timezone {
  color: var(--muted);
  font-size: 14px;
}
.history-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: clamp(28px, 4vw, 48px);
  scroll-margin-top: calc(var(--header) + 10px);
  outline: 0;
}
.search-field {
  width: min(360px, 100%);
}
.segmented {
  background: var(--glass);
  box-shadow: var(--glint), var(--lift);
}
.segmented [aria-pressed="true"] {
  background: var(--ink);
  color: var(--on-ink);
}
.batch-toolbar,
.batch-confirm {
  justify-content: space-between;
  margin: 16px 0;
}
.batch-confirm p {
  flex-basis: 100%;
}
.batch-toolbar button,
.batch-confirm button:first-of-type {
  background: var(--danger-soft);
  color: var(--danger);
}
.timeline {
  display: grid;
  gap: 40px;
  transition: opacity 0.25s;
}
.timeline[aria-busy="true"] {
  opacity: 0.64;
}
.day-group {
  display: grid;
  grid-template-columns: clamp(174px, 20vw, 242px) minmax(0, 1fr);
  align-items: start;
  gap: 20px;
}
h2 {
  font-size: clamp(19px, 1.8vw, 25px);
  position: sticky;
  top: calc(var(--header) + 16px);
  padding: 22px 0 0;
}
ol {
  list-style: none;
  padding: 0;
  position: relative;
}
.event {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 18px;
  padding: 20px 0;
  isolation: isolate;
}
.event:before {
  content: "";
  position: absolute;
  top: 25px;
  left: -32px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--bg);
  border: 2px solid color-mix(in srgb, var(--accent) 50%, var(--surface-raised));
  box-shadow: 0 0 0 5px var(--bg);
  transition: background 0.3s;
}
.event:not(:last-child):after {
  content: "";
  position: absolute;
  top: 35px;
  bottom: -20px;
  left: -28px;
  background: var(--line);
  width: 1px;
  z-index: -1;
}
.event:first-child:before,
.event:has(a:hover):before {
  background: var(--signal);
  border-color: var(--signal);
}
.event + .event {
  border-top: 1px solid var(--line);
}
.event-figure {
  display: grid;
  place-items: center;
  flex: none;
  width: 84px;
  height: 48px;
  align-self: flex-start;
  border-radius: 12px;
  overflow: hidden;
  color: var(--muted);
}
.event-figure:has(.level-artwork) {
  box-shadow: var(--lift);
}
.event-figure img {
  width: 48px;
  height: 48px;
}
.event-content {
  display: grid;
  grid-template-columns: 1fr max-content;
  min-width: 0;
  flex: 1;
  align-items: start;
  gap: 8px 14px;
}
.event-meta {
  grid-area: 1/2;
  white-space: nowrap;
  justify-content: flex-end;
  font-family: var(--numeric);
  font-variant-numeric: tabular-nums;
  font-size: 14px;
  color: var(--muted);
  margin-top: 4px;
}
.select-event {
  font-size: 12px;
  cursor: pointer;
}
.event-meta > span {
  display: none;
}
.event-title {
  grid-area: 1/1;
  min-width: 0;
  font-size: clamp(16px, 1.37vw, 19px);
  font-weight: 530;
  line-height: 1.43;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
  align-self: center;
}
.event-title a:hover {
  color: var(--accent);
}
.event-content > :last-child:not(.event-title) {
  grid-column: 1/-1;
}
.empty-history {
  text-align: center;
  h2 {
    position: static;
    padding: 8px 0;
  }
}
.history-pagination {
  justify-content: center;
  gap: 20px;
  margin-top: 38px;
  font-size: 14px;
}
.history-pagination button:first-child svg {
  transform: rotate(180deg);
}
.playful {
  h1 {
    font-family: var(--display);
    font-size: clamp(31px, 4.35vw, 62px);
    font-weight: var(--display-weight);
    line-height: 1.2;
  }
  h2 {
    color: var(--accent);
    transform: rotate(-3deg);
  }
  ol {
    padding: 6px clamp(16px, 2.4vw, 34px);
    background: var(--surface);
    border-radius: var(--radius);
    box-shadow: var(--shadow), var(--glint);
  }
  .event:before,
  .event:after {
    display: none;
  }
  .event-figure {
    transform: rotate(-4deg);
    transition: transform 0.35s var(--spring);
  }
  .event:nth-child(even) .event-figure {
    transform: rotate(4deg);
  }
  .event:has(a:hover) .event-figure {
    transform: rotate(0) scale(1.09);
  }
}
@media (min-width: 861px) {
  .changelog-page:not(.playful) .day-group {
    gap: 52px;
  }
}
@media (max-width: 860px) {
  .page-heading {
    flex-direction: column;
    align-items: start;
  }
  .day-group {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  h2 {
    position: static;
    padding: 0;
  }
  .changelog-page:not(.playful) ol {
    margin-left: 32px;
  }
  .playful h2 {
    transform-origin: left center;
    transform: rotate(-1deg);
  }
}
@media (max-width: 660px) {
  .history-toolbar {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 11px;
  }
  .search-field {
    width: 100%;
  }
  .segmented button {
    flex: 1;
    font-size: 14px;
  }
  .changelog-page:not(.playful) ol {
    margin-left: 15px;
  }
  .event {
    gap: 12px;
    padding: 16px 0;
  }
  .event:before {
    left: -18px;
    top: 22px;
    width: 7px;
    height: 7px;
  }
  .event:not(:last-child):after {
    left: -15px;
    top: 35px;
    bottom: -16px;
  }
  .event-content {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .event-title {
    grid-area: 2/1;
    font-size: 15px;
  }
  .event-meta {
    grid-area: 1/1;
    justify-content: space-between;
    margin: 0;
    font-size: 12px;
  }
  .event-figure {
    width: 62px;
    height: 38px;
    border-radius: 9px;
  }
  .event-figure img {
    height: 38px;
    width: 38px;
  }
  .history-pagination {
    gap: 9px;
    font-size: 13px;
  }
  .history-pagination button {
    font-size: 14px;
    padding: 9px 12px;
  }
}
@media (max-width: 375px) {
  .event-figure {
    display: none;
  }
  .history-pagination button {
    padding: 9px 7px;
    gap: 4px;
  }
}
</style>
