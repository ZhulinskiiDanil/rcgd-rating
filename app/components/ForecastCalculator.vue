<script setup lang="ts">
import { forecastRating, type ForecastEntity } from "#shared/utils/forecast";
import {
  effectivePercent,
  hypotheticalPosition,
  completedLevels,
  isCurrentLevel,
  progressPosition,
  withinListBoundary,
  listBoundary,
} from "#shared/utils/rating";
import { formatScore } from "#shared/utils/presentation";
const props = withDefaults(
  defineProps<{
    entityType: ForecastEntity;
    entityId: number;
    showFormula?: boolean;
    standalone?: boolean;
  }>(),
  { showFormula: true, standalone: false },
);
const { data } = await useCatalog();
const boundary = computed(() => listBoundary(data.value?.levels ?? []));
type Plan = {
  key: number;
  levelId: number | "";
  percent: number;
  listPercent?: number;
  endPercent?: number;
};
const plans = ref<Plan[]>([{ key: 1, levelId: "", percent: 100 }]);
let nextKey = 2;

watch(
  () => [props.entityType, props.entityId],
  () => {
    plans.value = [{ key: nextKey++, levelId: "", percent: 100 }];
  },
);
const candidates = computed(() =>
  (data.value?.levels ?? [])
    .filter(
      (l) =>
        !l.listExcluded &&
        !l.equivalentToId &&
        !l.deletedAt &&
        withinListBoundary(l, data.value!.levels, boundary.value) &&
        l.status !== "legacy" &&
        (l.globalRank !== null || l.manualPosition !== null),
    )
    .sort(
      (a, b) =>
        (a.globalRank ?? a.manualPosition ?? Infinity) -
        (b.globalRank ?? b.manualPosition ?? Infinity),
    ),
);
const choices = computed(() => [
  { label: "Выберите уровень", value: "", icon: "search" },
  ...candidates.value.map((level) => ({
    level,
    value: level.id,
    label: level.name,
    hint: level.globalRank
      ? "#" + level.globalRank + " Global"
      : "Свой уровень",
    keywords: [
      level.creator,
      level.localRank ? "#" + level.localRank : "",
    ].join(" "),
  })),
]);
const source = computed(() =>
  data.value
    ? {
        ...data.value,
        records: data.value.records.map((r) => ({ ...r, note: "" })),
      }
    : null,
);
const result = computed(() => {
  if (!source.value || (props.entityType === "districts" && !props.entityId))
    return null;
  try {
    return {
      value: forecastRating(
        source.value,
        props.entityType,
        props.entityId,
        plans.value
          .filter((p) => p.levelId !== "")
          .map((p) => ({
            levelId: Number(p.levelId),
            percent: props.entityType === "districts" ? 100 : Number(p.percent),
            ...(props.entityType === "players" && p.percent < 100
              ? { listPercent: p.listPercent, endPercent: p.endPercent }
              : {}),
          })),
      ),
      error: "",
    };
  } catch (cause) {
    return {
      value: null,
      error:
        cause instanceof Error
          ? cause.message
          : "Не удалось рассчитать сценарий.",
    };
  }
});
const planned = computed(() => plans.value.some((p) => !!p.levelId));
const transitions = computed(
  () =>
    result.value?.value?.changes.filter((c) => c.fromTier !== c.toTier) ?? [],
);
const tierName = (tier: string) =>
  ({
    main: "Main list",
    extended: "Extended list",
    legacy: "Legacy list",
    catalog: "Вне топа-150",
  })[tier] || tier;
const rankLabel = (rank: number | null) => (rank ? `#${rank}` : "Без места");
function selectLevel(plan: Plan) {
  const level = data.value?.levels.find((level) => level.id === plan.levelId);
  plan.listPercent = level?.listPercent ?? 50;
  plan.endPercent = level?.endPercent ?? 100;
}
function note(plan: Plan) {
  if (!source.value || !plan.levelId) return "";
  const level = source.value.levels.find((l) => l.id === plan.levelId)!;
  if (!level) return "";
  if (props.entityType === "players") {
    const existing = source.value.records.find(
      (r) => r.playerId === props.entityId && r.levelId === plan.levelId,
    );
    if (existing && effectivePercent(existing) >= plan.percent)
      return "Такой результат уже есть. В расчёт пойдёт лучший.";
    if (plan.percent < 100) {
      const completed = result.value?.value
        ? result.value.value.levels
            .filter(isCurrentLevel)
            .sort((a, b) => a.localRank! - b.localRank!)
        : completedLevels(source.value);
      const h = hypotheticalPosition(level, completed);
      if (level.globalRank === null || level.globalRank > 150)
        return "Прогресс вне глобального топа-150 не учитывается.";
      if (
        h === null ||
        progressPosition(
          h,
          plan.percent,
          plan.listPercent ?? level.listPercent,
          plan.endPercent ?? level.endPercent,
        ) === null
      )
        return "Прогресс ниже лист-процента, нет данных процентов или условная позиция хуже 150.";
    }
  }
  return !level.localRank && plan.percent === 100
    ? "Первое прохождение в регионе может сдвинуть СПб-лист."
    : "";
}
</script>
<template>
  <section class="forecast" :class="{ standalone }">
    <div class="forecast-heading">
      <h2 v-if="!standalone">Будущий рейтинг</h2>
      <p class="muted">
        {{
          entityType === "players"
            ? "Добавьте уровень и укажите результат в процентах."
            : "Для района учитываются только полные прохождения."
        }}
        Изменения листа попадут в расчёт автоматически.
      </p>
    </div>
    <div class="simulator">
      <div class="plan-editor panel">
        <div
          v-for="(plan, i) in plans"
          :key="plan.key"
          class="plan-row"
          :class="{ district: entityType === 'districts' }"
        >
          <label
            >Уровень {{ i + 1
            }}<ChoiceMenu
              v-model="plan.levelId"
              :label="'Уровень ' + (i + 1)"
              :options="choices"
              search="Название, автор или место"
              @change="selectLevel(plan)" /></label
          ><label v-if="entityType === 'players'" class="percent"
            >Результат, %<input
              v-model.number="plan.percent"
              type="number"
              min="1"
              max="100"
              step="1" /></label
          ><button
            type="button"
            class="remove"
            :aria-label="`Убрать результат ${i + 1}`"
            @click="plans.splice(i, 1)"
          >
            <AppIcon name="close" />
          </button>
          <div
            v-if="
              entityType === 'players' && plan.levelId && plan.percent < 100
            "
            class="threshold-controls"
          >
            <label
              >Лист-процент t<input
                v-model.number="plan.listPercent"
                type="number"
                min="0.01"
                max="99.99"
                step="0.01" /></label
            ><label
              >Конец уровня T<input
                v-model.number="plan.endPercent"
                type="number"
                min="0.01"
                max="100"
                step="0.01" /></label
            ><span>Пороги изменяются только в этом сценарии.</span>
          </div>
          <p v-if="note(plan)" class="plan-note">{{ note(plan) }}</p>
        </div>
        <button
          type="button"
          class="add-more"
          @click="plans.push({ key: nextKey++, levelId: '', percent: 100 })"
        >
          <AppIcon name="plus" />Ещё результат
        </button>
      </div>
      <aside v-if="result?.error" class="error" role="alert">
        {{ result.error }}
      </aside>
      <aside
        v-else-if="result?.value"
        class="forecast-result grain"
        aria-live="polite"
      >
        <h3>{{ planned ? "После пересчёта" : "Сейчас в рейтинге" }}</h3>
        <div class="change">
          <span>Место</span>
          <div>
            <template v-if="planned"
              ><span>{{ rankLabel(result.value.before.rank) }}</span
              ><AppIcon name="arrow" :size="20"
            /></template>
            <strong :key="String(result.value.after.rank)">{{
              rankLabel(result.value.after.rank)
            }}</strong>
          </div>
        </div>
        <div class="change">
          <span>Балл</span>
          <div>
            <template v-if="planned"
              ><span>{{ formatScore(result.value.before.score) }}</span
              ><AppIcon name="arrow" :size="20"
            /></template>
            <strong :key="result.value.after.score">{{
              formatScore(result.value.after.score)
            }}</strong>
          </div>
        </div>
        <p>
          Расчёт не меняет рекорды. Баллы остальных игроков зависят от новых
          позиций уровней.
        </p>
      </aside>
    </div>
    <template v-if="result?.value && (planned || standalone)">
      <RatingBreakdown
        :rating="result.value.after"
        :levels="data?.levels"
        :show-formula="showFormula"
      />
      <div v-if="result.value.changes.length" class="list-impact">
        <h3>Изменения в листе · {{ result.value.changes.length }}</h3>
        <ul>
          <li v-for="change in transitions" :key="change.id">
            <strong>{{ change.name }}</strong> ·
            {{ tierName(change.fromTier) }} → {{ tierName(change.toTier)
            }}<span v-if="change.to"> · #{{ change.to }}</span>
          </li>
        </ul>
        <p v-if="!transitions.length">Позиции изменятся внутри разделов.</p>
      </div></template
    >
  </section>
</template>
<style scoped lang="scss">
.forecast {
  margin-top: var(--unit);
  min-width: 0;
}
.forecast.standalone {
  margin-top: 22px;
}
.forecast-heading {
  margin-bottom: 20px;
}
.forecast-heading h2 {
  margin-bottom: 13px;
}
.forecast-heading p {
  max-width: 70ch;
  font-size: 16px;
}
.simulator {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  align-items: start;
  gap: clamp(20px, 2.7vw, 39px);
  margin-bottom: 36px;
}
.plan-editor {
  display: grid;
  gap: 20px;
}

.plan-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 24% 40px;
  gap: 12px;
  align-items: end;
  animation: focus-in 0.35s var(--ease);
  &.district {
    grid-template-columns: minmax(0, 1fr) 40px;
  }
}
.remove {
  width: 40px;
  height: 44px;
  background: transparent;
  padding: 0;
  color: var(--muted);
  &:hover {
    background: var(--danger-soft);
    color: var(--danger);
  }
}
.threshold-controls {
  grid-column: 1/-1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px 14px;
  align-items: end;
  padding-block: 12px;
  border-block: 1px solid var(--line);
  animation: rise 0.37s var(--ease);
  span {
    grid-column: 1/-1;
    font-size: 13px;
    color: var(--muted);
  }
}
.plan-note {
  color: var(--warm);
  font-size: 14px;
  grid-column: 1/-1;
}
.add-more {
  justify-self: start;
  color: var(--on-ink);
  background: var(--ink);
  box-shadow: var(--lift);
  &:hover {
    transform: translateY(-2px);
    background: color-mix(in srgb, var(--ink) 88%, var(--signal));
  }
}
.forecast-result {
  position: sticky;
  top: 24px;
  border-radius: var(--radius);
  isolation: isolate;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 92% -18%, var(--sky), transparent 82%),
    var(--surface);
  padding: clamp(21px, 2.5vw, 36px);
  box-shadow: var(--shadow), var(--glint);
  h3 {
    margin-bottom: 16px;
  }
  p {
    font-size: 14px;
    line-height: 1.44;
    color: var(--muted);
    margin-top: 17px;
  }
}
.change {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
  font-size: 15px;
  > div {
    display: flex;
    align-items: center;
    gap: 13px;
    flex-wrap: wrap;
    font: 525 19px var(--numeric);
    letter-spacing: -0.045em;
    color: var(--muted);
  }
  strong {
    font: 670 clamp(24px, 2.25vw, 35px)/1.2 var(--numeric);
    color: var(--accent);
    letter-spacing: -0.05em;
    animation: focus-in 0.45s var(--ease);
  }
}
.list-impact {
  margin-top: 34px;
  h3 {
    margin-bottom: 16px;
  }
  ul {
    list-style: none;
    padding: 0;
  }
  li {
    display: flex;
    align-items: center;
    gap: 8px 14px;
    flex-wrap: wrap;
    padding: 13px 0;
    border-top: 1px solid var(--line);
    font-size: 15px;
    overflow-wrap: anywhere;
  }
  li strong {
    font-size: 17px;
  }
  p {
    font-size: 15px;
    color: var(--muted);
  }
}
:root[data-design="sails"] {
  .forecast-result {
    rotate: 1.3deg;
    background: linear-gradient(133deg, var(--accent-soft), var(--surface) 92%);
  }
  .add-more {
    padding-inline: 22px;
  }
}
@media (min-width: 1000px) {
  :root[data-design="sails"] .simulator {
    grid-template-columns: 1fr 1.55fr;
  }
  :root[data-design="sails"] .forecast-result {
    order: -1;
  }
}
@media (max-width: 940px) {
  .simulator {
    grid-template-columns: minmax(0, 1fr);
  }
  .forecast-result {
    position: relative;
    top: auto;
  }
  :root[data-design="sails"] .forecast-result {
    rotate: 0deg;
  }
}
@media (max-width: 640px) {
  .plan-editor {
    padding: 16px;
    gap: 15px;
  }
  .forecast-heading p {
    font-size: 15px;
  }
  .plan-row,
  .plan-row.district {
    grid-template-columns: minmax(0, 1fr) 36px;
    gap: 10px 5px;
  }
  .plan-row:not(.district) {
    label:first-child {
      grid-column: 1/2;
    }
    .remove {
      grid-column: 2;
      grid-row: 1;
    }
    .percent {
      grid-column: 1/-1;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 15px;
    }
    .percent input {
      width: 106px;
    }
  }
  .threshold-controls label {
    font-size: 13px;
  }
  .threshold-controls input {
    padding-inline: 8px;
  }

  .change > div {
    gap: 8px;
    font-size: 16px;
  }
  .forecast-result p {
    font-size: 13px;
  }
  .simulator {
    margin-bottom: 22px;
  }
}
</style>
