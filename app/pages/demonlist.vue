<script setup lang="ts">
import { effectivePercent } from "#shared/utils/rating";
import { regionalFirstVictors } from "#shared/utils/victors";
const { data, error, refresh } = await useCatalog();
const { data: session } = await useAccount();
const route = useRoute();
const search = ref("");
const completion = ref("all");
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
const levels = computed(() =>
  (data.value?.levels ?? [])
    .filter(
      (l) =>
        l.status === tier.value &&
        l.name.toLowerCase().includes(search.value.toLowerCase().trim()) &&
        (completion.value === "all" ||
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
    <header class="page-heading">
      <div>
        <h1>Демонлист</h1>
        <p class="page-intro">
          150 сложнейших уровней, пройденных в Санкт-Петербурге и Ленинградской
          области.
        </p>
      </div>
      <EntityEditButton resource="levels" label="Добавить уровень" />
    </header>
    <div class="list-controls">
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
          ><strong>{{ tab.label }}</strong
          ><span v-if="tab.range">{{ tab.range }}</span></NuxtLink
        >
      </nav>
      <div class="filters">
        <label class="search">
          <AppIcon name="search" :size="18" /><input
            aria-label="Поиск уровня"
            v-model="search"
            type="search"
            placeholder="Найти уровень" /></label
        ><label v-if="player"
          >Мои прохождения<select v-model="completion">
            <option value="all">Все уровни</option>
            <option value="completed">Пройденные</option>
            <option value="remaining">Непройденные</option>
            <option v-if="hasProgressLevels" value="progress">Прогрессы</option>
            <option v-if="hasProgressLevels" value="achievements">
              Пройденные и прогрессы
            </option>
            <option v-if="playerRegion" value="first">{{ firstLabel }}</option>
          </select></label
        ><span class="muted" aria-live="polite"
          >Найдено {{ levels.length }}</span
        >
      </div>
    </div>
    <p v-if="tier === 'legacy'" class="page-intro">
      Уровни, вылетевшие из местного топа-150 после запуска листа. Новые рекорды
      здесь больше не принимаются.
    </p>
    <p v-if="player" class="legend">
      <span class="legend-completed">Зелёная рамка — пройден</span
      ><span class="legend-first">Жёлтая — {{ firstLabel }}</span
      ><span v-if="hasProgressLevels" class="legend-progress"
        >Синяя — прогресс</span
      >
    </p>
    <div v-if="error" class="error" role="alert">
      Не удалось загрузить лист. <button @click="refresh()">Повторить</button>
    </div>
    <LevelTable
      v-else
      :levels="levels"
      :legacy="tier === 'legacy'"
      :victors="victors"
      :completed="completed"
      :first="first"
      :results="personalResults"
    />
    <NuxtLink
      v-if="tier !== 'legacy'"
      class="next-list button"
      :to="`/demonlist?list=${tier === 'main' ? 'extended' : 'legacy'}`"
      >Перейти в {{ tier === "main" ? "Extended list" : "Legacy list"
      }}<AppIcon name="arrow"
    /></NuxtLink>
  </section>
</template>
<style scoped lang="scss">
.next-list {
  margin-top: 28px;
}
.list-tabs {
  display: flex;
  gap: 32px;
  border-bottom: 1px solid var(--line);
  a {
    display: grid;
    gap: 3px;
    padding: 12px 0 16px;
    border-bottom: 3px solid transparent;
    span {
      font-size: 12px;
      color: var(--muted);
    }
    &.selected {
      border-color: var(--accent);
      color: var(--accent);
    }
  }
}
.search {
  flex: 1;
  max-width: 540px;
  min-width: 180px;
}
.legend {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--muted);
  span::before {
    content: "";
    display: inline-block;
    width: 9px;
    height: 9px;
    border: 2px solid var(--success);
    border-radius: 3px;
    margin-right: 7px;
  }
  .legend-first::before {
    border-color: var(--warm);
  }
  .legend-progress::before {
    border-color: var(--accent);
  }
}
@media (max-width: 540px) {
  .list-tabs {
    gap: 18px;
    a strong {
      font-size: 14px;
    }
    a span {
      font-size: 10px;
    }
  }
}
</style>
<style scoped lang="scss">
.list-controls {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 20px;
}
.list-tabs {
  flex: auto;
  min-width: 0;
}
.list-tabs a {
  gap: 2px;
  color: var(--muted);
  padding: 10px 0;
}
.list-tabs a strong {
  font-weight: 600;
}
.list-tabs a.selected {
  border-color: var(--warm);
  color: var(--text);
}
.list-page .filters {
  margin: 0;
  gap: 12px;
  flex: 1 1 370px;
  align-items: center;
  font-size: 14px;
}
.filters .search {
  position: relative;
  display: flex;
  align-items: center;
  max-width: none;
  flex: 1 1 170px;
  min-width: 120px;
}
.search svg {
  position: absolute;
  left: 14px;
  pointer-events: none;
}
.search input {
  padding: 11px 12px 11px 42px;
  font-size: 16px;
}
@media (max-width: 780px) {
  .list-tabs {
    flex-basis: 100%;
  }
  .list-tabs a {
    flex: auto;
  }
  .list-page .filters {
    flex: 1 1 100%;
  }
}
@media (max-width: 480px) {
  .list-tabs {
    gap: 12px;
    font-size: 14px;
  }
  .list-page .filters {
    font-size: 13px;
  }
  .list-page .page-intro {
    font-size: 14px;
  }
}
</style>
