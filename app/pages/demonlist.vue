<script setup lang="ts">
import { effectivePercent } from "#shared/utils/rating";
import { regionalFirstVictors } from "#shared/utils/victors";
const { data, error, refresh } = await useCatalog();
const { data: session } = await useAccount();
const route = useRoute();
const search = useState("level-filter", () => "");
const completion = useState("level-progress", () => "all");
const view = useLevelView("catalog");
const lastVisit = useState<number | null>("visited-level", () => null);
onMounted(async () => {
  if (!lastVisit.value) return;
  await nextTick();
  document
    .querySelector<HTMLElement>(
      '[data-level="' + lastVisit.value + '"] a.level-row',
    )
    ?.focus({ preventScroll: true });
  lastVisit.value = null;
});
onBeforeRouteLeave((to) => {
  if (!to.path.startsWith("/levels/")) {
    lastVisit.value = null;
    return;
  }
  lastVisit.value = Number(to.params.id);
});
const tier = computed(() =>
  ["extended", "legacy"].includes(String(route.query.list))
    ? String(route.query.list)
    : "main",
);
const tabs = [
  { key: "main", label: "Main list", range: "1–75" },
  { key: "extended", label: "Extended list", range: "76–150" },
  { key: "legacy", label: "Legacy list", range: "" },
];
const player = computed(() =>
  data.value?.players.find((p) => p.accountId === session.value?.user?.id),
);
const playerRegion = computed(
  () =>
    data.value?.districts.find(
      (district) => district.id === player.value?.districtId,
    )?.region,
);
const firstLabel = computed(() =>
  playerRegion.value === "spb"
    ? "Первый в Санкт-Петербурге"
    : playerRegion.value === "lo"
      ? "Первый в Ленинградской области"
      : "Первый в регионе",
);
const personalResults = computed(() =>
  Object.fromEntries(
    (data.value?.records ?? [])
      .filter(
        (record) =>
          record.playerId === player.value?.id &&
          effectivePercent({ ...record, note: "" }) > 0,
      )
      .map((record) => [
        record.levelId,
        {
          percent: effectivePercent({ ...record, note: "" }),
          position:
            data.value?.levels.find((level) => level.id === record.levelId)
              ?.localRank ?? null,
        },
      ]),
  ),
);
const hasProgressLevels = computed(() =>
  (data.value?.levels ?? []).some(
    (level) =>
      level.status === tier.value &&
      level.globalRank !== null &&
      level.globalRank <= 150,
  ),
);
watch(tier, () => {
  completion.value = "all";
  if (import.meta.client) window.scrollTo({ top: 0, behavior: "instant" });
});
const completed = computed(
  () =>
    new Set(
      data.value?.records
        .filter(
          (r) =>
            r.playerId === player.value?.id &&
            effectivePercent({ ...r, note: "" }) === 100,
        )
        .map((r) => r.levelId),
    ),
);
const victors = computed(() =>
  Object.fromEntries(
    (data.value?.levels ?? [])
      .filter((l) => l.status === tier.value)
      .map((l) => [
        l.id,
        regionalFirstVictors(data.value!, l.id).filter((r) => r.hasCompletions),
      ]),
  ),
);
const first = computed(
  () =>
    new Set(
      Object.entries(victors.value)
        .filter(([, rows]) =>
          rows.some((r) =>
            r.victors.some((v) => v.playerId === player.value?.id),
          ),
        )
        .map(([id]) => Number(id)),
    ),
);
const term = computed(() => search.value.trim().toLowerCase());
const levels = computed(() =>
  (data.value?.levels ?? [])
    .filter(
      (l) =>
        l.status === tier.value &&
        (!term.value ||
          (/^#\d+$/.test(term.value)
            ? l.localRank === Number(term.value.slice(1))
            : l.name.toLowerCase().includes(term.value))) &&
        (!player.value ||
          completion.value === "all" ||
          (completion.value === "first"
            ? first.value.has(l.id)
            : completion.value === "progress"
              ? !!personalResults.value[l.id] &&
                l.globalRank !== null &&
                l.globalRank <= 150 &&
                personalResults.value[l.id]!.percent < 100
              : completion.value === "achievements"
                ? completed.value.has(l.id) ||
                  (!!personalResults.value[l.id] &&
                    l.globalRank !== null &&
                    l.globalRank <= 150)
                : completed.value.has(l.id) ===
                  (completion.value === "completed"))),
    )
    .sort((a, b) =>
      tier.value === "legacy"
        ? (b.exitedAt ?? "").localeCompare(a.exitedAt ?? "")
        : a.localRank! - b.localRank!,
    ),
);
useHead({ title: "Демонлист · СПб Demonlist" });
</script>
<template>
  <section class="list-page">
    <div class="index-tools">
      <header class="catalog-title">
        <div>
          <h1>Демонлист</h1>
          <p class="page-intro">
            150 сложнейших уровней, пройденных в Петербурге и Ленобласти
          </p>
        </div>
      </header>
      <div class="toolbelt">
        <nav class="list-tabs" aria-label="Разделы демонлиста">
          <NuxtLink
            v-for="tab in tabs"
            :key="tab.key"
            :to="{
              path: '/demonlist',
              query: tab.key === 'main' ? {} : { list: tab.key },
            }"
            :class="{ selected: tier === tab.key }"
            :aria-current="tier === tab.key ? 'page' : undefined"
          >
            <strong>{{ tab.label }}</strong>
            <span v-if="tab.range">{{ tab.range }}</span>
            <span v-else class="archive-icon"
              ><AppIcon name="archive" :size="16"
            /></span>
          </NuxtLink>
        </nav>
        <div class="utilities">
          <label class="search-field">
            <AppIcon name="search" :size="19" />
            <input
              v-model="search"
              type="search"
              aria-label="Поиск уровня"
              placeholder="Название или #место"
            />
          </label>
          <LevelViewSwitch v-model="view" />
        </div>
      </div>
      <div v-if="player || search" class="personal">
        <label v-if="player"
          >Мои прохождения
          <ChoiceMenu
            v-model="completion"
            label="Мои прохождения"
            :options="[
              { value: 'all', label: 'Все уровни' },
              { value: 'completed', label: 'Пройденные', icon: 'check' },
              { value: 'remaining', label: 'Непройденные' },
              ...(hasProgressLevels
                ? [
                    { value: 'progress', label: 'Прогрессы', icon: 'forecast' },
                    { value: 'achievements', label: 'Пройденные и прогрессы' },
                  ]
                : []),
              ...(playerRegion
                ? [{ value: 'first', label: firstLabel, icon: 'trophy' }]
                : []),
            ]"
          />
        </label>
        <div v-if="player" class="legend">
          <span>Пройден</span><span>{{ firstLabel }}</span>
          <span v-if="hasProgressLevels">Прогресс</span>
        </div>
        <span class="muted" aria-live="polite"
          >Найдено {{ levels.length }}</span
        >
        <button
          v-if="search || completion !== 'all'"
          class="bare text-link"
          @click="
            search = '';
            completion = 'all';
          "
        >
          Сбросить
        </button>
      </div>
      <p v-if="tier === 'legacy'" class="note">
        Уровни, которые выбыли из топ-150 после запуска листа. Новые рекорды
        здесь больше не принимаются.
      </p>
      <EntityEditButton
        class="add-level"
        resource="levels"
        label="Добавить уровень"
      />
    </div>
    <div class="results">
      <div v-if="error" class="error" role="alert">
        Не удалось загрузить лист. <button @click="refresh()">Повторить</button>
      </div>
      <LevelTable
        v-else
        class="catalog-levels"
        :key="tier"
        :levels="levels"
        :view="view"
        :legacy="tier === 'legacy'"
        :victors="victors"
        :completed="completed"
        :first="first"
        :results="personalResults"
      />
      <NuxtLink
        v-if="tier !== 'legacy'"
        class="next-list ts-button"
        :to="`/demonlist?list=${tier === 'main' ? 'extended' : 'legacy'}`"
      >
        Перейти в {{ tier === "main" ? "Extended list" : "Legacy list" }}
        <AppIcon name="arrow" />
      </NuxtLink>
    </div>
  </section>
</template>
<style scoped lang="scss">
.list-page {
  position: relative;
}
.catalog-title {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 126px;
  margin-bottom: clamp(28px, 3vw, 43px);
}
h1 {
  font-size: clamp(52px, 5.75vw, 86px);
}
.page-intro {
  max-width: 37ch;
  margin-top: 12px;
  line-height: 1.42;
}
.toolbelt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  position: relative;
}
.list-tabs,
.utilities,
.list-tabs a,
.personal,
.personal label,
.legend,
.legend span {
  display: flex;
  align-items: center;
}
.list-tabs {
  gap: 4px;
}
.list-tabs a {
  gap: 9px;
  justify-content: center;
  min-height: 46px;
  padding: 10px 16px;
  border-radius: var(--control);
  font-size: 15px;
  line-height: 1.2;
  white-space: nowrap;
  transition:
    background 0.25s,
    box-shadow 0.3s;
  strong {
    font-weight: 585;
  }
  span {
    font: 495 13px var(--numeric);
    color: var(--muted);
  }
  &.selected {
    background: var(--ink);
    box-shadow: var(--lift);
    color: var(--on-ink);
    span {
      color: inherit;
      opacity: 0.76;
    }
  }
  &:hover:not(.selected) {
    background: var(--surface-raised);
  }
}
.utilities {
  gap: 14px;
  min-width: 0;
}
.search-field {
  width: clamp(220px, 19.5vw, 350px);
}
.personal {
  flex-wrap: wrap;
  gap: 15px 25px;
  margin-top: 19px;
  label {
    gap: 14px;
    white-space: nowrap;
  }
  .choice {
    width: 218px;
    max-width: 100%;
  }
  .muted {
    margin-left: auto;
    font-size: 14px;
  }
}
.legend {
  flex-wrap: wrap;
  gap: 12px 20px;
  font-size: 13px;
  color: var(--muted);
}
.legend span {
  gap: 7px;
  &::before {
    content: "";
    width: 9px;
    height: 9px;
    border-radius: 4px;
    background: var(--success);
  }
  &:nth-child(2)::before {
    background: #e5a528;
  }
  &:nth-child(3)::before {
    background: var(--water);
  }
}
.note {
  color: var(--muted);
  max-width: 70ch;
  margin: 16px 0 0;
  font-size: 15px;
}
.add-level {
  margin-top: 16px;
}
.index-tools {
  margin-bottom: 26px;
  min-width: 0;
}
.results {
  min-width: 0;
}
.next-list {
  display: flex;
  width: fit-content;
  margin: 36px auto 0;
  min-height: 50px;
  padding-inline: 24px;
}
:root[data-design="sails"] h1 {
  font-family: var(--display);
  line-height: 1.14;
  letter-spacing: var(--display-tracking);
  transform: rotate(-2.2deg);
}
@media (min-width: 1051px) {
  .list-page {
    display: grid;
    grid-template-columns: clamp(270px, 23vw, 320px) minmax(0, 1fr);
    align-items: start;
    gap: clamp(30px, 4vw, 70px);
    .index-tools {
      position: sticky;
      top: 24px;
      margin: 0;
    }
    .catalog-title {
      margin: 0 0 20px;
      align-items: start;
      min-height: auto;
      flex-direction: column;
      gap: 5px;
    }
    h1 {
      font-size: clamp(32px, 2.77vw, 42px);
    }
    .page-intro {
      font-size: 15px;
      margin-top: 14px;
    }
    .toolbelt,
    .list-tabs,
    .utilities {
      flex-direction: column;
      width: 100%;
      align-items: stretch;
    }
    .toolbelt {
      gap: 22px;
    }
    .list-tabs {
      isolation: isolate;
      position: relative;
      gap: 5px;
      a {
        justify-content: space-between;
        padding-inline: 18px;
        font-size: 16px;
      }
      a:not(.selected):hover {
        background: var(--surface);
        box-shadow: var(--lift);
      }
    }
    .search-field {
      width: 100%;
    }
    .format {
      align-self: start;
    }
    .personal {
      gap: 12px;
      label {
        display: grid;
        gap: 4px;
      }
      .choice {
        max-width: 100%;
        width: 100%;
      }
      .muted {
        margin-left: 0;
      }
    }
  }
}
@media (min-width: 741px) and (max-width: 1050px) {
  :root[data-design="sails"] h1 {
    font-size: clamp(36px, 4.35vw, 70px);
  }
}
@media (max-width: 970px) {
  .toolbelt {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
  }
  .utilities {
    justify-content: space-between;
  }
  .search-field {
    width: min(68%, 420px);
  }
  .list-tabs {
    gap: 3px;
  }
  .list-tabs a {
    padding-inline: 13px;
  }
}
@media (max-width: 740px) {
  .index-tools {
    margin-bottom: 18px;
  }
  .catalog-title {
    margin-bottom: 22px;
    min-height: auto;
  }
  h1 {
    font-size: clamp(36px, 9vw, 54px);
  }
  .page-intro {
    font-size: 15px;
    margin-top: 13px;
    max-width: 84%;
  }
  :root[data-design="sails"] h1 {
    font-size: clamp(27px, 6.6vw, 42px);
  }
  .list-tabs {
    display: grid;
    grid-template-columns: 1fr 1.21fr 1fr;
  }
  .list-tabs a {
    flex-direction: column;
    gap: 3px;
    padding: 8px 4px;
    line-height: 1.26;
    font-size: 14px;
    span {
      font-size: 12px;
    }
    .archive-icon {
      line-height: 1;
    }
  }
  .utilities {
    gap: 10px;
  }
  .search-field {
    width: auto;
    flex: 1;
    padding-inline: 11px;
    gap: 7px;
  }
  .personal {
    gap: 12px;
  }
  .personal label {
    flex-direction: column;
    align-items: start;
    gap: 6px;
    max-width: 100%;
  }
  .personal .choice {
    width: 100%;
    max-width: 100%;
  }
  .personal .muted {
    margin-left: 0;
  }
  .legend {
    gap: 8px 15px;
  }
  .note {
    font-size: 14px;
  }
}
@media (max-width: 470px) {
  .page-intro {
    font-size: 14px;
    max-width: 97%;
  }
  .list-tabs a {
    font-size: 13px;
  }
  .search-field input {
    font-size: 15px;
  }
}
@media (max-width: 355px) {
  :root[data-design="sails"] h1 {
    font-size: 24px;
  }
  .search-field svg {
    display: none;
  }
  .list-tabs a {
    font-size: 12px;
  }
}
</style>
