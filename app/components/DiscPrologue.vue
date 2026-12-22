<script setup lang="ts">
import type { Level } from "#shared/types/domain";
import type { Victor } from "#shared/utils/victors";
import { wrap } from "~/lib/pressing/layout";
import { edition } from "~/lib/pressing/labels";

const props = defineProps<{
  levels: Level[];
  victors: (id: number) => Victor[];
}>();
const levels = toRef(props, "levels");
const remembered = useState<number>("home-disc", () => 0);
const index = computed(() =>
  Math.max(
    0,
    levels.value.findIndex((l) => l.id === remembered.value),
  ),
);
const level = computed(() => levels.value[index.value]!);
const inspecting = ref(false);
const open = ref(false);
const details = ref<HTMLButtonElement>();

const { canvas, ready, flat, preparing } = useDiscRack(
  levels,
  () => ({
    index: index.value,
    inspect: inspecting.value,
    open: open.value,
    shelf: false,
  }),
  (l) => props.victors(l.id),
  { select, view, close, toggle, follow },
  true,
);
const page = computed(() => "/levels/" + level.value.id);
const collectionUrl = computed(() =>
  inspecting.value
    ? "/disc?mode=wave&case=" + level.value.id
    : "/disc?mode=wave&rank=" + level.value.localRank,
);
const nearestLevels = computed(() => {
  const size = levels.value.length;
  const before = Math.min(3, Math.floor((size - 1) / 2));
  return Array.from({ length: Math.min(size, 7) }, (_, slot) => {
    const offset = slot - before;
    const i = wrap(index.value + offset, size);
    const item = levels.value[i]!;
    const label = edition(item);
    return {
      i,
      item,
      offset,
      style: {
        "--offset": offset,
        "--depth": Math.abs(offset),
        "--print": label.color,
      },
    };
  });
});

function select(i: number) {
  const next = levels.value[wrap(i, levels.value.length)];
  if (next) remembered.value = next.id;
}
function step(n: number) {
  select(index.value + n);
}
function follow(i: number) {
  if (i === index.value) navigateTo(page.value);
  else select(i);
}
function view(i: number) {
  if (i !== index.value) return select(i);
  if (flat.value) return navigateTo("/disc?mode=wave&case=" + level.value.id);
  if (!ready.value) return;
  if (inspecting.value) return toggle();
  inspecting.value = true;
  details.value?.focus({ preventScroll: true });
}
function toggle() {
  open.value = !open.value;
  details.value?.focus({ preventScroll: true });
}
function close() {
  if (inspecting.value) details.value?.focus({ preventScroll: true });
  open.value = false;
  inspecting.value = false;
}
function keys(e: KeyboardEvent) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
  if (e.key === "Escape" && inspecting.value) {
    if (open.value) toggle();
    else close();
  } else if (
    !inspecting.value &&
    (e.key === "ArrowLeft" || e.key === "ArrowRight")
  ) {
    step(e.key === "ArrowLeft" ? -1 : 1);
  } else return;
  e.preventDefault();
}
watch(flat, (value) => {
  if (value) close();
});
watch(levels, close);
</script>
<template>
  <section
    class="record-hero"
    :class="{ inspecting, ready, flat }"
    aria-labelledby="home-title"
    tabindex="-1"
    @keydown="keys"
  >
    <h1 id="home-title">Демонлист <span>Петербурга</span></h1>
    <div class="wave-stage" :aria-busy="preparing">
      <canvas ref="canvas" v-show="!flat" aria-hidden="true" />
      <div v-if="!ready && !flat" class="prelude" role="status">
        <AppIcon name="disc" :size="51" />
        <span class="sr-only">Готовим коллекцию дисков</span>
      </div>
      <div v-if="flat" class="print-run">
        <button
          v-for="copy in nearestLevels"
          :key="copy.item.id"
          class="bare print"
          :style="copy.style"
          :aria-label="copy.item.name + ', место ' + copy.item.localRank"
          @click="view(copy.i)"
        >
          <DiscPrint :level="copy.item" />
          <b>#{{ String(copy.item.localRank).padStart(3, "0") }}</b>
        </button>
      </div>
    </div>
    <div class="liner wrap">
      <p>Рейтинг уровней Geometry Dash для игроков Петербурга и Ленобласти</p>
      <div class="now" role="group" aria-label="Диски демонлиста">
        <button
          v-if="!inspecting"
          class="puck back"
          aria-label="Предыдущий диск"
          @click="step(-1)"
        >
          <AppIcon name="back" :size="21" />
        </button>
        <button
          v-else
          class="puck back"
          aria-label="Вернуться к волне"
          title="Вернуться к волне"
          @click="close"
        >
          <AppIcon name="back" :size="21" />
        </button>
        <div class="caption">
          <div aria-live="polite" aria-atomic="true">
            <NuxtLink
              :key="level.id"
              :to="page"
              class="track"
              :title="level.name + ' · ' + level.creator"
            >
              <span class="sr-only">Место {{ level.localRank }}. </span>
              <span class="name">{{ level.name }}</span>
              <AppIcon name="diagonal" :size="17" />
            </NuxtLink>
          </div>
          <button
            v-if="!flat"
            class="bare inspect"
            ref="details"
            :aria-expanded="inspecting && open"
            :disabled="!ready"
            @click="view(index)"
          >
            <AppIcon :name="inspecting ? 'book' : 'disc'" :size="16" />
            {{
              inspecting
                ? open
                  ? "Закрыть футляр"
                  : "Открыть футляр"
                : "Рассмотреть диск"
            }}
          </button>
          <NuxtLink v-else class="inspect" :to="collectionUrl"
            ><AppIcon name="disc" :size="16" />К коллекции</NuxtLink
          >
        </div>
        <button
          v-if="!inspecting"
          class="puck next"
          aria-label="Следующий диск"
          @click="step(1)"
        >
          <AppIcon name="arrow" :size="21" />
        </button>
        <NuxtLink
          v-else
          class="puck next"
          aria-label="Развернуть диск на весь экран"
          title="На весь экран"
          :to="collectionUrl"
          ><AppIcon name="expand" :size="20"
        /></NuxtLink>
      </div>
      <div class="destinations">
        <NuxtLink to="/forecast" class="forecast"
          >Рассчитать рейтинг<AppIcon name="diagonal" :size="16"
        /></NuxtLink>
        <NuxtLink to="/demonlist" class="ts-button"
          >Открыть лист<AppIcon name="arrow" :size="20"
        /></NuxtLink>
      </div>
    </div>
  </section>
</template>
<style scoped lang="scss">
.record-hero {
  --type-size: clamp(58px, min(7.85vw, 13.3svh), 136px);
  display: grid;
  position: relative;
  grid-template-rows: auto minmax(0, 1fr) auto;
  height: clamp(562px, calc(88svh - var(--header)), 920px);
  padding-block: clamp(13px, 2.4svh, 32px) clamp(45px, 5.8svh, 85px);
}
h1 {
  justify-self: center;
  width: fit-content;
  font: 750 var(--type-size)/0.98 var(--display);
  text-align: center;
  letter-spacing: -0.064em;
  white-space: nowrap;
  animation: impression 0.75s var(--ease) backwards;
}
@keyframes impression {
  from {
    opacity: 0;
    transform: translateY(0.12em);
    filter: blur(7px);
  }
}
.wave-stage {
  position: relative;
  width: 100%;
  max-width: 2450px;
  margin: calc(var(--type-size) * -0.214) auto -0.9svh;
}
.wave-stage::before {
  content: "";
  pointer-events: none;
  position: absolute;
  inset: auto 8% 2%;
  height: 15%;
  background: radial-gradient(
    closest-side at 50% 50%,
    rgb(var(--umber) / 0.18),
    transparent 90%
  );
  transform: skewY(2.6deg);
  opacity: 0;
  transition:
    opacity 0.6s var(--ease),
    scale 0.8s var(--ease);
}
.ready .wave-stage::before,
.flat .wave-stage::before {
  opacity: 1;
}
.inspecting .wave-stage::before {
  scale: 0.5 1;
}
canvas {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  cursor: grab;
  touch-action: pan-y pinch-zoom;
  user-select: none;
  mask-image: linear-gradient(
    to right,
    transparent,
    #000 5%,
    #000 95%,
    transparent
  );
}
.record-hero:not(.ready) canvas {
  opacity: 0;
  pointer-events: none;
}
.prelude {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  color: var(--muted);
  opacity: 0;
  animation: prepare 0.5s 0.24s both var(--ease);
  svg {
    stroke-width: 0.7;
  }
}
@keyframes prepare {
  to {
    opacity: 0.7;
  }
}
.liner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) min(31vw, 412px) minmax(0, 1fr);
  align-items: center;
  gap: 20px;
}
.liner p {
  max-width: 21em;
  font-size: clamp(15px, 1.21vw, 18px);
  line-height: 1.37;
  letter-spacing: -0.023em;
  color: color-mix(in srgb, var(--text) 80%, transparent);
  text-wrap: balance;
}
.now {
  min-width: 0;
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr) 44px;
  align-items: center;
  column-gap: clamp(8px, 1.3vw, 24px);
}
.puck {
  background: var(--glass);
  box-shadow: var(--glint), var(--lift);
  svg {
    transition: translate 0.35s var(--spring);
  }
  &:hover {
    background: var(--surface);
    box-shadow: var(--glint), var(--shadow);
  }
}
.back:hover svg {
  translate: -2px 0;
}
.next:hover svg {
  translate: 2px 0;
}
.caption {
  text-align: center;
  grid-column: 2;
  min-width: 0;
  line-height: 1;
}
.track {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: clamp(22px, 1.95vw, 32px);
  font-weight: 680;
  letter-spacing: -0.05em;
  line-height: 1.2;
  max-width: 100%;
  animation: label 0.31s var(--ease) backwards;
  .name {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  svg {
    transition: translate 0.33s var(--spring);
  }
  &:hover svg {
    translate: 2px -2px;
  }
}
@keyframes label {
  from {
    opacity: 0.3;
    translate: 0 3px;
  }
}
.inspect,
.forecast {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  min-height: 32px;
  font-weight: 550;
  letter-spacing: -0.022em;
  white-space: nowrap;
}
.inspect {
  color: var(--muted);
  margin: 1px auto -6px;
  font-size: 14px;
}
.destinations {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: clamp(14px, 1.85vw, 34px);
}
.forecast {
  min-height: 44px;
}
.ts-button {
  white-space: nowrap;
  padding-inline: 21px;
  gap: 18px;
  height: 53px;
  font-size: 16px;
  border-radius: 99px;
  svg {
    transition: translate 0.38s var(--spring);
  }
  &:hover svg {
    translate: 3px 0;
  }
}
.track:hover,
.forecast:hover,
.inspect:hover {
  color: var(--accent);
}
:root[data-design="sails"] {
  .record-hero h1 {
    transform: rotate(-2.2deg);
  }
  @media (min-width: 761px) {
    .wave-stage {
      margin-top: calc(var(--type-size) * -0.07);
    }
  }
  h1 span {
    display: inline-block;
  }
}
:root[data-theme="light"],
:root[data-design="sails"] {
  h1 span {
    color: var(--accent);
  }
  .ts-button {
    background-color: var(--accent);
    color: var(--on-accent);
  }
  .ts-button:hover {
    background-color: color-mix(in srgb, var(--accent), var(--text) 12%);
  }
}
:root[data-theme="dark"] .wave-stage::before {
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0.52), transparent);
}
.print-run {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  overflow: clip;
  perspective: 1000px;
}
.print {
  --side: min(52vw, 28svh, 412px);
  height: var(--side);
  aspect-ratio: 1.1;
  grid-area: 1/1;
  z-index: calc(10 - var(--depth));
  border-radius: 5px;
  background: var(--glass);
  box-shadow:
    var(--floating),
    var(--glint),
    inset 0 0 0 3px #8883;
  transform: translate(calc(var(--offset) * 50%), calc(var(--offset) * 5%))
    rotate(calc(var(--offset) * 11deg - 4deg))
    rotateY(calc(var(--depth) * 9deg + 15deg));
  .disc-print {
    position: absolute;
    inset: 3% 3% 3% auto;
  }
  b {
    position: absolute;
    top: 99%;
    left: 18%;
    padding: 6% 3% 9%;
    background: color-mix(in srgb, var(--print), black 26%);
    color: white;
    text-shadow: 0 1px 3px #000b;
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 86%, 0 100%);
  }
}
@media (max-width: 1360px) {
  .liner {
    grid-template-columns: 1fr minmax(304px, 34vw) 1fr;
  }
  .destinations {
    flex-direction: column-reverse;
    align-items: flex-end;
    gap: 4px;
  }
  .forecast {
    min-height: 32px;
    font-size: 14px;
  }
  .ts-button {
    height: 46px;
  }
  .record-hero {
    height: clamp(545px, calc(88svh - var(--header)), min(850px, 84vw));
  }
}
@media (max-width: 760px) {
  .record-hero {
    --type-size: clamp(40px, min(14.2vw, 8svh), 75px);
    height: clamp(535px, calc(89svh - var(--header)), 847px);
    grid-template-rows: auto auto 1fr auto auto;
    padding-block: clamp(9px, 1.9svh, 22px) clamp(37px, 5.6svh, 62px);
  }
  h1 {
    line-height: 0.91;
  }
  h1 span {
    display: block;
  }
  :root[data-design="sails"] h1 span {
    display: block;
  }
  .liner {
    display: contents;
  }
  .liner p {
    grid-row: 2;
    max-width: min(86vw, 22em);
    margin: clamp(12px, 2svh, 22px) auto 0;
    text-align: center;
    line-height: 1.35;
  }
  .wave-stage {
    grid-row: 3;
    margin: -0.8svh 0 0.45svh;
  }
  .now,
  .destinations {
    width: min(90vw, 366px);
    margin-inline: auto;
    position: relative;
  }
  .destinations {
    flex-direction: row-reverse;
    justify-content: center;
    align-items: center;
    margin-top: clamp(20px, 3.8svh, 38px);
    gap: clamp(12px, 5vw, 25px);
  }
  .ts-button {
    gap: 10px;
    font-size: 15px;
    padding-inline: 16px;
    height: 48px;
  }
  .forecast {
    min-height: 44px;
    font-size: 14px;
    gap: 4px;
  }
  .track {
    font-size: clamp(23px, 6.1vw, 30px);
  }
}
@media (max-width: 365px) {
  .ts-button,
  .forecast {
    font-size: 13px;
    gap: 5px;
  }
  .ts-button {
    padding-inline: 13px;
  }
  .destinations {
    gap: 13px;
  }
}
</style>
