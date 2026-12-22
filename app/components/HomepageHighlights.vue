<script setup lang="ts">
import type { Level } from "#shared/types/domain";
import type { RegionalFirstVictor } from "#shared/utils/victors";
const props = defineProps<{
  levels: Level[];
  victors: Record<number, RegionalFirstVictor[]>;
}>();
const { playful } = useDesign();
const cards = computed(() => props.levels.slice(0, playful.value ? 6 : 3));
const rail = ref<HTMLDivElement>();
const start = ref(true);
const end = ref(false);
function measure() {
  const el = rail.value;
  if (!el) return;
  start.value = el.scrollLeft <= 2;
  end.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 3;
}
function step(n: number) {
  const list = rail.value;
  if (!list || list.children.length < 2) return;
  const [a, b] = Array.from(list.children) as HTMLElement[];
  list.scrollBy({
    left: n * (b!.offsetLeft - a!.offsetLeft),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
let observer: ResizeObserver | undefined;
onMounted(() => {
  observer = new ResizeObserver(measure);
  if (rail.value) observer.observe(rail.value);
});
watch(cards, async () => {
  await nextTick();
  rail.value?.scrollTo(0, 0);
  measure();
});
onBeforeUnmount(() => observer?.disconnect());
</script>
<template>
  <section
    class="podium"
    :class="{ fan: playful }"
    aria-labelledby="podium-heading"
  >
    <div class="paper">
      <header class="shelf">
        <h2 id="podium-heading">Сложнейшие уровни</h2>
        <div class="shelf-actions">
          <NuxtLink to="/demonlist" class="text-link"
            >Весь лист <AppIcon name="diagonal" :size="17"
          /></NuxtLink>
          <div class="paging" v-if="playful && cards.length > 1">
            <button
              class="puck"
              :disabled="start"
              @click="step(-1)"
              aria-label="Предыдущий уровень"
            >
              <AppIcon name="back" :size="18" />
            </button>
            <button
              class="puck"
              :disabled="end"
              @click="step(1)"
              aria-label="Следующий уровень"
            >
              <AppIcon name="arrow" :size="18" />
            </button>
          </div>
        </div>
      </header>
      <div
        v-if="cards.length"
        ref="rail"
        class="covers"
        @scroll.passive="measure"
      >
        <article class="jacket" v-for="(level, i) in cards" :key="level.id">
          <NuxtLink :to="'/levels/' + level.id" class="cover-link">
            <div class="frame">
              <LevelArtwork :level="level" :eager="i < 3" />
              <span class="rank">#{{ level.localRank }}</span>
            </div>
            <div class="description">
              <h3>{{ level.name }}</h3>
              <div class="credits">
                <span>{{ level.creator || "Автор не указан" }}</span>
                <span v-if="level.globalRank" title="Global Demonlist"
                  >GDL #{{ level.globalRank }}</span
                >
              </div>
              <div class="victors" v-if="victors[level.id]?.length">
                <VictorLines :rows="victors[level.id] ?? []" />
              </div>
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
        </article>
      </div>
      <p v-else class="empty-state">В листе пока нет уровней.</p>
    </div>
    <div class="branches">
      <NuxtLink to="/demonlist" class="pass"
        ><span>Main list</span> 1–75</NuxtLink
      >
      <NuxtLink to="/demonlist?list=extended" class="pass"
        ><span>Extended list</span> 76–150</NuxtLink
      >
      <NuxtLink to="/demonlist?list=legacy" class="pass"
        ><AppIcon name="archive" :size="15" /><span>Legacy list</span></NuxtLink
      >
    </div>
  </section>
</template>
<style scoped lang="scss">
.podium {
  --pad: clamp(22px, 2.1vw, 34px);
  --edge: 32px;
}
.paper {
  position: relative;
  isolation: isolate;
}
.podium:not(.fan) .paper {
  filter: drop-shadow(0 1px 1px rgb(var(--umber) / 0.1))
    drop-shadow(0 5px 8px rgb(var(--umber) / 0.04))
    drop-shadow(0 24px 24px rgb(var(--umber) / 0.064));
}
.shelf {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 14px;
}
.shelf h2 {
  position: relative;
  border-radius: var(--edge) var(--edge) 0 0;
  background: var(--surface);
  padding: clamp(20px, 1.8vw, 30px) calc(var(--pad) * 1.25) 8px var(--pad);
  font-size: clamp(26px, 2.46vw, 37px);
  &::after {
    content: "";
    position: absolute;
    left: calc(100% - 1px);
    bottom: -1px;
    width: var(--edge);
    aspect-ratio: 1;
    background: radial-gradient(
      circle at 100% 0,
      transparent calc(100% / 1.4142 - 0.7px),
      var(--surface) calc(100% / 1.4142 + 0.3px)
    );
  }
}
.shelf-actions {
  display: flex;
  align-items: center;
  gap: 24px;
  padding-right: var(--pad);
  padding-bottom: 13px;
  font-size: 15px;
}
.shelf-actions .text-link {
  color: var(--text);
  font-size: 16px;
  white-space: nowrap;
  &:hover {
    color: var(--accent);
  }
}
.covers {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--pad);
  padding: calc(var(--pad) * 0.74) var(--pad) var(--pad);
  margin-top: -1px;
  background: var(--surface);
  border-radius: 0 var(--edge) var(--edge) var(--edge);
}
.jacket {
  position: relative;
  min-width: 0;
}
.frame {
  position: relative;
  aspect-ratio: 16/9;
  isolation: isolate;
  border-radius: calc(var(--edge) * 0.6);
  overflow: hidden;
  background: var(--art-bg);
}
.frame :deep(img) {
  transition: scale 0.64s var(--ease);
}
.rank {
  position: absolute;
  z-index: 1;
  top: 11px;
  left: 11px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  min-width: 47px;
  padding: 0 10px;
  font-size: 19px;
  font-weight: 690;
  border-radius: 12px;
  color: #fff;
  background: #1f1410a6;
  backdrop-filter: blur(14px);
  box-shadow: inset 0 1px 1px #ffffff38;
}
.jacket:first-child .rank {
  color: #361d0d;
  background: linear-gradient(134deg, #ffedbb, #ffb354);
}
.cover-link {
  display: block;
  border-radius: var(--radius-sm);
}
.cover-link:hover img,
.cover-link:hover :deep(img) {
  scale: 1.052;
}
.cover-link:hover h3 {
  color: var(--accent);
}
.description {
  padding: 17px 3px 0;
}
h3 {
  font-size: clamp(21px, 1.92vw, 28px);
  transition: color 0.25s;
  line-height: 1.08;
}
.credits {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  color: var(--muted);
  font-size: 14px;
  margin-top: 7px;
  line-height: 1.3;
  span:first-child {
    overflow-wrap: anywhere;
  }
  span:nth-child(2) {
    display: flex;
    gap: 5px;
    align-items: center;
    white-space: nowrap;
    font-size: 13px;
  }
}
.victors {
  display: flex;
  flex-direction: column;
  align-items: start;
  gap: 4px;
  margin-top: 16px;
}
.editor {
  position: absolute;
  top: 10px;
  right: 10px;
}
.branches {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: start;
  gap: 22px;
  padding-top: 45px;
  margin: 0 auto;
  width: min(78%, 710px);
  &::before,
  &::after {
    content: "";
    position: absolute;
    pointer-events: none;
  }
  &::before {
    left: 50%;
    top: 0;
    height: 45px;
    border-left: 1px solid var(--line);
  }
  &::after {
    inset: 20px 10% auto;
    height: 25px;
    border: 1px solid var(--line);
    border-bottom: 0;
    border-radius: 18px 18px 0 0;
  }
}
.pass {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--control);
  padding: 10px 15px;
  min-height: 44px;
  background: var(--surface);
  box-shadow: var(--lift), var(--glint);
  white-space: nowrap;
  color: var(--muted);
  font-size: 13px;
  transition: box-shadow 0.3s;
  span {
    color: var(--text);
    font-size: 15px;
    font-weight: 570;
  }
  &:hover {
    box-shadow: var(--shadow);
    span {
      color: var(--accent);
    }
  }
  &:nth-child(2) {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
  }
}
.paging {
  display: flex;
  gap: 8px;
}
.fan {
  --pad: clamp(18px, 2vw, 29px);
  .shelf {
    align-items: center;
    padding-top: 22px;
  }
  .shelf h2 {
    background: transparent;
    padding: 0;
    transform: rotate(-1.5deg);
    font-family: var(--display);
    font-size: clamp(25px, 2.42vw, 37px);
    letter-spacing: -0.04em;
    font-weight: var(--display-weight);
    &::after {
      display: none;
    }
  }
  .shelf-actions {
    padding: 0;
  }
  .covers {
    background: none;
    display: flex;
    align-items: stretch;
    overflow-x: auto;
    overscroll-behavior-inline: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    gap: var(--pad);
    margin-inline: calc(-1 * var(--pad));
    padding: 40px var(--pad);
    scroll-padding-inline: var(--pad);
  }
  .jacket {
    flex: none;
    width: calc((100% - 2 * var(--pad)) / 3);
    scroll-snap-align: start;
    padding: 11px 11px 18px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow), var(--glint);
    transform: rotate(-2.6deg);
    transition: transform 0.5s var(--spring);
    &:nth-child(3n + 2) {
      transform: translateY(-13px) rotate(1.45deg);
    }
    &:nth-child(3n) {
      transform: rotate(3deg);
    }
    &:hover,
    &:focus-within {
      transform: translateY(-12px) rotate(0) scale(1.022);
    }
  }
  .description {
    padding: 18px 10px 5px;
  }
  .rank {
    border-radius: 24px;
    transform: rotate(5deg);
  }
  .editor {
    top: 20px;
    right: 20px;
  }
  .branches {
    margin-top: -24px;
  }
}
@media (max-width: 970px) {
  .podium {
    --pad: 18px;
    --edge: 24px;
  }
  .pass {
    padding: 10px 14px;
    gap: 5px;
  }
  .fan .jacket {
    width: calc((100% - var(--pad)) / 2.3);
  }
}
@media (max-width: 760px) {
  .podium {
    --pad: 13px;
    --edge: 22px;
  }
  .paper {
    margin-inline: -6px;
  }
  .shelf {
    gap: 8px;
    align-items: center;
  }
  .shelf h2 {
    font-size: clamp(19px, 4.9vw, 28px);
    padding: 17px 15px 7px var(--pad);
  }
  .shelf-actions {
    padding-bottom: 0;
    padding-right: 6px;
    align-self: end;
    margin-bottom: 8px;
  }
  .shelf-actions .text-link {
    font-size: 14px;
  }
  .covers,
  .fan .covers {
    display: flex;
    align-items: stretch;
    overflow-x: auto;
    scrollbar-width: none;
    overscroll-behavior-inline: contain;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: var(--pad);
    padding-block: 14px var(--pad);
  }
  .jacket {
    flex: none;
    width: min(84%, 360px);
    scroll-snap-align: start;
  }
  .description {
    padding: 14px 5px 5px;
  }
  .credits {
    font-size: 13px;
  }
  .branches {
    width: 100%;
    padding-top: 36px;
    &::before {
      height: 36px;
    }
    &::after {
      top: 15px;
      inset-inline: 13%;
      height: 21px;
    }
  }
  .pass {
    flex-direction: column;
    gap: 1px;
    min-width: 27%;
    padding: 7px 10px;
    font-size: 12px;
    line-height: 1.36;
    min-height: 48px;
    span {
      font-size: 13px;
    }
    svg {
      width: 13px;
      height: 13px;
    }
  }
  .fan {
    .covers {
      padding-block: 32px 38px;
    }
    .jacket {
      width: min(82%, 355px);
      padding: 8px;
      border-radius: 21px;
    }
    .shelf {
      padding: 14px 6px 0;
    }
    .shelf h2 {
      font-size: clamp(17px, 4.2vw, 25px);
    }
    .shelf-actions {
      margin: 0;
      align-self: center;
    }
    .paging {
      display: none;
    }
    .branches {
      margin-top: -21px;
    }
    .description {
      padding: 15px 6px 8px;
    }
  }
}
@media (max-width: 380px) {
  .shelf h2 {
    font-size: 17px;
    padding-right: 10px;
  }
  .shelf-actions .text-link {
    font-size: 13px;
  }
  .shelf-actions svg {
    display: none;
  }
  .pass {
    padding: 7px 5px;
    span {
      font-size: 12px;
    }
  }
}
</style>
