<script setup lang="ts">
import { hasLevelPage, isCurrentLevel, listTier } from "#shared/utils/rating";
import { formatScore } from "#shared/utils/presentation";
import { recordVideoUrl } from "#shared/utils/record-video";
import { compareCompletionDates, levelVictors } from "#shared/utils/victors";
const id = Number(useRoute().params.id);
const { data } = await useCatalog();
const district = computed(() => data.value?.districts.find((d) => d.id === id));
if (
  !district.value ||
  district.value.completionCount + district.value.legacyCompletionCount === 0
)
  throw createError({ statusCode: 404, statusMessage: "Район не найден" });
const players = computed(
  () => data.value?.players.filter((p) => p.districtId === id) ?? [],
);
const extras = computed(
  () =>
    data.value?.extras
      .filter((e) => e.districtId === id && !e.deletedAt)
      .toSorted((a, b) => compareCompletionDates(a.achievedAt, b.achievedAt)) ??
    [],
);
const districtLevels = computed(() => {
  if (!data.value) return [];
  const ids = new Set([
    ...completions.value.map((record) => record.levelId),
    ...extras.value.map((extra) => extra.levelId),
  ]);
  return data.value.levels
    .filter(
      (level) =>
        ids.has(level.id) && !level.listExcluded && !level.equivalentToId,
    )
    .toSorted(
      (a, b) =>
        Number(!hasLevelPage(a)) - Number(!hasLevelPage(b)) ||
        Number(listTier(a) === "legacy") - Number(listTier(b) === "legacy") ||
        (a.localRank ?? a.globalRank ?? Infinity) -
          (b.localRank ?? b.globalRank ?? Infinity) ||
        a.name.localeCompare(b.name),
    );
});
const victorsByLevel = computed(() =>
  Object.fromEntries(
    districtLevels.value.map((level) => [
      level.id,
      levelVictors(data.value!, level.id, id),
    ]),
  ),
);
const completions = computed(
  () =>
    data.value?.records.filter(
      (r) =>
        players.value.some((p) => p.id === r.playerId) &&
        r.active &&
        !r.deletedAt &&
        Math.max(r.manualPercent ?? 0, r.importedPercent ?? 0) === 100,
    ) ?? [],
);
const videosByLevel = computed(() => {
  const videos: Record<number, Record<number, string>> = {};
  for (const record of completions.value.toSorted((a, b) =>
    compareCompletionDates(a.achievedAt, b.achievedAt),
  )) {
    const url = recordVideoUrl(record);
    if (url) (videos[record.levelId] ??= {})[record.playerId] ||= url;
  }
  return videos;
});
const hardest = computed(() => districtLevels.value.find(hasLevelPage));
useHead({ title: () => `${district.value?.name} · СПб Demonlist` });
</script>
<template>
  <section class="profile districts-profile" v-if="district && data">
    <header class="detail-toolbar">
      <NuxtLink to="/districts" class="back-link step-back"
        ><AppIcon name="back" :size="17" /> Рейтинг районов</NuxtLink
      >
      <EntityEditButton
        resource="districts"
        :entity-id="district.id"
        label="Редактировать район"
      />
    </header>
    <div class="profile-lead">
      <div class="profile-person">
        <div class="identity">
          <div class="identity-text">
            <h1>{{ district.name }}</h1>
            <p>
              {{
                district.region === "spb"
                  ? "Санкт-Петербург"
                  : "Ленинградская область"
              }}
            </p>
            <div class="jump">
              <a href="#people">Игроки района</a><a href="#history">История</a
              ><a href="#forecast">Будущий рейтинг</a>
            </div>
          </div>
        </div>
      </div>
      <dl class="profile-stats">
        <div>
          <dt>Место в рейтинге</dt>
          <dd class="accent">
            {{ district.rank === null ? "—" : "#" + district.rank }}
          </dd>
        </div>
        <div>
          <dt>Рейтинговый балл</dt>
          <dd v-if="district.completionCount">
            {{ formatScore(district.score) }}
          </dd>
          <dd v-else class="empty-rating">Нет прохождений в топ-150</dd>
        </div>
        <div>
          <dt>Игроков района</dt>
          <dd>{{ players.length }}</dd>
        </div>
        <div>
          <dt>Пройденных уровней</dt>
          <dd>
            {{ district.completionCount + district.legacyCompletionCount }}
          </dd>
          <DistrictCompletionCounts :district="district" />
        </div>
      </dl>
      <div class="highlighted-result">
        <div v-if="hardest" aria-hidden="true" class="result-cover">
          <LevelArtwork :level="hardest" eager />
        </div>
        <div class="hardest-panel">
          <span>Хардест района</span
          ><NuxtLink v-if="hardest" :to="`/levels/${hardest.id}`">{{
            hardest.name
          }}</NuxtLink
          ><span v-if="hardest?.localRank">#{{ hardest.localRank }} в СПб</span>
        </div>
      </div>
    </div>

    <div class="section-heading" v-if="district.completionCount">
      <h2>Шесть сложнейших прохождений</h2>
      <span>Каждый уровень — один раз</span>
    </div>
    <RatingBreakdown
      v-if="district.completionCount"
      :rating="district"
      :levels="data.levels"
      :victors-by-level="victorsByLevel"
      :show-formula="false"
    />
    <div class="district-overview" id="people">
      <div>
        <div class="section-heading">
          <h2>
            Игроки района <span class="count">{{ players.length }}</span>
          </h2>
          <EntityEditButton
            resource="players"
            label="Добавить игрока"
            :defaults="{ districtId: district.id }"
          />
        </div>
        <div class="members">
          <ul v-if="players.length">
            <li v-for="p in players" :key="p.id">
              <div
                class="member-row"
                :class="{ 'inactive-player': p.inactive }"
              >
                <NuxtLink :to="'/players/' + p.id"
                  ><span class="member-identity"
                    ><UserAvatar :name="p.name" :url="p.avatar" /><strong>{{
                      p.name
                    }}</strong></span
                  ><span class="member-rating"
                    ><span>{{ p.rank === null ? "—" : `#${p.rank}` }}</span
                    >{{ formatScore(p.score)
                    }}<AppIcon name="chevron" /></span></NuxtLink
                ><EntityEditButton
                  resource="players"
                  :entity-id="p.id"
                  :label="`Редактировать игрока ${p.name}`"
                  compact
                />
              </div>
            </li>
          </ul>
          <div v-else class="empty-note">
            <AppIcon name="users" />
            <p>
              Игроки пока не назначены этому району. Отдельно добавленные
              прохождения продолжают учитываться в рейтинге.
            </p>
          </div>
        </div>
      </div>
      <div>
        <div class="section-heading">
          <h2>Район на карте</h2>
          <NuxtLink class="text-link" to="/districts?view=map"
            >Весь регион<AppIcon name="diagonal" :size="16"
          /></NuxtLink>
        </div>
        <DistrictMap
          :districts="data.districts"
          :focus-district-id="district.id"
          static-view
        />
      </div>
    </div>
    <div class="section-heading">
      <h2>
        Уровни и викторы <span class="count">{{ districtLevels.length }}</span>
      </h2>
    </div>
    <p class="section-description">
      Викторы каждого уровня перечислены по дате прохождения. Результаты без
      даты стоят в конце.
    </p>
    <div class="district-levels panel">
      <div
        v-for="level in districtLevels"
        :key="level.id"
        class="district-level"
      >
        <div class="district-level-name">
          <LevelArtwork v-if="hasLevelPage(level)" :level="level" />
          <span v-if="isCurrentLevel(level)" class="level-position"
            >#{{ level.localRank }}</span
          >
          <div>
            <div class="entity-name">
              <NuxtLink
                v-if="hasLevelPage(level)"
                :to="`/levels/${level.id}`"
                >{{ level.name }}</NuxtLink
              ><span v-else class="unlisted-name">{{ level.name }}</span
              ><EntityEditButton
                resource="levels"
                :entity-id="level.id"
                :label="`Редактировать уровень ${level.name}`"
                compact
              />
            </div>
            <span v-if="hasLevelPage(level)" class="level-status">{{
              level.status === "main"
                ? "Main list"
                : level.status === "extended"
                  ? "Extended list"
                  : level.status === "legacy"
                    ? "Legacy list"
                    : "Вне основного листа"
            }}</span>
          </div>
        </div>
        <VictorList
          v-if="hasLevelPage(level)"
          :victors="victorsByLevel[level.id] ?? []"
          :video-urls="videosByLevel[level.id]"
        />
      </div>
      <div v-if="!districtLevels.length" class="empty-note">
        <AppIcon name="list" />
        <p>Прохождения этого района ещё не добавлены.</p>
      </div>
    </div>
    <PositionHistory id-attr="history" :id="id" type="districts" />
    <ForecastCalculator
      id="forecast"
      entity-type="districts"
      :entity-id="id"
      :show-formula="false"
    />
  </section>
</template>
