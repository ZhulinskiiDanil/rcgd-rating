<script setup lang="ts">
import {
  completedLevels,
  effectivePercent,
  hasLevelPage,
  hypotheticalPosition,
  listTier,
  withinListBoundary,
  listBoundary,
} from "#shared/utils/rating";
import { formatScore, formatPosition } from "#shared/utils/presentation";
import { regionalFirstVictors, isProfileFirst } from "#shared/utils/victors";
import { recordVideoUrl } from "#shared/utils/record-video";
import { playerNeighbors } from "#shared/utils/player-navigation";
const route = useRoute(),
  id = Number(route.params.id);
const { data } = await useCatalog();
const view = useLevelView("profile");
const boundary = computed(() => listBoundary(data.value?.levels ?? []));
const { data: session } = await useAccount();
const player = computed(() => data.value?.players.find((p) => p.id === id));
const neighbors = computed(() =>
  playerNeighbors(data.value?.players ?? [], id),
);
if (!player.value)
  throw createError({ statusCode: 404, statusMessage: "Игрок не найден" });
const outcome = ref(
    route.query.filter === "completed" || route.query.filter === "progress"
      ? route.query.filter
      : "all",
  ),
  tier = ref("all");
watch(
  () => route.query.filter,
  (filter) => {
    outcome.value =
      filter === "completed" || filter === "progress" ? filter : "all";
  },
);
const levelMap = computed(
  () => new Map(data.value?.levels.map((level) => [level.id, level]) ?? []),
);
const orderedLevels = computed(() =>
  data.value
    ? completedLevels({
        ...data.value,
        records: data.value.records.map((record) => ({ ...record, note: "" })),
      })
    : [],
);
const eligibleProgressIds = computed(() => {
  if (!data.value) return new Set<number>();
  const catalog = {
    ...data.value,
    records: data.value.records.map((record) => ({ ...record, note: "" })),
  };
  return new Set(
    catalog.records
      .filter((record) => {
        const level = levelMap.value.get(record.levelId);
        const progress = effectivePercent(record);
        if (
          record.playerId !== id ||
          !level ||
          !withinListBoundary(level, data.value!.levels, boundary.value) ||
          level.globalRank === null ||
          level.globalRank > 150 ||
          progress <= 0 ||
          progress >= 100
        )
          return false;
        const position = hypotheticalPosition(level, orderedLevels.value);
        return position !== null && position <= 150;
      })
      .map((record) => record.id),
  );
});
const allRecords = computed(
  () =>
    data.value?.records
      .filter((r) => {
        const level = levelMap.value.get(r.levelId);
        return (
          r.playerId === id &&
          r.active &&
          !r.deletedAt &&
          level &&
          (!level.equivalentToId ||
            effectivePercent({ ...r, note: "" }) === 100) &&
          (hasLevelPage(level) || eligibleProgressIds.value.has(r.id))
        );
      })
      .sort((a, b) => {
        const first = levelMap.value.get(a.levelId)!;
        const second = levelMap.value.get(b.levelId)!;
        return (
          Number(listTier(first) === "legacy") -
            Number(listTier(second) === "legacy") ||
          (first.localRank ??
            hypotheticalPosition(first, orderedLevels.value) ??
            Infinity) -
            (second.localRank ??
              hypotheticalPosition(second, orderedLevels.value) ??
              Infinity) ||
          first.name.localeCompare(second.name)
        );
      }) ?? [],
);
const percent = (record: (typeof allRecords.value)[number]) =>
  effectivePercent({ ...record, note: "" });
const completed = computed(() =>
  allRecords.value.filter((record) => percent(record) === 100),
);
const mainCount = computed(
  () =>
    completed.value.filter(
      (record) => listTier(levelMap.value.get(record.levelId)!) === "main",
    ).length,
);
const extendedCount = computed(
  () =>
    completed.value.filter(
      (record) => listTier(levelMap.value.get(record.levelId)!) === "extended",
    ).length,
);
const legacyCount = computed(
  () =>
    completed.value.filter(
      (record) => listTier(levelMap.value.get(record.levelId)!) === "legacy",
    ).length,
);
const progresses = computed(
  () => allRecords.value.filter((record) => percent(record) < 100).length,
);
const hardestResult = computed(() =>
  player.value?.top.find((result) => result.levelId !== null),
);
const hardest = computed(() =>
  hardestResult.value?.levelId
    ? levelMap.value.get(hardestResult.value.levelId)
    : completed.value[0]
      ? levelMap.value.get(completed.value[0].levelId)
      : null,
);
const hardestPosition = computed(() =>
  hardest.value?.status === "legacy"
    ? null
    : hardest.value
      ? (hardest.value.localRank ??
        hypotheticalPosition(hardest.value, orderedLevels.value))
      : null,
);
const records = computed(() =>
  allRecords.value.filter((record) => {
    const level = levelMap.value.get(record.levelId)!;
    return (
      (tier.value === "all" ||
        (!level.equivalentToId &&
          (listTier(level) ??
            ((hypotheticalPosition(level, orderedLevels.value) ?? Infinity) <=
            75
              ? "main"
              : "extended")) === tier.value)) &&
      (outcome.value === "all" ||
        (outcome.value === "first"
          ? firstRecordIds.value.includes(record.id)
          : outcome.value === "completed"
            ? percent(record) === 100
            : percent(record) < 100))
    );
  }),
);
const firstRecordIds = computed(() =>
  data.value
    ? completed.value
        .filter((record) =>
          isProfileFirst(regionalFirstVictors(data.value!, record.levelId), id),
        )
        .map((record) => record.id)
    : [],
);
const playerDistrict = computed(() =>
  data.value?.districts.find(
    (district) => district.id === player.value?.districtId,
  ),
);
const districtHasPage = computed(
  () =>
    playerDistrict.value &&
    playerDistrict.value.completionCount +
      playerDistrict.value.legacyCompletionCount >
      0,
);
const firstRegionLabel = computed(() =>
  playerDistrict.value?.region === "spb"
    ? "Первый в Санкт-Петербурге"
    : playerDistrict.value?.region === "lo"
      ? "Первый в Ленинградской области"
      : "Первый в регионе",
);
const profileLevels = computed(() =>
  records.value.map((record) => levelMap.value.get(record.levelId)!),
);
const personalResults = computed(() =>
  Object.fromEntries(
    records.value.map((record) => {
      const level = levelMap.value.get(record.levelId)!;
      return [
        record.levelId,
        {
          percent: percent(record),
          position:
            level.status === "legacy"
              ? null
              : (level.localRank ??
                hypotheticalPosition(level, orderedLevels.value)),
          recordId: record.id,
          video: recordVideoUrl(record),
          achievedAt: record.achievedAt,
          isFirstRk:
            !!record.isFirstRk &&
            !record.isVerifier &&
            level.verificationPlayerId !== id,
          isVerifier: !!record.isVerifier || level.verificationPlayerId === id,
          equivalent: level.equivalentToId
            ? (levelMap.value.get(level.equivalentToId)?.name ??
              "удалённому уровню")
            : undefined,
        },
      ];
    }),
  ),
);
const completedLevelIds = computed(
  () => new Set(completed.value.map((record) => record.levelId)),
);
const firstLevelIds = computed(
  () =>
    new Set(
      allRecords.value
        .filter((record) => firstRecordIds.value.includes(record.id))
        .map((record) => record.levelId),
    ),
);
useHead({ title: () => `${player.value?.name} · СПб Demonlist` });
</script>
<template>
  <section class="profile players-profile" v-if="player && data">
    <header class="detail-toolbar">
      <NuxtLink to="/players" class="back-link step-back"
        ><AppIcon name="back" :size="17" /> Рейтинг игроков</NuxtLink
      >
      <EntityEditButton
        resource="players"
        :entity-id="player.id"
        label="Редактировать игрока"
      />
      <NuxtLink
        v-if="session?.user?.playerId === player.id"
        to="/account/settings"
        class="button secondary"
        >Настройки профиля</NuxtLink
      >
      <nav
        v-if="neighbors.previous || neighbors.next"
        class="player-pagination"
        aria-label="Соседние игроки в рейтинге"
      >
        <NuxtLink
          v-if="neighbors.previous"
          :to="`/players/${neighbors.previous.id}`"
          class="previous"
        >
          <span class="direction"
            ><AppIcon name="back" />{{
              neighbors.previous.rank === player.rank
                ? "То же место"
                : "Выше в рейтинге"
            }}</span
          >
          <strong
            >#{{ neighbors.previous.rank }} ·
            {{ neighbors.previous.name }}</strong
          >
        </NuxtLink>
        <NuxtLink
          v-if="neighbors.next"
          :to="`/players/${neighbors.next.id}`"
          class="next"
        >
          <span class="direction"
            >{{
              neighbors.next.rank === player.rank
                ? "То же место"
                : "Ниже в рейтинге"
            }}<AppIcon name="arrow"
          /></span>
          <strong
            >#{{ neighbors.next.rank }} · {{ neighbors.next.name }}</strong
          >
        </NuxtLink>
      </nav>
    </header>
    <div class="profile-lead">
      <div class="profile-person">
        <div class="identity">
          <UserAvatar :name="player.name" :url="player.avatar" size="large" />
          <div class="identity-text">
            <h1 :class="{ inactive: player.inactive }">{{ player.name }}</h1>
            <p v-if="player.role" class="role-label" :class="player.role">
              {{
                player.role === "head-admin"
                  ? "Главный администратор"
                  : player.role === "senior-admin"
                    ? "Старший администратор"
                    : "Администратор"
              }}
            </p>
            <div class="district">
              <AppIcon name="map" /><NuxtLink
                v-if="player.districtId && districtHasPage"
                :to="'/districts/' + player.districtId"
                >{{ player.districtName }}</NuxtLink
              ><span v-else>{{
                player.districtName || "Район не назначен"
              }}</span>
            </div>
          </div>
        </div>
        <div class="jump">
          <a
            v-if="player.gdlId"
            class="global-profile"
            :href="'https://demonlist.org/profile/' + player.gdlId"
            target="_blank"
            rel="noopener"
            ><AppIcon name="globe" /> Global Demonlist <AppIcon name="external"
          /></a>
          <a href="#history">История</a><a href="#forecast">Будущий рейтинг</a>
        </div>
        <p v-if="player.bio" class="bio">{{ player.bio }}</p>
      </div>
      <dl class="profile-stats">
        <div>
          <dt>Место в рейтинге</dt>
          <dd class="accent">
            {{ player.rank === null ? "Без места" : "#" + player.rank }}
          </dd>
        </div>
        <div>
          <dt>Рейтинговый балл</dt>
          <dd>{{ formatScore(player.score) }}</dd>
        </div>
        <div>
          <dt>Прохождения в топ-150</dt>
          <dd>{{ mainCount + extendedCount }}</dd>
          <small>Main {{ mainCount }} · Extended {{ extendedCount }}</small>
        </div>
        <div v-if="legacyCount">
          <dt>Legacy list</dt>
          <dd>{{ legacyCount }}</dd>
        </div>
      </dl>
      <div class="highlighted-result">
        <div v-if="hardest" aria-hidden="true" class="result-cover">
          <LevelArtwork :level="hardest" eager />
        </div>
        <div class="hardest-panel">
          <span>Хардест</span
          ><NuxtLink
            v-if="hardest && hasLevelPage(hardest)"
            :to="`/levels/${hardest.id}`"
            >{{ hardest.name }}</NuxtLink
          ><strong v-else-if="hardest">{{ hardest.name }}</strong
          ><strong v-else>Нет результатов</strong
          ><span v-if="hardestResult?.kind === 'progress'"
            >{{ formatPosition(hardestResult.percent) }}%</span
          ><span v-if="hardestPosition"
            >#{{ hardestPosition }} в СПб<template
              v-if="hardest?.equivalentToId"
            >
              (приравнен к
              {{
                levelMap.get(hardest.equivalentToId)?.name ??
                "удалённому уровню"
              }})</template
            ></span
          >
          <span v-else-if="hardest?.equivalentToId"
            >Приравнен к
            {{
              levelMap.get(hardest.equivalentToId)?.name ?? "удалённому уровню"
            }}</span
          >
        </div>
      </div>
    </div>

    <div class="section-heading">
      <h2>Шесть лучших результатов</h2>
      <NuxtLink class="text-link" to="#achievements"
        >Все достижения<AppIcon name="lower" :size="15"
      /></NuxtLink>
    </div>
    <RatingBreakdown
      :rating="player"
      :levels="data.levels"
      :show-formula="false"
    />
    <div class="section-heading" id="achievements">
      <h2>
        Достижения <span class="count">{{ records.length }}</span>
      </h2>
      <EntityEditButton
        resource="records"
        label="Добавить рекорд"
        :defaults="{ playerId: player.id }"
      />
    </div>
    <div class="achievement-filters">
      <label
        >Результат<ChoiceMenu
          label="Результат"
          v-model="outcome"
          :options="[
            { value: 'all', label: 'Все результаты' },
            { value: 'completed', label: 'Пройденные уровни', icon: 'check' },
            { value: 'progress', label: 'Прогрессы', icon: 'forecast' },
            ...(playerDistrict
              ? [{ value: 'first', label: firstRegionLabel, icon: 'trophy' }]
              : []),
          ]"
      /></label>
      <label
        >Раздел<ChoiceMenu
          label="Раздел"
          v-model="tier"
          :options="[
            { value: 'all', label: 'Все разделы' },
            { value: 'main', label: 'Main list' },
            { value: 'extended', label: 'Extended list' },
            { value: 'legacy', label: 'Legacy list' },
          ]"
      /></label>
      <p>
        <span class="complete-key">Пройден</span
        ><span class="first-key">{{ firstRegionLabel }}</span
        ><span v-if="progresses" class="progress-key"
          >Прогрессы: {{ progresses }}</span
        >
      </p>
      <LevelViewSwitch v-model="view" />
    </div>
    <div class="records-panel">
      <LevelTable
        :view="view"
        :levels="profileLevels"
        :results="personalResults"
        :completed="completedLevelIds"
        :first="firstLevelIds"
        :first-region-label="firstRegionLabel"
      />
    </div>
    <PositionHistory id-attr="history" :id="id" type="players" />
    <ForecastCalculator
      id="forecast"
      entity-type="players"
      :entity-id="id"
      :show-formula="false"
    />
  </section>
</template>
