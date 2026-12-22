<script setup lang="ts">
import type { EntityResource } from "~/types/admin";
import type { Permission } from "#shared/types/domain";
const { data: session } = await useAccount();
const user = computed(() => session.value?.user);
if (!user.value) await navigateTo("/login");
else if (
  !user.value.headAdmin &&
  !user.value.seniorAdmin &&
  !user.value.permissions.length
)
  throw createError({
    statusCode: 403,
    statusMessage: "Нет прав на администрирование",
  });
const { data, refresh, error: loadError } = await useFetch("/api/admin");
const { viewAsUser } = useAdminView();
const can = (p: Permission) =>
  !!user.value?.headAdmin || !!user.value?.permissions.includes(p);
const visibilityBusy = ref(false),
  visibilityError = ref("");
async function toggleNews() {
  if (!data.value || visibilityBusy.value) return;
  visibilityBusy.value = true;
  visibilityError.value = "";
  try {
    await $fetch("/api/admin/visibility", {
      method: "POST",
      body: { hidden: !data.value.newsHidden },
    });
    await Promise.all([
      refresh(),
      refreshNuxtData(["visibility", "/api/news"]),
    ]);
  } catch {
    visibilityError.value =
      "Не удалось изменить видимость новостей. Обновите страницу.";
  } finally {
    visibilityBusy.value = false;
  }
}
const tabs = computed(() => [
  ...(can("players:write") ? [{ key: "players", label: "Игроки" }] : []),
  ...(can("levels:write") ? [{ key: "levels", label: "Уровни" }] : []),
  ...(can("levels:write") || can("sync:run")
    ? [{ key: "coreboard", label: "Coreboard" }]
    : []),
  ...(can("records:write") ? [{ key: "records", label: "Рекорды" }] : []),
  ...(can("districts:write")
    ? [
        { key: "districts", label: "Районы" },
        { key: "extras", label: "Достижения районов" },
      ]
    : []),
  ...(can("news:write") ? [{ key: "news", label: "Новости" }] : []),
  ...(user.value?.headAdmin
    ? [{ key: "accounts", label: "Аккаунты и права" }]
    : []),
  ...(!user.value?.headAdmin && user.value?.seniorAdmin
    ? [{ key: "recovery", label: "Восстановление аккаунтов" }]
    : []),
  ...(user.value?.headAdmin || user.value?.seniorAdmin
    ? [{ key: "audit", label: "Действия администраторов" }]
    : []),
  ...(can("sync:run") ? [{ key: "sync", label: "Синхронизация" }] : []),
]);
const { playful } = useDesign();
const route = useRoute();
const adminIcons: Record<string, string> = {
  players: "users",
  levels: "list",
  records: "trophy",
  districts: "map",
  coreboard: "globe",
  extras: "plus",
  accounts: "shield",
  news: "news",
  recovery: "user",
  audit: "history",
  sync: "replay",
};
const sections = computed(() =>
  tabs.value.map((t) => ({ ...t, value: t.key, icon: adminIcons[t.key] })),
);
const tab = ref(
  tabs.value.find((t) => t.key === route.query.tab)?.key ||
    tabs.value[0]?.key ||
    "",
);
const focusSection = ref<HTMLElement>();
function switchPanel(key: string) {
  if (tab.value === key) return;
  tab.value = key;
  void navigateTo(
    { path: route.path, query: { ...route.query, tab: key } },
    { replace: true },
  );
  const content = focusSection.value;
  if (content && content.getBoundingClientRect().top < 0)
    content.scrollIntoView({ block: "start" });
}
watch(
  () => route.query.tab,
  (key) => {
    const next = tabs.value.find((t) => t.key === key);
    if (next) tab.value = next.key;
  },
);

const busy = ref(false),
  notice = ref(""),
  syncError = ref("");
const dateBusy = ref(false),
  dateNotice = ref(""),
  dateError = ref("");
const schemas = useAdminSchemas(data);
const editor = computed(() =>
  ["sync", "coreboard", "audit", "recovery"].includes(tab.value)
    ? undefined
    : schemas.value[tab.value as EntityResource],
);
const sectionInfo: Record<string, string> = {
  players: "Профили игроков, районы и привязки к глобальному листу.",
  levels: "Обложки, видео и оригинальные верификации местными игроками.",
  records:
    "Ручные и импортированные достижения. Только активные рекорды входят в рейтинг.",
  districts: "Районы Санкт-Петербурга и Ленинградской области.",
  extras:
    "Подтверждённые прохождения района без привязки к конкретному игроку.",
  news: "Новости сообщества для публичной ленты изменений.",
  accounts: "Аккаунты пользователей и доступ к разделам сайта.",
  recovery:
    "Выдача временного пароля с обязательной сменой при следующем входе.",
  audit: "Изменения данных и действия администрации. Время по Москве.",
  coreboard:
    "Листовые и эндинг-проценты, ручные значения и новые уровни глобального топ-150.",
  sync: "Обновления глобальных позиций, процентов и принятых рекордов.",
};
const runLabels: Record<string, string> = {
  success: "Завершено",
  partial: "С замечаниями",
  failed: "Ошибка",
  running: "Выполняется",
};
function formatRunDate(value: string) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Moscow",
  }).format(new Date(value));
}
function summarizeRun(value: string | null) {
  if (!value) return "Ожидаем результат обновления…";
  try {
    const result = JSON.parse(value);
    return `Уровней: ${result.levels ?? 0}. Игроков: ${result.players ?? 0}. ${Array.isArray(result.warnings) ? result.warnings.join(" · ") : ""}`;
  } catch {
    return value;
  }
}
useHead({ title: "Администрирование — СПб Demonlist" });
async function saved() {
  await refresh();
  await refreshNuxtData("catalog");
  if (tab.value === "accounts") await refreshNuxtData("account");
}
async function sync() {
  if (busy.value || dateBusy.value) return;
  busy.value = true;
  notice.value = "";
  syncError.value = "";
  try {
    const result = await $fetch("/api/admin/sync", { method: "POST" });
    notice.value = `Обновлено уровней: ${result.levels}, игроков: ${result.players}. ${result.warnings.join(" · ")}`;
    await saved();
  } catch (e: any) {
    syncError.value = e.data?.message || "Ошибка синхронизации";
    await refresh();
  } finally {
    busy.value = false;
  }
}
async function syncDates() {
  if (busy.value || dateBusy.value) return;
  dateBusy.value = true;
  dateNotice.value = "";
  dateError.value = "";
  try {
    const result = await $fetch("/api/admin/sync-video-dates", {
      method: "POST",
    });
    dateNotice.value = `Проверено видео: ${result.checked}. Обновлено записей: ${result.updated}. Без доступной даты: ${result.unavailable}.${result.deferred ? ` Осталось ${result.deferred} видео — нажми ещё раз, чтобы обработать следующий пакет.` : ""}`;
    await saved();
  } catch (error: any) {
    dateError.value = error.data?.message || "Не удалось обновить даты видео";
  } finally {
    dateBusy.value = false;
  }
}
</script>
<template>
  <section class="admin-page" :class="{ playful }">
    <header class="page-heading">
      <h1>Управление листом</h1>
      <NuxtLink to="/account/settings" class="admin-identity">
        <AppIcon name="shield" :size="23" />
        <span
          >{{ user?.login
          }}<small>{{
            user?.headAdmin
              ? "Главный администратор"
              : user?.seniorAdmin
                ? "Старший администратор"
                : "Администратор"
          }}</small></span
        >
      </NuxtLink>
    </header>
    <div v-if="loadError" class="load-error error" role="alert">
      <p>Не удалось загрузить админку.</p>
      <button @click="refresh()">Попробовать снова</button>
    </div>
    <div class="workspace">
      <aside class="tools">
        <nav class="admin-nav" aria-label="Разделы админки">
          <button
            v-for="t in sections"
            :key="t.key"
            :class="{ active: tab === t.key }"
            :aria-pressed="tab === t.key"
            @click="switchPanel(t.key)"
          >
            <AppIcon :name="t.icon || 'list'" :size="18" />{{ t.label }}
          </button>
        </nav>
        <ChoiceMenu
          class="nav-choice"
          :model-value="tab"
          label="Раздел админки"
          :options="sections"
          @update:model-value="switchPanel"
        />
        <label class="user-view"
          ><input v-model="viewAsUser" type="checkbox" /> Показывать сайт от
          лица пользователя</label
        >
      </aside>
      <div class="active-section" ref="focusSection">
        <div class="section-intro" :key="tab">
          <h2>{{ tabs.find((t) => t.key === tab)?.label }}</h2>
          <p>{{ sectionInfo[tab] }}</p>
        </div>
        <section
          v-if="tab === 'news' && user?.headAdmin"
          class="visibility-control"
        >
          <p>
            {{
              data?.newsHidden
                ? "Вкладка и лента закрыты для всех. Записи сохранены."
                : "Новости видны всем посетителям."
            }}
          </p>
          <button :disabled="visibilityBusy" @click="toggleNews">
            {{
              data?.newsHidden ? "Показать новости" : "Скрыть новости от всех"
            }}
          </button>
          <p v-if="visibilityError" role="alert" class="error">
            {{ visibilityError }}
          </p>
        </section>
        <AdminEditor
          v-if="editor"
          :resource="tab as EntityResource"
          :fields="editor.fields"
          :rows="editor.rows"
          :columns="editor.columns"
          :allow-create="editor.create"
          @saved="saved"
        />
        <AdminAuditLog
          v-if="tab === 'audit'"
          :head="!!user?.headAdmin"
          @undone="refresh()"
        />
        <AdminAccountRecovery
          v-if="tab === 'recovery'"
          :accounts="data?.accounts ?? []"
        />
        <CoreboardPanel
          v-if="tab === 'coreboard'"
          :levels="data?.levels ?? []"
          :can-edit="can('levels:write')"
          :can-sync="can('sync:run')"
          :busy="busy || dateBusy || !!data?.pendingSync"
          :notice="notice"
          :error="syncError"
          @sync="sync"
        />
        <div v-if="tab === 'sync'" class="sync-layout">
          <section class="sync-settings panel">
            <div class="sync-heading">
              <AppIcon name="globe" :size="23" />
              <h3>Обновление источников</h3>
            </div>
            <span class="schedule"
              ><AppIcon name="clock" :size="15" /> Автоматически каждый
              час</span
            >
            <p>
              Позиции уровней и принятые рекорды приходят из Demonlist. Листовые
              и эндинг-проценты — из Coreboard.
            </p>
            <p>
              Импортируются рекорды привязанных игроков. Ручные решения
              сохраняются, а исчезнувшие из источника рекорды остаются
              активными.
            </p>
            <div class="sync-actions">
              <button
                class="primary"
                :disabled="busy || dateBusy || data?.pendingSync"
                @click="sync"
              >
                <AppIcon name="history" :size="16" />{{
                  busy || data?.pendingSync
                    ? "Синхронизация выполняется…"
                    : "Обновить сейчас"
                }}</button
              ><button @click="refresh()">Обновить статус</button>
            </div>
            <p class="sync-note">
              Публичный API Demonlist обновляет кеш примерно раз в час.
            </p>
            <p v-if="notice" class="sync-result" role="status">{{ notice }}</p>
            <p v-if="syncError" class="error" role="alert">{{ syncError }}</p>
            <div class="date-sync">
              <h3>Даты видео</h3>
              <p>
                Обновляет даты прохождений по видео YouTube. Даты, указанные
                вручную, сохраняются. Один запуск проверяет до 60 видео.
              </p>
              <button
                type="button"
                :disabled="dateBusy || busy || data?.pendingSync"
                @click="syncDates"
              >
                {{
                  dateBusy
                    ? "Проверяем даты видео…"
                    : "Синхронизировать даты видео"
                }}
              </button>
              <p v-if="dateNotice" class="sync-result" role="status">
                {{ dateNotice }}
              </p>
              <p v-if="dateError" class="error" role="alert">{{ dateError }}</p>
            </div>
          </section>
          <section class="sync-history panel">
            <div class="history-heading">
              <h3>Последние запуски</h3>
              <span>Время по Москве</span>
            </div>
            <div class="runs">
              <article v-for="run in data?.syncRuns" :key="run.id">
                <div class="run-heading">
                  <strong :class="['run-status', run.status]"
                    ><span></span
                    >{{ runLabels[run.status] || run.status }}</strong
                  ><time :datetime="run.startedAt">{{
                    formatRunDate(run.startedAt)
                  }}</time>
                </div>
                <p :class="{ 'run-error': run.error }">
                  {{ run.error || summarizeRun(run.summary) }}
                </p>
              </article>
              <p v-if="!data?.syncRuns.length" class="empty-runs">
                Здесь появятся результаты первого обновления.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  </section>
</template>
<style scoped lang="scss">
.page-heading,
.admin-identity,
.user-view,
.visibility-control,
.sync-actions,
.sync-heading,
.run-heading,
.history-heading,
.run-status,
.schedule {
  display: flex;
  align-items: center;
  gap: 12px;
}
.page-heading {
  margin-bottom: 38px;
}
h1 {
  font-size: clamp(35px, 4.1vw, 60px);
}
.admin-identity {
  font-size: 16px;
  line-height: 1.32;
  font-weight: 625;
  overflow-wrap: anywhere;
}
.admin-identity:hover,
.admin-identity svg {
  color: var(--accent);
}
.admin-identity small {
  display: block;
  color: var(--muted);
  font-size: 13px;
  font-weight: 460;
}
.workspace {
  display: grid;
  grid-template-columns: clamp(215px, 18vw, 256px) minmax(0, 1fr);
  align-items: start;
  gap: clamp(20px, 3vw, 48px);
}
.tools {
  position: sticky;
  top: 20px;
  max-height: calc(100dvh - 40px);
  overflow: auto;
  scrollbar-width: thin;
  padding: 5px 5px 14px;
  margin: -5px;
}
.admin-nav {
  display: grid;
  gap: 3px;
}
.admin-nav button {
  background: none;
  line-height: 1.3;
  font-size: 15px;
  justify-content: start;
  padding: 11px 14px;
  gap: 13px;
  font-weight: 520;
  text-align: left;
}
.admin-nav svg {
  color: var(--muted);
  flex: none;
}
.admin-nav button:hover {
  background: var(--surface);
}
.admin-nav button.active {
  background: var(--ink);
  color: var(--on-ink);
  box-shadow:
    var(--lift),
    inset 0 1px 2px #fff3;
}
.active svg {
  color: inherit;
}
.user-view {
  margin: 20px 10px 0;
  border-top: 1px solid var(--line);
  padding-top: 19px;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.42;
  cursor: pointer;
  font-weight: 500;
  align-items: flex-start;
}
.user-view input {
  margin-top: 2px;
}
.nav-choice {
  display: none;
}
.active-section {
  scroll-margin-top: 24px;
  min-width: 0;
}
.section-intro {
  margin-bottom: 24px;
  animation: rise 0.37s var(--ease);
}
.section-intro p {
  line-height: 1.42;
  color: var(--muted);
  max-width: 71ch;
  margin-top: 8px;
  font-size: 15px;
}
h2 {
  font-size: clamp(25px, 2.4vw, 36px);
}
.visibility-control {
  flex-wrap: wrap;
  justify-content: space-between;
  padding: 18px 20px;
  margin-bottom: 24px;
  background: var(--surface);
  border-radius: var(--radius-sm);
  box-shadow: var(--glint), var(--lift);
}
.visibility-control p {
  font-size: 15px;
}
.sync-layout {
  display: grid;
  gap: 24px;
  font-size: 15px;
}
.sync-heading {
  color: var(--text);
  margin-bottom: 6px;
  svg {
    color: var(--accent);
  }
}
.sync-settings {
  color: var(--muted);
  display: grid;
  gap: 14px;
}
.sync-settings p {
  max-width: 78ch;
}
.schedule {
  color: var(--water);
  gap: 7px;
  font-size: 14px;
  font-weight: 535;
}
.sync-actions,
.run-heading,
.history-heading {
  flex-wrap: wrap;
}
.sync-note {
  font-size: 13px;
}
.sync-result,
.success {
  color: var(--success);
}
.run-error,
.failed {
  color: var(--danger);
}
.partial {
  color: var(--warm);
}
.date-sync {
  border-top: 1px solid var(--line);
  margin-top: 7px;
  padding-top: 22px;
  display: grid;
  justify-items: start;
  gap: 14px;
}
.date-sync h3 {
  color: var(--text);
}
.date-sync button {
  color: var(--text);
}
.run-heading,
.history-heading {
  justify-content: space-between;
}
.history-heading span,
.run-heading time,
.empty-runs {
  color: var(--muted);
  font-size: 14px;
}
.run-status {
  gap: 9px;
  font-weight: 595;
  span {
    width: 7px;
    height: 7px;
    background: currentColor;
    border-radius: 9px;
  }
}
.runs {
  margin-top: 18px;
}
article {
  padding: 15px 0;
  overflow-wrap: anywhere;
  line-height: 1.46;
}
article p {
  margin-top: 7px;
}
article + article {
  border-top: 1px solid var(--line);
}
.playful {
  h1 {
    font-family: var(--display);
    font-weight: var(--display-weight);
    font-size: clamp(28px, 3.8vw, 52px);
    line-height: 1.16;
  }
  .admin-nav button.active {
    transform: rotate(-1.3deg);
  }
}
@media (min-width: 1450px) {
  :global(#main-content:has(.admin-page)) {
    max-width: 1430px;
    width: calc(100% - var(--gutter) * 2);
  }
}
@media (max-width: 1060px) {
  .workspace {
    grid-template-columns: minmax(0, 1fr);
  }
  .tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 18px;
    position: static;
    overflow: visible;
    margin: 0;
    padding: 0;
  }
  .nav-choice {
    display: grid;
    width: min(365px, 100%);
  }
  .user-view {
    border: 0;
    padding: 0;
    margin: 0;
  }
  .admin-nav {
    display: none;
  }
  .page-heading {
    margin-bottom: 24px;
  }
}
@media (max-width: 680px) {
  .page-heading {
    align-items: start;
  }
  .admin-identity {
    font-size: 14px;
    gap: 8px;
    align-items: center;
  }
  .admin-identity span {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 3px 11px;
  }
  .nav-choice {
    width: 100%;
  }
  .section-intro h2 {
    font-size: 24px;
  }
  .tools {
    gap: 14px;
  }
  .section-intro {
    margin: 8px 0 18px;
  }
  .user-view {
    font-size: 13px;
    gap: 9px;
  }
  .sync-actions button {
    width: 100%;
  }
  .schedule {
    font-size: 13px;
  }
}
</style>
