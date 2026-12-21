<script setup lang="ts">
import type { Level } from "#shared/types/domain";
import type { RegionalFirstVictor } from "#shared/utils/victors";
const props = defineProps<{
  levels: Level[];
  victors: Record<number, RegionalFirstVictor[]>;
}>();
const featured = computed(() => props.levels[0]);
</script>
<template>
  <section class="podium" aria-labelledby="podium-heading">
    <header class="board-title">
      <h2 id="podium-heading">Сложнейшие уровни</h2>
      <NuxtLink to="/demonlist"
        >Весь лист <AppIcon name="chevron" :size="16"
      /></NuxtLink>
    </header>
    <div v-if="featured" class="podium-body">
      <div
        v-for="level in levels.slice(0, 3)"
        :key="level.id"
        class="podium-slot"
        :class="{ winner: level === featured }"
      >
        <NuxtLink :to="'/levels/' + level.id" class="podium-level">
          <div class="frame">
            <LevelArtwork :level="level" :eager="level === featured" />
          </div>
          <div class="podium-caption">
            <div class="title-line">
              <span class="place">#{{ level.localRank }}</span>
              <h3>{{ level.name }}</h3>
            </div>
            <div class="byline">
              <span>{{ level.creator || "Автор не указан" }}</span>
              <span v-if="level.globalRank"
                ><AppIcon name="globe" :size="15" /> #{{ level.globalRank }} в
                мире</span
              >
            </div>
            <VictorLines :rows="victors[level.id] ?? []" />
          </div>
        </NuxtLink>
        <div class="editor">
          <EntityEditButton
            resource="levels"
            :entity-id="level.id"
            :label="'Редактировать уровень ' + level.name"
            compact
          />
        </div>
      </div>
    </div>
    <p v-else class="muted">В листе пока нет уровней.</p>
  </section>
</template>
<style scoped lang="scss">
.podium-body {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px 22px;
}
.podium-slot {
  position: relative;
  min-width: 0;
}
.editor {
  position: absolute;
  right: 9px;
  top: 9px;
}
.frame {
  overflow: hidden;
  border-radius: 8px;
  background: var(--art-bg);
  aspect-ratio: 16/9;
}
.frame :deep(img) {
  transition: scale 0.35s ease;
}
.podium-level:hover .frame :deep(img) {
  scale: 1.04;
}
.podium-caption {
  padding-top: 12px;
}
.title-line,
.byline,
.byline span {
  display: flex;
  align-items: center;
  gap: 10px;
}
.title-line {
  align-items: baseline;
}
.title-line h3 {
  margin: 0;
  font-size: clamp(17px, 1.52vw, 22px);
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.16;
  overflow-wrap: anywhere;
}
.place {
  font-weight: 600;
  color: var(--muted);
  font-size: 18px;
  letter-spacing: -0.04em;
}
.byline {
  gap: 4px 16px;
  flex-wrap: wrap;
  margin: 5px 0;
  font-size: 13px;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.byline span {
  gap: 5px;
}
.winner {
  grid-column: 1/-1;
}
.winner .podium-level {
  display: flex;
  align-items: end;
  isolation: isolate;
  position: relative;
  min-height: clamp(220px, 19vw, 286px);
  overflow: hidden;
  border-radius: 10px;
  color: white;
  background: #091828;
}
.winner .frame,
.winner .frame::after {
  position: absolute;
  inset: 0;
  aspect-ratio: auto;
  z-index: -1;
}
.winner .frame :deep(.artwork) {
  aspect-ratio: auto;
}
.winner .frame::after {
  content: "";
  z-index: 1;
  background:
    linear-gradient(
      0deg,
      #030d1bf5,
      rgba(5, 15, 28, 0.55) 42%,
      transparent 86%
    ),
    linear-gradient(90deg, rgba(5, 13, 22, 0.55), transparent 90%);
}
.winner .podium-caption {
  padding: 24px;
  width: 100%;
}
.winner h3,
.winner .place {
  font-size: clamp(28px, 3vw, 42px);
  line-height: 1.08;
  letter-spacing: -0.03em;
}
.winner .place {
  color: #f4c27e;
}
.winner .byline {
  color: #e2e8ef;
  font-size: 14px;
}
.winner :deep(.victor-line) {
  color: #ccd7e2;
  display: inline-flex;
  margin: 4px 18px 0 0;
}
.winner :deep(.victor-line b) {
  color: white;
}
.winner :deep(.victor-line.verified-name b) {
  color: #90edb9;
}
@media (min-width: 950px) {
  .podium-body {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }
  .podium-slot:not(.winner) {
    padding-block: 15px;
  }
  .podium-slot:not(.winner) + .podium-slot {
    border-top: 1px solid var(--line);
  }
  .podium-slot:not(.winner) .podium-level {
    display: grid;
    grid-template-columns: minmax(110px, 25%) 1fr;
    gap: 20px;
    align-items: center;
  }
  .podium-slot:not(.winner) .podium-caption {
    padding: 0;
  }
  .podium-slot:not(.winner) :deep(.victor-line) {
    display: inline-flex;
    margin-right: 12px;
  }
}
@media (max-width: 600px) {
  .podium-body {
    gap: 14px;
  }
  .winner .podium-caption {
    padding: 16px;
  }
  .byline {
    font-size: 12px;
  }
  .title-line {
    gap: 6px;
    flex-wrap: wrap;
  }
  .place {
    font-size: 15px;
  }
  .podium-caption :deep(.victor-line) {
    font-size: 12px;
  }
}
</style>
