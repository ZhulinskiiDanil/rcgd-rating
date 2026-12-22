<script setup lang="ts">
import type { RegionalFirstVictor } from "#shared/utils/victors";
import type { Level } from "#shared/types/domain";
import { hasLevelPage } from "#shared/utils/rating";
import { formatPosition } from "#shared/utils/presentation";
import { formatCompletionDate } from "#shared/utils/victors";
const levelLink = resolveComponent("NuxtLink");
withDefaults(
  defineProps<{
    levels: Level[];
    view?: "tiles" | "list";
    legacy?: boolean;
    victors?: Record<number, RegionalFirstVictor[]>;
    completed?: Set<number>;
    first?: Set<number>;
    results?: Record<
      number,
      {
        percent: number;
        position: number | null;
        recordId?: number;
        video?: string;
        achievedAt?: string | null;
        isFirstRk?: boolean;
        isVerifier?: boolean;
        equivalent?: string;
      }
    >;
    firstRegionLabel?: string;
  }>(),
  {
    view: "list",
    victors: () => ({}),
    completed: () => new Set<number>(),
    first: () => new Set<number>(),
    results: () => ({}),
  },
);
const rankLabel = (level: Level, position?: number | null) => {
  if (level.status === "legacy") return "Legacy";
  const rank = position ?? level.localRank;
  return rank ? "#" + formatPosition(rank) : "—";
};
const exitDate = (date: string | null) =>
  date
    ? new Date(date).toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" })
    : "Неизвестно";
</script>
<template>
  <div
    class="level-list"
    :class="[view, { 'with-victors': Object.keys(victors).length > 0 }]"
  >
    <div v-if="levels.length && view === 'list'" class="list-heading">
      <span>Место</span><span>Уровень</span
      ><span class="winners-column">Первые прохождения</span
      ><span>{{ legacy ? "Дата выхода" : "Global Demonlist" }}</span>
    </div>
    <div
      v-for="(level, i) in levels"
      :data-level="level.id"
      :key="level.id"
      class="level-entry"
      :class="{
        completed: completed.has(level.id),
        first: first.has(level.id),
        progress: results[level.id] && results[level.id]!.percent < 100,
      }"
    >
      <component
        :is="hasLevelPage(level) ? levelLink : 'div'"
        :to="hasLevelPage(level) ? `/levels/${level.id}` : undefined"
        class="level-row"
        :class="{ 'top-rank': level.localRank === 1 }"
      >
        <span class="rank" :class="{ archive: level.status === 'legacy' }">{{
          rankLabel(level, results[level.id]?.position)
        }}</span>
        <span class="thumbnail"
          ><LevelArtwork :level="level" :eager="i < 3"
        /></span>
        <span class="level-info"
          ><strong>{{ level.name }}</strong
          ><span>{{ level.creator || "Автор не указан" }}</span>
          <small class="equal" v-if="results[level.id]?.equivalent"
            >Приравнен к {{ results[level.id]?.equivalent }}</small
          >
          <small v-if="results[level.id]?.isVerifier" class="verified-name"
            ><AppIcon name="check" :size="15" /> Верифер</small
          >
          <small v-if="results[level.id]?.isFirstRk">Первый в РК</small>
          <small v-else-if="first.has(level.id) && firstRegionLabel">{{
            firstRegionLabel
          }}</small
          ><time
            v-if="results[level.id]?.achievedAt"
            :datetime="results[level.id]!.achievedAt!"
            >{{ formatCompletionDate(results[level.id]!.achievedAt!) }}</time
          ></span
        >
        <span
          class="winners-column"
          v-if="victors[level.id]?.some((row) => row.victors.length)"
        >
          <VictorLines v-if="victors[level.id]" :rows="victors[level.id]!" />
        </span>
        <span class="level-numbers"
          ><span v-if="results[level.id]" class="result-percent"
            >{{ formatPosition(results[level.id]!.percent) }}%</span
          ><span class="global-rank"
            ><template v-if="legacy">{{ exitDate(level.exitedAt) }}</template
            ><template v-else-if="level.globalRank"
              ><abbr title="Global Demonlist">GDL</abbr> #{{
                level.globalRank
              }}</template
            ><template v-else>—</template></span
          ></span
        ><AppIcon class="row-chevron" name="chevron" :size="15" />
      </component>
      <div class="row-actions">
        <template v-if="results[level.id]?.recordId"
          ><a
            v-if="results[level.id]?.video"
            :href="results[level.id]!.video"
            target="_blank"
            rel="noopener noreferrer"
            class="record-video"
            title="Смотреть рекорд"
            aria-label="Смотреть рекорд"
            ><AppIcon name="play" :size="17" /></a
          ><EntityEditButton
            resource="records"
            :entity-id="results[level.id]!.recordId"
            label="Редактировать рекорд"
            compact /><EntityDeleteButton
            resource="records"
            :entity-id="results[level.id]!.recordId!"
            label="Удалить рекорд"
            compact
        /></template>
        <template v-else>
          <EntityEditButton
            resource="levels"
            :entity-id="level.id"
            :label="`Редактировать уровень ${level.name}`"
            compact
          /><EntityDeleteButton
            resource="levels"
            :entity-id="level.id"
            :label="`Удалить уровень ${level.name}`"
            compact
          />
        </template>
      </div>
    </div>
    <div v-if="!levels.length" class="empty-state">
      <AppIcon name="search" :size="28" />
      <h3>Уровни не найдены</h3>
      <p>Попробуйте другое название или сбросьте поиск.</p>
    </div>
  </div>
</template>
<style scoped lang="scss">
.level-list {
  --state: transparent;
  --card-pad: 11px;
  position: relative;
  min-width: 0;
}
.level-entry {
  min-width: 0;
  position: relative;
  &.completed {
    --state: var(--success);
  }
  &.first {
    --state: #db9e22;
  }
  &.progress {
    --state: var(--water);
  }
}
.level-row {
  color: var(--text);
  min-width: 0;
  background: var(--surface);
  background-image: linear-gradient(
    112deg,
    color-mix(in srgb, var(--state) 11%, transparent),
    transparent 54%
  );
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--state) 27%, transparent);
}
.level-entry:is(.completed, .progress, .first) .level-info > strong::before {
  content: "";
  display: inline-block;
  width: 0.44em;
  height: 0.44em;
  vertical-align: middle;
  border-radius: 50%;
  margin: 0 0.36em 0.125em 0;
  background: var(--state);
}
.thumbnail {
  display: block;
  position: relative;
  overflow: hidden;
  border-radius: var(--radius-sm);
  aspect-ratio: 16/9;
}
.thumbnail :deep(img) {
  transition: scale 0.63s var(--ease);
}
a.level-row:hover {
  .thumbnail :deep(img) {
    scale: 1.046;
  }
  strong {
    color: var(--accent);
  }
}
.level-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 4px;
  > strong {
    font-family: var(--heading);
    font-size: clamp(20px, 1.8vw, 27px);
    line-height: 1.13;
    font-weight: var(--weight);
    letter-spacing: -0.043em;
    overflow-wrap: anywhere;
    transition: color 0.25s;
  }
  > span,
  time {
    color: var(--muted);
    font-size: 14px;
    line-height: 1.4;
    overflow-wrap: anywhere;
  }
  small {
    font-size: 13px;
    font-weight: 555;
    line-height: 1.35;
    color: var(--warm);
    overflow-wrap: anywhere;
  }
  .equal {
    color: var(--accent);
  }
}
.winners-column {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.level-numbers {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  flex-direction: column;
  gap: 4px;
  text-align: right;
}
.global-rank abbr {
  font-size: 0.82em;
  letter-spacing: 0.015em;
  font-weight: 700;
  text-decoration: none;
}
.global-rank {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  white-space: nowrap;
  color: var(--muted);
}
.result-percent {
  font: 640 18px var(--numeric);
  letter-spacing: -0.045em;
  color: var(--success);
}
.progress .result-percent {
  color: var(--water);
}
.first .result-percent {
  color: var(--warm);
}
.row-actions {
  display: flex;
  flex-shrink: 0;
  gap: 6px;
  align-items: center;
  &:not(:has(button, a)) {
    display: none;
  }
  :deep(button),
  .record-video {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    min-height: 0;
    padding: 0;
    border-radius: 13px;
    border: 0;
    background: var(--surface);
    box-shadow: var(--lift), var(--glint);
  }
  .record-video {
    color: var(--text);
  }
  :deep(button:hover),
  .record-video:hover {
    background: var(--accent-soft);
  }
}
.empty-state {
  grid-column: 1/-1;
  svg {
    margin-bottom: 18px;
  }
  h3 {
    color: var(--text);
    margin-bottom: 8px;
  }
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 26px;
  .level-entry {
    transition: transform 0.39s var(--ease);
  }
  .level-row {
    position: relative;
    height: 100%;
    border-radius: var(--radius);
    padding: var(--card-pad) var(--card-pad) 21px;
    display: grid;
    grid-template-areas: "cover cover" "title number" "victors victors";
    grid-template-columns: minmax(0, 1fr) max-content;
    grid-template-rows: auto 1fr auto;
    align-items: start;
    box-shadow:
      var(--lift),
      var(--glint),
      inset 0 0 0 1px color-mix(in srgb, var(--state) 27%, transparent);
    transition: box-shadow 0.3s;
  }
  .level-entry:hover {
    transform: translateY(-4px);
  }
  .level-row:hover {
    box-shadow:
      var(--shadow),
      var(--glint),
      inset 0 0 0 1px color-mix(in srgb, var(--state) 27%, transparent);
  }
  .thumbnail {
    grid-area: cover;
    width: 100%;
    border-radius: calc(var(--radius) - 8px);
  }
  .rank {
    --bend: 14px;
    position: absolute;
    z-index: 1;
    left: var(--card-pad);
    top: var(--card-pad);
    padding: 1px 14px 8px 3px;
    background: var(--surface);
    font-size: clamp(20px, 1.72vw, 27px);
    font-weight: 690;
    line-height: 1.22;
    border-bottom-right-radius: 18px;
    &::before,
    &::after {
      content: "";
      position: absolute;
      width: var(--bend);
      height: var(--bend);
      background: radial-gradient(
        circle at 100% 100%,
        transparent calc(var(--bend) - 0.8px),
        var(--surface) var(--bend)
      );
    }
    &::before {
      left: calc(100% - 1px);
      top: 0;
    }
    &::after {
      left: 0;
      top: calc(100% - 1px);
    }
    &.archive {
      font-size: 16px;
    }
  }
  .top-rank .rank {
    color: var(--accent);
  }
  .level-info {
    grid-area: title;
    padding: 17px 0 0 9px;
  }
  .level-info > strong {
    font-size: clamp(20px, 1.68vw, 27px);
  }
  .level-numbers {
    grid-area: number;
    padding: 20px 10px 0 9px;
  }
  .winners-column {
    grid-area: victors;
    padding: 15px 9px 0;
    align-items: stretch;
  }
  .winners-column :deep(.victor-line) {
    gap: 5px;
  }
  .row-chevron {
    display: none;
  }
  .row-actions {
    position: absolute;
    top: calc(7px + var(--card-pad));
    right: calc(7px + var(--card-pad));
  }
}
.list {
  --gap: clamp(12px, 1.8vw, 28px);
  --cover: clamp(148px, 14vw, 200px);
  --side: clamp(16px, 1.9vw, 28px);
  --rank: clamp(46px, 4.2vw, 72px);
  .list-heading {
    display: grid;
    grid-template-columns: var(--rank) 1fr 125px;
    margin: 0 var(--side);
    padding: 0 0 10px;
    gap: var(--gap);
    font-size: 13px;
    font-weight: 515;
    color: var(--muted);
    span:last-child {
      text-align: right;
    }
    .winners-column {
      display: none;
    }
  }
  .level-entry {
    display: flex;
    align-items: center;
    & + .level-entry {
      margin-top: 11px;
    }
  }
  .level-row {
    flex: 1;
    display: grid;
    align-items: center;
    gap: var(--gap);
    grid-template-columns: var(--rank) var(--cover) minmax(0, 1fr) minmax(
        80px,
        auto
      );
    grid-template-areas: "rank cover title number";
    border-radius: var(--radius);
    padding: 13px var(--side);
    box-shadow:
      var(--glint),
      0 1px 2px rgb(var(--umber) / 0.038),
      inset 0 0 0 1px color-mix(in srgb, var(--state) 27%, transparent);
    transition:
      transform 0.34s var(--ease),
      box-shadow 0.3s;
    &:hover {
      box-shadow:
        var(--shadow),
        inset 0 0 0 1px color-mix(in srgb, var(--state) 27%, transparent);
      transform: translateY(-2px);
    }
  }
  .rank {
    grid-area: rank;
    font-size: clamp(18px, 1.6vw, 25px);
    font-weight: 650;
  }
  .rank.archive {
    font-size: 13px;
    color: var(--muted);
  }
  .top-rank .rank {
    color: var(--accent);
  }
  .thumbnail {
    grid-area: cover;
    width: 100%;
  }
  .level-info {
    grid-area: title;
  }
  .level-numbers {
    grid-area: number;
  }
  .winners-column {
    grid-area: victors;
  }
  .list-heading .winners-column {
    grid-area: auto;
  }
  .row-chevron {
    display: none;
  }
  .row-actions {
    padding-left: 12px;
  }
  &.with-victors {
    .level-row {
      grid-template-columns:
        var(--rank) var(--cover) minmax(0, 1fr) minmax(160px, 24%)
        max-content;
      grid-template-areas: "rank cover title victors number";
    }
    .list-heading {
      grid-template-columns: var(--rank) 1fr minmax(160px, 24%) 98px;
      .winners-column {
        display: flex;
      }
    }
  }
}
:root[data-design="sails"] {
  .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 34px 26px;
  }
  .tiles .level-entry:nth-child(odd) {
    rotate: -0.7deg;
  }
  .tiles .level-entry:nth-child(even) {
    rotate: 1deg;
    translate: 0 12px;
  }
  .tiles .level-entry {
    transition:
      rotate 0.45s var(--spring),
      transform 0.42s var(--spring);
  }
  .tiles .level-entry:hover {
    rotate: 0deg;
    z-index: 2;
    transform: translateY(-6px);
  }
  .tiles .rank {
    top: calc(var(--card-pad) + 10px);
    left: calc(var(--card-pad) + 9px);
    transform: rotate(-7deg);
    font-family: var(--heading);
    padding: 8px 13px;
    border-radius: 20px 22px 18px 24px;
    background: var(--surface);
    box-shadow: var(--lift);
    font-size: 21px;
    font-weight: 765;
    &::before,
    &::after {
      display: none;
    }
    &.archive {
      font-size: 14px;
    }
  }
  .tiles .top-rank .rank {
    background: #ffdf80;
    color: #6b2619;
  }
  .tiles .level-info > strong {
    font-size: clamp(21px, 1.8vw, 29px);
  }
  .list {
    --cover: clamp(115px, 11vw, 168px);
    --gap: 14px;
    --side: 18px;
    --rank: 54px;
  }
}
@media (min-width: 1051px) {
  .catalog-levels.tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .catalog-levels.list {
    --cover: clamp(115px, 11vw, 168px);
    --gap: 14px;
    --side: 18px;
    --rank: 54px;
  }
}
@media (min-width: 1051px) and (max-width: 1260px) {
  .catalog-levels.list.with-victors {
    .list-heading {
      display: none;
    }
    .level-row {
      grid-template-columns: 52px 25% 1fr max-content;
      grid-template-areas: "rank cover title number" "rank cover victors number";
      row-gap: 0;
    }
    .winners-column {
      padding-top: 7px;
    }
  }
}
@media (max-width: 1080px) {
  .tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 20px;
  }
  .list {
    --cover: 128px;
    --side: 16px;
    --gap: 14px;
  }
  .list .level-info strong {
    font-size: 20px;
  }
  .list .row-actions {
    flex-direction: column;
  }
}
@media (max-width: 880px) {
  .list,
  .list.with-victors,
  :root[data-design="sails"] .list {
    .list-heading {
      display: none;
    }
    .level-row {
      grid-template-columns: 48px 27% minmax(0, 1fr) max-content;
      grid-template-areas: "rank cover title number" "rank cover victors number";
      row-gap: 0;
      padding: 14px;
      column-gap: 13px;
    }
    .winners-column {
      padding-top: 7px;
    }
  }
  .tiles,
  .list {
    --card-pad: 9px;
  }
}
@media (max-width: 680px) {
  .tiles,
  :root[data-design="sails"] .tiles {
    grid-template-columns: 1fr;
    gap: 22px;
  }
  :root[data-design="sails"] .tiles .level-entry:nth-child(even) {
    rotate: 0.7deg;
    translate: none;
  }
  .tiles {
    .rank {
      font-size: 21px;
    }
    .level-row {
      padding-bottom: 17px;
    }
    .level-info {
      padding-top: 14px;
    }
    .level-info > strong {
      font-size: 22px;
    }
    .level-numbers {
      padding-top: 17px;
    }
    .winners-column {
      padding-top: 11px;
    }
  }
  .list,
  .list.with-victors,
  :root[data-design="sails"] .list {
    .level-entry {
      flex-direction: column;
      align-items: stretch;
    }
    .level-row {
      position: relative;
      grid-template-columns: 36% minmax(0, 1fr);
      grid-template-rows: max-content max-content 1fr;
      grid-template-areas: "cover title" "cover number" "cover victors";
      align-items: start;
      gap: 0 13px;
      padding: 10px;
    }
    .level-info {
      gap: 3px;
      padding-top: 3px;
    }
    .level-info > strong {
      font-size: 18px;
    }
    .level-info > span,
    time {
      font-size: 13px;
    }
    .level-numbers {
      flex-direction: row;
      align-items: center;
      gap: 9px;
      justify-content: start;
      padding-top: 5px;
      flex-wrap: wrap;
    }
    .global-rank {
      font-size: 12px;
    }
    .result-percent {
      font-size: 14px;
    }
    .thumbnail {
      align-self: stretch;
      height: 100%;
      min-height: 84px;
      aspect-ratio: auto;
      border-radius: 13px;
    }
    .rank {
      position: absolute;
      left: 15px;
      top: 15px;
      z-index: 1;
      background: var(--surface);
      color: var(--text);
      font-size: 14px;
      border-radius: 10px;
      line-height: 1;
      padding: 6px 7px;
      &.archive {
        font-size: 12px;
      }
    }
    .winners-column {
      gap: 2px;
      padding: 4px 0 2px;
    }
    .winners-column :deep(.victor-line) {
      font-size: 12px;
      gap: 2px 4px;
    }
    .row-actions {
      flex-direction: row;
      justify-content: end;
      align-self: end;
      margin-top: 5px;
      padding: 0 9px;
    }
    .row-actions:has(.record-video):not(:has(button)) {
      position: absolute;
      bottom: 15px;
      left: 15px;
      padding: 0;
      margin: 0;
      .record-video {
        background: var(--glass);
        backdrop-filter: blur(15px);
        border-radius: 50%;
        box-shadow: var(--glint), var(--lift);
      }
      svg {
        fill: currentColor;
      }
    }
  }
}
</style>
