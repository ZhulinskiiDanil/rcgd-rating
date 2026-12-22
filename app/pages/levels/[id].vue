<script setup lang="ts">
import { recordVideoUrl } from "#shared/utils/record-video";
import {
  completedLevels,
  hasLevelPage,
  isCurrentLevel,
  effectivePercent,
  hypotheticalPosition,
} from "#shared/utils/rating";
import {
  compareCompletionDates,
  formatCompletionDate,
  firstLevelVictors,
  regionalFirstVictors,
} from "#shared/utils/victors";
const { playful } = useDesign();
const id = Number(useRoute().params.id);
const { data } = await useCatalog();
const level = computed(() => data.value?.levels.find((l) => l.id === id));
if (!level.value || !hasLevelPage(level.value))
  throw createError({ statusCode: 404, statusMessage: "Уровень не найден" });
const records = computed(() =>
  (
    data.value?.records.filter((r) => r.levelId === id && r.active) ?? []
  ).toSorted(
    (a, b) =>
      effectivePercent({ ...b, note: "" }) -
        effectivePercent({ ...a, note: "" }) ||
      compareCompletionDates(a.achievedAt, b.achievedAt),
  ),
);
const completionVideo = computed(() => {
  const record = records.value.find(
    (r) => effectivePercent({ ...r, note: "" }) === 100 && recordVideoUrl(r),
  );
  return record ? recordVideoUrl(record) : "";
});
const completions = computed(
  () =>
    records.value.filter((r) => effectivePercent({ ...r, note: "" }) === 100)
      .length,
);
const firstVictors = computed(() =>
  data.value ? regionalFirstVictors(data.value, id) : [],
);
const overallFirst = computed(() =>
  data.value ? firstLevelVictors(data.value, id) : null,
);
const verifier = computed(() =>
  data.value?.players.find(
    (player) => player.id === level.value?.verificationPlayerId,
  ),
);
// The verification has its own credit and date. The region row is for subsequent victors.
const regionalCredits = computed(() =>
  firstVictors.value.map((row) => {
    if (!verifier.value || level.value?.verificationRegion !== row.region)
      return row;
    const victors = row.victors.filter(
      (v) => v.playerId !== verifier.value?.id || v.isFirstRk,
    );
    return {
      ...row,
      victors,
      hasCompletions: !!(victors.length || row.firstDate || row.hasUndated),
    };
  }),
);
const separateCredit = computed(() => {
  const first = overallFirst.value;
  if (!first?.hasCompletions) return false;
  return (
    first.victors.length !== 1 ||
    first.victors[0]?.playerId !== verifier.value?.id ||
    !level.value?.verificationRegion ||
    first.firstDate !== level.value?.verificationDate
  );
});
const h = computed(() =>
  data.value && level.value
    ? hypotheticalPosition(
        level.value,
        completedLevels({
          ...data.value,
          records: data.value.records.map((r) => ({ ...r, note: "" })),
        }),
      )
    : null,
);
const neighbors = computed(() => {
  const ranked =
    data.value?.levels
      .filter((item) => isCurrentLevel(item) && item.localRank)
      .sort((a, b) => a.localRank! - b.localRank!) ?? [];
  const index = ranked.findIndex((item) => item.id === id);
  return {
    previous: index > 0 ? ranked[index - 1] : null,
    next: index >= 0 ? ranked[index + 1] : null,
  };
});
const equivalent = computed(() =>
  data.value?.levels.find((l) => l.id === level.value?.equivalentToId),
);
const statusLabel = computed(() =>
  level.value?.equivalentToId
    ? "Вне списка"
    : level.value?.status === "main"
      ? "Main list"
      : level.value?.status === "extended"
        ? "Extended list"
        : "Legacy list",
);
const lengthLabel = computed(() =>
  level.value?.length
    ? `${Math.floor(level.value.length / 60)}:${String(Math.round(level.value.length % 60)).padStart(2, "0")}`
    : "Не указана",
);
useHead({ title: () => `${level.value?.name} · СПб Demonlist` });
</script>

<template>
  <section
    v-if="level && data"
    class="level-page"
    :class="{ reversed: playful }"
  >
    <header class="detail-toolbar">
      <nav class="breadcrumbs" aria-label="Навигация по уровню">
        <NuxtLink
          :to="{
            path: '/demonlist',
            query:
              level.equivalentToId || level.status === 'main'
                ? {}
                : { list: level.status },
          }"
          ><AppIcon name="back" :size="17" />{{ statusLabel }}</NuxtLink
        >
      </nav>
      <div class="level-actions">
        <EntityEditButton
          resource="levels"
          :entity-id="level.id"
          label="Редактировать уровень"
        /><EntityDeleteButton
          resource="levels"
          :entity-id="level.id"
          label="Убрать из листа"
        />
      </div>
    </header>
    <div class="level-hero">
      <div class="hero-artwork">
        <LevelVideo :level="level" :fallback-video="completionVideo" />
        <section v-if="separateCredit && overallFirst" class="first-victor">
          <h2>
            {{
              overallFirst.victors.length
                ? overallFirst.victors.length > 1
                  ? "Первые викторы"
                  : "Первый виктор"
                : overallFirst.firstDate
                  ? "Первое известное прохождение"
                  : "Известные викторы"
            }}
          </h2>
          <div v-if="overallFirst.victors.length" class="first-victor-names">
            <NuxtLink
              v-for="victor in overallFirst.victors"
              :key="victor.playerId"
              :to="`/players/${victor.playerId}`"
              >{{ victor.name }}</NuxtLink
            >
          </div>
          <div
            v-else-if="
              !overallFirst.firstDate && overallFirst.knownVictors.length
            "
            class="first-victor-names"
          >
            <NuxtLink
              v-for="victor in overallFirst.knownVictors"
              :key="victor.playerId"
              :to="`/players/${victor.playerId}`"
              >{{ victor.name }}</NuxtLink
            >
          </div>
          <span v-else>Ник виктора не указан</span>
          <time
            v-if="overallFirst.firstDate"
            :datetime="overallFirst.firstDate"
            >{{ formatCompletionDate(overallFirst.firstDate) }}</time
          >
        </section>
      </div>
      <div class="identity">
        <div class="level-positions">
          <span v-if="level.localRank" class="local-rank"
            >#{{ level.localRank }} <span>в СПб</span></span
          >
          <span v-else-if="level.equivalentToId" class="unranked"
            >Вне общего листа</span
          >
          <span v-else class="unranked">Legacy list</span>
          <a
            v-if="level.globalRank"
            class="global-rank"
            :href="'https://demonlist.org/classic/' + level.globalRank"
            :aria-label="
              'Место ' +
              level.globalRank +
              ' в Global Demonlist. Открыть в новой вкладке'
            "
            target="_blank"
            rel="noopener noreferrer"
          >
            <span class="source">Global<br />Demonlist</span>
            <b>#{{ level.globalRank }}</b
            ><AppIcon name="diagonal" :size="15" />
          </a>
        </div>
        <h1>{{ level.name }}</h1>
        <p v-if="level.equivalentToId" class="equivalent-note">
          Приравнен к
          <NuxtLink
            v-if="equivalent && hasLevelPage(equivalent)"
            :to="'/levels/' + equivalent.id"
            >{{ equivalent.name }}</NuxtLink
          ><strong v-else>{{ equivalent?.name ?? "удалённому уровню" }}</strong>
          {{
            equivalent?.localRank
              ? " · #" + equivalent.localRank + " в СПб"
              : " · вне зачёта"
          }}
        </p>
        <p class="creator">
          {{ level.creator ? `от ${level.creator}` : "Автор не указан" }}
        </p>
      </div>
      <div class="hero-results">
        <div v-if="level.verificationRegion" class="regional-verification">
          <AppIcon name="check" />
          <div>
            <strong
              >Верификация
              {{
                level.verificationRegion === "spb"
                  ? "в Санкт-Петербурге"
                  : "в Ленинградской области"
              }}</strong
            >
            <span>
              <NuxtLink v-if="verifier" :to="`/players/${verifier.id}`">{{
                verifier.name
              }}</NuxtLink>
              <time
                v-if="level.verificationDate"
                :datetime="level.verificationDate"
                >{{ formatCompletionDate(level.verificationDate) }}</time
              >
            </span>
          </div>
        </div>

        <RegionalVictors :rows="regionalCredits" />
      </div>
      <div class="hero-facts">
        <div>
          <strong>{{ completions }}</strong
          ><span>Прохождения</span>
        </div>
        <div
          v-if="
            level.globalRank !== null &&
            level.globalRank <= 150 &&
            records.length > completions
          "
        >
          <strong>{{ records.length - completions }}</strong
          ><span>Прогрессы</span>
        </div>
        <div>
          <CopyId
            v-if="level.ingameId"
            :value="String(level.ingameId)"
          /><strong v-else>—</strong><span>ID в игре</span>
        </div>
        <div>
          <strong>{{ lengthLabel }}</strong
          ><span>Длина</span>
        </div>
        <div>
          <strong>{{ level.gameVersion || "Не указана" }}</strong
          ><span>Версия игры</span>
        </div>
      </div>
    </div>
    <nav
      v-if="neighbors.previous || neighbors.next"
      class="level-pagination"
      aria-label="Соседние уровни"
    >
      <NuxtLink
        v-if="neighbors.previous"
        :to="`/levels/${neighbors.previous.id}`"
        class="previous"
        ><AppIcon name="back" /><span
          ><small>Сложнее</small
          ><strong>{{ neighbors.previous.name }}</strong></span
        ><span class="neighbor-rank"
          >#{{ neighbors.previous.localRank }}</span
        ></NuxtLink
      ><NuxtLink
        v-if="neighbors.next"
        :to="`/levels/${neighbors.next.id}`"
        class="next"
        ><span class="neighbor-rank">#{{ neighbors.next.localRank }}</span
        ><span
          ><small>Легче</small><strong>{{ neighbors.next.name }}</strong></span
        ><AppIcon name="arrow"
      /></NuxtLink>
    </nav>
    <div class="level-body">
      <section class="records-section">
        <div class="section-heading">
          <h2>
            Прохождения и прогрессы
            <span class="count">{{ records.length }}</span>
          </h2>
          <EntityEditButton
            resource="records"
            label="Добавить рекорд"
            :defaults="{ levelId: level.id }"
          />
        </div>
        <RecordsTable
          single-level
          :records="records"
          :players="data.players"
          :levels="data.levels"
          :districts="data.districts"
        />
      </section>
      <aside class="threshold-panel panel">
        <template v-if="level.status === 'legacy'"
          ><h2>Legacy</h2>
          <p>Новые рекорды для этого уровня больше не принимаются.</p>
          <p v-if="level.exitedAt" class="muted">
            Вылетел
            {{
              new Date(level.exitedAt).toLocaleDateString("ru-RU", {
                timeZone: "Europe/Moscow",
              })
            }}.
          </p></template
        >
        <template v-else
          ><h2>Зачёт прогресса</h2>
          <dl>
            <div>
              <dt>Лист-процент</dt>
              <dd>
                {{ level.listPercent === null ? "—" : level.listPercent + "%" }}
              </dd>
            </div>
            <div>
              <dt>Конец уровня</dt>
              <dd>
                {{ level.endPercent === null ? "—" : level.endPercent + "%" }}
              </dd>
            </div>
            <div>
              <dt>Место для расчёта</dt>
              <dd>{{ h ?? "—" }}</dd>
            </div>
          </dl>
          <p v-if="level.globalRank === null">
            Прогрессы станут доступны после появления уровня в глобальном листе.
          </p>
          <p v-else-if="level.globalRank > 150">
            Прогрессы не участвуют в рейтинге, пока уровень вне глобального
            топа-150.
          </p>
          <p
            v-else-if="level.listPercent === null || level.endPercent === null"
          >
            Проценты Coreboard пока не сопоставлены.
          </p>
          <p v-else>
            Для расчёта берётся место, которое уровень занял бы среди пройденных
            в городе и области.
          </p>
          <NuxtLink to="/rules" class="rules-link text-link"
            >Как считается рейтинг<AppIcon name="chevron" /></NuxtLink
        ></template>
      </aside>
    </div>
    <PositionHistory type="levels" :id="level.id" />
  </section>
</template>

<style scoped lang="scss">
.detail-toolbar,
.level-actions,
.breadcrumbs a,
.level-positions,
.global-rank,
.first-victor,
.first-victor-names,
.level-pagination,
.level-pagination a,
.regional-verification span {
  display: flex;
  align-items: center;
}
.detail-toolbar {
  justify-content: space-between;
  margin-bottom: clamp(18px, 2.4vw, 36px);
  gap: 14px;
  flex-wrap: wrap;
}
.level-actions {
  gap: 8px;
  flex-wrap: wrap;
}
.breadcrumbs a {
  gap: 10px;
  font-weight: 555;
  color: var(--muted);
  font-size: 15px;
  &:hover {
    color: var(--text);
  }
}
.level-hero {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  grid-template-areas: "poster title" "poster results" "stats stats";
  gap: 20px clamp(36px, 4vw, 70px);
  align-items: start;
}
.hero-artwork {
  grid-area: poster;
  min-width: 0;
  border-radius: var(--radius);
  padding: 10px;
  box-shadow: var(--shadow), var(--glint);
  background: var(--surface);
}
.first-victor {
  padding: 19px 14px 10px;
  flex-wrap: wrap;
  gap: 8px 16px;
  h2 {
    font: 500 14px/1.3 var(--ui);
    color: var(--muted);
    letter-spacing: -0.02em;
  }
  a {
    font-weight: 655;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  a:hover {
    color: var(--accent);
  }
  time {
    margin-left: auto;
    color: var(--muted);
    font-size: 14px;
    white-space: nowrap;
  }
}
.first-victor-names {
  gap: 6px 11px;
  flex-wrap: wrap;
}
.identity {
  grid-area: title;
  min-width: 0;
  align-self: end;
}
.level-positions {
  gap: 10px 20px;
  flex-wrap: wrap;
}
.local-rank {
  font-size: clamp(22px, 2.3vw, 34px);
  line-height: 1.24;
  font-weight: 715;
  letter-spacing: -0.045em;
  color: var(--accent);
  span {
    font-size: 15px;
    font-weight: 540;
    letter-spacing: -0.025em;
  }
}
.unranked {
  color: var(--accent);
  font-weight: 640;
  letter-spacing: -0.035em;
  font-size: 19px;
}
.global-rank {
  position: relative;
  gap: 8px;
  line-height: 1;
  color: var(--muted);
  padding: 7px 0 7px 20px;
  &::before {
    content: "";
    position: absolute;
    inset: 5px auto 5px 0;
    width: 1px;
    background: linear-gradient(
      transparent,
      currentColor 30%,
      currentColor 70%,
      transparent
    );
    opacity: 0.43;
    transform: skewX(-11deg);
  }
  .source {
    font-size: 11px;
    letter-spacing: -0.025em;
    font-weight: 625;
    line-height: 0.98;
  }
  b {
    color: var(--text);
    font-size: 21px;
    font-weight: 640;
    letter-spacing: -0.045em;
    transition: color 0.22s;
  }
  svg {
    margin-left: -5px;
    align-self: start;
    transition: transform 0.28s var(--spring);
  }
  &:is(:hover, :focus-visible) {
    color: var(--accent);
    b {
      color: inherit;
    }
    svg {
      transform: translate(2px, -2px);
    }
  }
}
@media (max-width: 420px) {
  .level-positions {
    column-gap: 13px;
  }
  .global-rank {
    padding-left: 14px;
    gap: 6px;
    b {
      font-size: 18px;
    }
  }
}
h1 {
  font-size: clamp(38px, 4.23vw, 71px);
  margin: 14px 0 7px;
  line-height: 1.04;
}
.creator {
  color: var(--muted);
  font-size: clamp(17px, 1.35vw, 22px);
  overflow-wrap: anywhere;
}
.equivalent-note {
  font-size: 18px;
  margin-block: 14px;
  a {
    color: var(--accent);
    font-weight: 670;
  }
}
.hero-results {
  grid-area: results;
  min-width: 0;
}
.regional-verification {
  display: flex;
  align-items: start;
  gap: 10px;
  margin-bottom: 20px;
  color: var(--success);
  > svg {
    margin-top: 3px;
  }
  span {
    font-size: 15px;
    flex-wrap: wrap;
    gap: 6px 12px;
  }
  time {
    color: var(--muted);
    font-size: 14px;
  }
  a {
    font-weight: 620;
  }
}
.hero-facts {
  grid-area: stats;
  margin-top: clamp(13px, 2vw, 32px);
  display: flex;
  align-items: start;
  justify-content: space-evenly;
  padding: 22px;
  border-radius: var(--radius);
  background: color-mix(in srgb, var(--surface) 67%, transparent);
  box-shadow:
    var(--glint),
    0 1px 3px rgb(var(--umber) / 0.028);
  > div {
    flex: 1;
    display: grid;
    place-items: center;
    gap: 4px;
    padding-inline: 16px;
    min-width: 0;
  }
  > div + div {
    border-left: 1px solid var(--line);
  }
  strong,
  :deep(.copy) {
    font: 640 clamp(20px, 1.8vw, 26px)/1.24 var(--numeric);
    letter-spacing: -0.052em;
  }
  span {
    font-size: 14px;
    color: var(--muted);
  }
}
.level-pagination {
  justify-content: space-between;
  align-items: start;
  gap: 20px;
  margin-top: 18px;
  a {
    max-width: 49%;
    gap: 15px;
  }
  a > span:not(.neighbor-rank) {
    display: grid;
    gap: 2px;
    min-width: 0;
  }
  .neighbor-rank {
    font: 580 16px var(--numeric);
    color: var(--accent);
  }
  small {
    color: var(--muted);
    font-size: 13px;
  }
  strong {
    font-size: 16px;
    line-height: 1.24;
    overflow-wrap: anywhere;
  }
  svg {
    width: 42px;
    height: 42px;
    padding: 11px;
    background: var(--surface);
    border-radius: 50%;
    box-shadow: var(--lift);
    transition: transform 0.35s var(--spring);
  }
  .next {
    margin-left: auto;
    text-align: right;
  }
  a:hover strong {
    color: var(--accent);
  }
  a:hover svg {
    transform: translateX(-4px);
  }
  .next:hover svg {
    transform: translateX(4px);
  }
}
.level-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(315px, 29vw, 393px);
  gap: clamp(25px, 4vw, 60px);
  align-items: start;
  margin-top: var(--unit);
}
.records-section {
  min-width: 0;
}
.records-section .section-heading {
  margin-bottom: 20px;
  flex-wrap: wrap;
}
.section-heading h2 {
  font-size: clamp(26px, 2.35vw, 37px);
}
.count {
  color: var(--muted);
  font: 500 0.68em var(--numeric);
  vertical-align: middle;
  margin-left: 5px;
}
.threshold-panel {
  background: color-mix(in srgb, var(--sky) 22%, var(--surface));
  padding: clamp(22px, 2.1vw, 31px);
  h2 {
    font-size: clamp(24px, 2vw, 29px);
  }
  dl {
    margin: 17px 0;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    padding: 10px 0;
    font-size: 15px;
  }
  dl div + div {
    border-top: 1px solid var(--line);
  }
  dd {
    font: 635 18px var(--numeric);
    white-space: nowrap;
    letter-spacing: -0.03em;
  }
  p {
    color: var(--muted);
    font-size: 14px;
    line-height: 1.48;
    margin: 14px 0 0;
  }
  .rules-link {
    margin-top: 14px;
    svg {
      width: 15px;
    }
  }
}
.reversed {
  .level-hero {
    grid-template-columns: 1fr 1.38fr;
    grid-template-areas: "title poster" "results poster" "stats stats";
  }
  h1 {
    font: var(--display-weight) clamp(31px, 3.54vw, 55px)/1.14 var(--display);
    letter-spacing: -0.032em;
    transform: rotate(-1.6deg);
    margin: 16px 0;
  }
  .hero-artwork:not(:has(.playing)) {
    rotate: 1.65deg;
  }
  .hero-artwork {
    transition: rotate 0.54s var(--spring);
  }
  .hero-facts {
    background: var(--surface);
    box-shadow: var(--shadow), var(--glint);
  }
  .local-rank {
    padding: 5px 16px 6px;
    background: var(--accent-soft);
    border-radius: 24px;
    rotate: -4deg;
  }
  .threshold-panel {
    rotate: 0.8deg;
  }
}
@media (max-width: 1060px) {
  .level-hero,
  .reversed .level-hero {
    column-gap: 30px;
  }
  .level-body {
    grid-template-columns: minmax(0, 1fr) 300px;
  }
  .hero-facts > div {
    padding-inline: 10px;
  }
  .level-pagination a {
    gap: 8px;
  }
}
@media (max-width: 890px) {
  .level-body {
    grid-template-columns: minmax(0, 1fr);
    gap: 36px;
  }
  .level-hero,
  .reversed .level-hero {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "title" "poster" "results" "stats";
    gap: 20px;
  }
  .hero-artwork {
    width: 100%;
    max-width: 700px;
    justify-self: center;
  }
  .hero-facts {
    margin-top: 0;
  }
  .reversed .hero-artwork:not(:has(.playing)) {
    rotate: 0.82deg;
  }
  .reversed .threshold-panel {
    rotate: 0deg;
  }
}
@media (max-width: 660px) {
  .hero-facts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
    padding: 20px;
  }
  .hero-facts > div {
    justify-items: start;
    padding: 0;
  }
  .hero-facts > div + div {
    border: 0;
  }
  .hero-facts > div:nth-child(3):last-child {
    grid-column: 1/-1;
  }
  .hero-artwork {
    padding: 7px;
  }
  h1 {
    font-size: clamp(32px, 8.2vw, 46px);
    margin: 9px 0 6px;
  }
  .reversed h1 {
    font-size: clamp(27px, 6.6vw, 41px);
  }
  .first-victor {
    padding: 12px 8px 5px;
    gap: 6px 10px;
  }
  .first-victor time {
    font-size: 13px;
  }
  .level-pagination {
    gap: 15px;
  }
  .level-pagination svg {
    width: 33px;
    height: 33px;
    padding: 8px;
  }
  .level-pagination strong {
    font-size: 14px;
  }
  .level-pagination .neighbor-rank {
    display: none;
  }
  .level-actions {
    align-items: flex-start;
  }
  .hero-facts span {
    font-size: 13px;
  }
}
@media (max-width: 370px) {
  .hero-facts {
    padding: 16px;
    gap: 12px;
  }
  .hero-facts strong,
  .hero-facts :deep(.copy) {
    font-size: 18px;
  }
}
</style>
