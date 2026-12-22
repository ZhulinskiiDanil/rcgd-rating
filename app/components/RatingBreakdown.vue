<script setup lang="ts">
import type { Level, Ranking } from "#shared/types/domain";
import { hasLevelPage } from "#shared/utils/rating";
import { formatScore, formatPosition } from "#shared/utils/presentation";
import type { Victor } from "#shared/utils/victors";
const props = withDefaults(
  defineProps<{
    rating: Ranking;
    levels?: Level[];
    victorsByLevel?: Record<number, Victor[]>;
    showFormula?: boolean;
  }>(),
  { showFormula: true },
);
const linkedLevels = computed(
  () =>
    new Set((props.levels ?? []).filter(hasLevelPage).map((level) => level.id)),
);
const lookup = computed(
  () => new Map((props.levels ?? []).map((l) => [l.id, l])),
);
</script>
<template>
  <div class="breakdown">
    <div v-if="showFormula" class="formula panel">
      <div class="formula-title">
        <h3>Рейтинговый балл</h3>
        <strong>{{ formatScore(rating.score) }}</strong>
      </div>
      <p class="equation" aria-label="Среднее геометрическое шести результатов">
        ⁶√({{ rating.top.map((r) => formatPosition(r.position)).join(" × ") }})
        = {{ formatScore(rating.score) }}
      </p>
    </div>
    <ol aria-label="Расчёт рейтинга по шести лучшим результатам">
      <li
        v-for="(r, i) in rating.top"
        :key="i"
        :class="{ vacant: r.kind === 'empty' }"
      >
        <span class="slot">{{ i + 1 }}</span>
        <div class="main">
          <NuxtLink
            v-if="r.levelId && linkedLevels.has(r.levelId)"
            :to="'/levels/' + r.levelId"
            class="subject"
          >
            <LevelArtwork
              v-if="lookup.get(r.levelId)"
              :level="lookup.get(r.levelId)!"
            />
            <span class="block">
              <strong>{{ r.name }}</strong>
              <span class="percent" :class="{ progress: r.kind === 'progress' }"
                ><AppIcon
                  v-if="r.kind === 'completion'"
                  name="check"
                  :size="15"
                />{{ formatPosition(r.percent) }}%</span
              >
            </span>
          </NuxtLink>
          <div v-else class="subject">
            <span
              v-if="r.kind === 'empty'"
              class="missing"
              aria-hidden="true"
            />
            <span class="block">
              <strong>{{ r.name }}</strong>
              <span
                v-if="r.kind !== 'empty'"
                class="percent"
                :class="{ progress: r.kind === 'progress' }"
              >
                <AppIcon
                  v-if="r.kind === 'completion'"
                  name="check"
                  :size="15"
                />{{ formatPosition(r.percent) }}%
              </span>
            </span>
          </div>
          <VictorList
            v-if="victorsByLevel && r.levelId !== null"
            :victors="victorsByLevel[r.levelId] ?? []"
          />
        </div>
        <strong class="position" title="Условная позиция"
          ><span class="sr-only">Условная позиция </span>#{{
            formatPosition(r.position)
          }}</strong
        >
      </li>
    </ol>
    <div class="method">
      <p>Справа указана условная позиция. Пустое место считается за 150.</p>
      <NuxtLink class="text-link" to="/rules"
        >Как считается балл <AppIcon name="diagonal" :size="15"
      /></NuxtLink>
    </div>
  </div>
</template>
<style scoped lang="scss">
.breakdown {
  min-width: 0;
}
.formula {
  margin-bottom: 20px;
  padding: 24px 28px;
  background: color-mix(in srgb, var(--accent-soft) 46%, var(--surface));
  box-shadow: var(--glint);
}
.formula-title {
  display: flex;
  align-items: center;
  gap: 12px 20px;
  flex-wrap: wrap;
  strong {
    font: 650 30px/1.2 var(--numeric);
    letter-spacing: -0.04em;
    color: var(--accent);
  }
}
.equation {
  margin-top: 14px;
  overflow-wrap: anywhere;
  letter-spacing: 0;
  font: 500 clamp(15px, 1.3vw, 19px)/1.65 var(--numeric);
}
ol {
  list-style: none;
  padding: 10px clamp(19px, 2.1vw, 31px);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  column-gap: clamp(34px, 5vw, 72px);
  background: var(--surface);
  box-shadow: var(--shadow), var(--glint);
  border-radius: var(--radius);
}
li {
  display: grid;
  grid-template-columns: 21px minmax(0, 1fr) max-content;
  align-items: start;
  gap: 12px;
  padding: 15px 0;
  min-width: 0;
  &:nth-child(n + 3) {
    border-top: 1px solid var(--line);
  }
}
.slot,
.position {
  align-self: start;
  display: flex;
  align-items: center;
  height: 54px;
  font: 580 15px var(--numeric);
  color: var(--muted);
}
.position {
  font-weight: 655;
  color: var(--text);
  font-size: 19px;
  letter-spacing: -0.04em;
}
.subject {
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 54px;
  line-height: 1.24;
}
.level-artwork,
.missing {
  width: 96px;
  height: 54px;
  flex-shrink: 0;
  border-radius: 12px;
  transition: scale 0.4s var(--spring);
}
a.subject:hover {
  color: var(--accent);
  .level-artwork {
    scale: 1.055;
  }
}
.block {
  display: grid;
  gap: 4px;
  overflow-wrap: anywhere;
  strong {
    font: var(--weight) clamp(16px, 1.3vw, 20px)/1.22 var(--heading);
    letter-spacing: -0.036em;
  }
}
.percent {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 14px;
  font-weight: 555;
  color: var(--success);
}
.percent.progress {
  color: var(--water);
}
.vacant {
  color: var(--muted);
  .block strong {
    font: 485 15px var(--ui);
    letter-spacing: -0.018em;
  }
  .position {
    color: inherit;
    font-weight: 500;
  }
}
.missing {
  background: repeating-linear-gradient(
    130deg,
    var(--surface-raised) 0 6px,
    transparent 6px 9px
  );
}
.method {
  display: flex;
  gap: 10px 24px;
  align-items: baseline;
  justify-content: space-between;
  margin: 20px 2px 0;
  font-size: 14px;
  color: var(--muted);
  a {
    font-size: 14px;
    white-space: nowrap;
  }
}
.main {
  min-width: 0;
}
.main :deep(.victor-list) {
  padding: 0;
  margin: 13px 0 0;
  gap: 6px;
}
:root[data-design="sails"] {
  .level-artwork,
  .missing {
    rotate: -2deg;
  }
  .position {
    color: var(--accent);
  }
  .vacant .position {
    color: inherit;
  }
  .slot {
    font-weight: 690;
  }
}
@media (min-width: 1350px) {
  ol:not(:has(.victor-list)) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 33px;
  }
  ol:not(:has(.victor-list)) li:nth-child(3) {
    border-top: 0;
  }
  .level-artwork,
  .missing {
    width: 85px;
    height: 50px;
  }
}
@media (max-width: 980px) {
  .level-artwork,
  .missing {
    width: 73px;
    height: 44px;
  }
  .subject {
    gap: 12px;
  }
  li {
    gap: 7px;
    grid-template-columns: 16px minmax(0, 1fr) max-content;
  }
  .position {
    font-size: 16px;
  }
  .main :deep(.victor-list li) {
    flex-wrap: wrap;
  }
}
@media (max-width: 770px) {
  ol {
    grid-template-columns: 1fr;
    padding: 5px 16px;
  }
  li {
    padding: 11px 0;
    gap: 10px;
  }
  li + li {
    border-top: 1px solid var(--line);
  }
  .level-artwork,
  .missing {
    width: clamp(60px, 19vw, 93px);
  }
  .method {
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }
  .block strong {
    font-size: 16px;
  }
  .formula {
    padding: 19px;
  }
}
@media (max-width: 390px) {
  ol {
    padding: 5px 12px;
  }
  li {
    gap: 6px;
    grid-template-columns: 14px minmax(0, 1fr) max-content;
  }
  .subject {
    gap: 8px;
  }
  .position,
  .block strong {
    font-size: 15px;
  }
  .slot,
  .percent {
    font-size: 13px;
  }
}
</style>
