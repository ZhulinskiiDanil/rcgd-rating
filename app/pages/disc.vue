<script setup lang="ts">
import { levelVictors } from "#shared/utils/victors";
import { edition } from "~/lib/pressing/labels";
import { wrap } from "~/lib/pressing/layout";
import type { mountRack } from "~/lib/pressing/rack";
const { data, error, refresh } = await useCatalog();
const route = useRoute();
const router = useRouter();
const dark = inject<Readonly<Ref<boolean>>>("spb-dark", ref(false));
const levels = computed(
  () =>
    data.value?.levels
      .filter(
        (l) =>
          l.localRank &&
          !l.deletedAt &&
          !l.listExcluded &&
          !l.equivalentToId &&
          (l.status === "main" || l.status === "extended"),
      )
      .sort((a, b) => a.localRank! - b.localRank!) ?? [],
);
const count = computed(() => levels.value.length);
const last = useState("disc-position", () => 0);
const preferred = Number(route.query.rank);
const shelf = useState("shelf-mode", () => false);
if (route.query.mode === "shelf" || route.query.mode === "wave")
  shelf.value = route.query.mode === "shelf";
const index = ref(
  Math.max(
    0,
    levels.value.findIndex((l) =>
      preferred ? l.localRank === preferred : l.id === last.value,
    ),
  ),
);
const inspecting = computed(() =>
  levels.value.some((l) => l.id === Number(route.query.case)),
);
const open = ref(false);
const chosen = computed(() => levels.value[index.value]);
const label = computed(() => chosen.value && edition(chosen.value));
const faces = computed(() =>
  chosen.value && data.value ? levelVictors(data.value, chosen.value.id) : [],
);
const duration = computed(() => {
  const n = chosen.value?.length;
  return n ? Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") : "";
});
const canvas = ref<HTMLCanvasElement>();
const preparing = ref(true);
const heading = ref<HTMLHeadingElement>();
let titleResize: ResizeObserver | undefined;
// Reserve a single line for every title and measure the actual font, including uppercase and wide letters.
function fitTitle() {
  const line = heading.value;
  const text = line?.querySelector("a");
  if (!line || !text || !line.clientWidth) return;
  text.style.fontSize = "";
  const width = text.offsetWidth;
  if (width > line.clientWidth)
    text.style.fontSize =
      Math.floor((line.clientWidth / width) * 995) / 1000 + "em";
}
watch(
  heading,
  (line, old) => {
    if (old) titleResize?.unobserve(old);
    if (line) titleResize?.observe(line);
    fitTitle();
  },
  { flush: "post" },
);
const ready = ref(false),
  flat = ref(false);
const prefs = computed(() => ({
  index: index.value,
  shelf: shelf.value,
  inspect: inspecting.value,
  open: open.value,
  night: dark.value,
}));
let rack: ReturnType<typeof mountRack>;
let mounting = 0;
let openedHere = false;
const caseButton = ref<HTMLButtonElement>(),
  lidButton = ref<HTMLButtonElement>();
useSeoMeta({
  title: () =>
    (inspecting.value ? chosen.value?.name + " · " : "") +
    "Коллекция дисков — СПб Демонлист",
  description:
    "Уровни демонлиста Санкт-Петербурга в коллекции дисков с петербургскими гравюрами.",
});

const ticks = computed(() => {
  const n = count.value;
  return Array.from({ length: n }, (_, k) => {
    const d = (k / Math.max(1, n - 1) - 0.5) * 2;
    const label = k === 0 || k === n - 1 || (k + 1) % 25 === 0;
    return {
      d,
      k,
      label: label ? String(k + 1) : "",
      major: (k + 1) % 5 === 0,
    };
  });
});

let syncTimer = 0;
function saveChoice() {
  if (!import.meta.client) return;
  clearTimeout(syncTimer);
  syncTimer = window.setTimeout(() => {
    if (inspecting.value || !chosen.value || route.path !== "/disc") return;
    const rank = String(chosen.value.localRank),
      mode = shelf.value ? "shelf" : "wave";
    if (rank !== route.query.rank || mode !== route.query.mode)
      void router.replace({ query: { ...route.query, rank, mode } });
  }, 245);
}
function select(i: number) {
  if (!count.value) return;
  index.value = wrap(i, count.value);
  last.value = levels.value[index.value]!.id;
  if (!inspecting.value) saveChoice();
}
function step(n: number) {
  select(index.value + n);
}
function setShelf(mode: boolean) {
  shelf.value = mode;
  saveChoice();
}
const toggle = () => {
  open.value = !open.value;
};
async function view(i = index.value) {
  select(i);
  if (!chosen.value) return;
  clearTimeout(syncTimer);
  openedHere = true;
  await router.push({
    query: { ...route.query, rank: undefined, case: String(chosen.value.id) },
  });
}
function close() {
  if (openedHere) router.back();
  else
    router.replace({
      query: {
        ...route.query,
        rank: String(chosen.value!.localRank),
        case: undefined,
      },
    });
  openedHere = false;
}
watch(
  () => route.query.case,
  (id) => {
    const i = levels.value.findIndex((l) => l.id === Number(id));
    if (i !== -1) select(i);
    else if (id === undefined && import.meta.client && ready.value)
      saveChoice();
    open.value = false;
    if (import.meta.client)
      nextTick(() => {
        (i < 0 ? caseButton : lidButton).value?.focus({ preventScroll: true });
      });
  },
  { immediate: true },
);
watch(prefs, (next) => rack?.update(next), { flush: "post" });
watch(levels, () => {
  index.value = Math.max(
    0,
    levels.value.findIndex(
      (l) => l.id === (Number(route.query.case) || last.value),
    ),
  );
  if (import.meta.client) nextTick(start);
});
function unavailable() {
  rack?.destroy();
  rack = undefined;
  preparing.value = false;
  ready.value = false;
  flat.value = true;
}
async function start() {
  const id = ++mounting;
  rack?.destroy();
  rack = undefined;
  ready.value = false;
  preparing.value = true;
  if (!canvas.value || !count.value) return;
  try {
    const { mountRack } = await import("~/lib/pressing/rack");
    if (id !== mounting || !canvas.value) return;
    rack = mountRack(
      canvas.value,
      levels.value,
      (l) => (data.value ? levelVictors(data.value, l.id) : []),
      prefs.value,
      {
        select,
        view,
        toggle,
        close,
        follow: (i) => {
          const level = levels.value[i];
          if (i === index.value && level) navigateTo("/levels/" + level.id);
          else select(i);
        },
        busy: (value) => {
          preparing.value = value;
        },
        ready: () => {
          ready.value = true;
          flat.value = false;
        },
        lost: unavailable,
      },
    );
    if (!rack) unavailable();
  } catch (e) {
    if (import.meta.dev) console.warn(e);
    unavailable();
  }
}
function keys(e: KeyboardEvent) {
  if (
    e.defaultPrevented ||
    e.metaKey ||
    e.altKey ||
    e.ctrlKey ||
    document.querySelector("dialog[open],.masthead [aria-expanded=true]")
  )
    return;
  if (
    e.target instanceof HTMLElement &&
    e.target.matches("input,textarea,select,[contenteditable=true]")
  )
    return;
  if (e.key === "Escape") {
    if (open.value) open.value = false;
    else if (inspecting.value) close();
    else navigateTo("/");
    return;
  }
  if (inspecting.value) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    step(e.key === "ArrowLeft" ? -1 : 1);
    e.preventDefault();
  } else if (e.key === "Home" || e.key === "End") {
    select(e.key === "Home" ? 0 : count.value - 1);
    e.preventDefault();
  } else if (
    e.key === "Enter" &&
    !(e.target instanceof Element && e.target.closest("button,a"))
  ) {
    view();
    e.preventDefault();
  }
}
onMounted(() => {
  titleResize = new ResizeObserver(fitTitle);
  if (heading.value) titleResize.observe(heading.value);
  document.fonts.ready.then(fitTitle);
  fitTitle();
  start();
  window.addEventListener("keydown", keys);
});
onBeforeUnmount(() => {
  clearTimeout(syncTimer);
  titleResize?.disconnect();
  mounting++;
  rack?.destroy();
  window.removeEventListener("keydown", keys);
});
</script>
<template>
  <section
    v-if="chosen && label"
    class="vinyl grain"
    :class="{ flat, inspecting, ready }"
    aria-label="Коллекция дисков"
    :style="{ '--label': label.color }"
  >
    <div class="theatre" :aria-busy="preparing">
      <canvas v-show="!flat" ref="canvas" aria-hidden="true" />
      <div v-if="!ready && !flat" class="proof" role="status">
        <svg
          viewBox="0 0 94 94"
          fill="none"
          stroke="currentColor"
          aria-hidden="true"
        >
          <circle cx="47" cy="47" r="44" />
          <circle cx="47" cy="47" r="8" />
          <circle cx="47" cy="47" r="12" opacity=".34" />
          <path
            d="M47 8a39 39 0 0 1 36 24M47 86a39 39 0 0 1-36-24"
            stroke-width="2"
          /></svg
        ><span>{{ inspecting ? "Готовим диск" : "Готовим коллекцию" }}</span>
      </div>
      <div v-if="flat" class="plain" :class="{ expanded: inspecting && open }">
        <div v-if="inspecting && open" class="sleeve">
          <b>{{ chosen.name }}</b
          ><span>Прохождения · {{ faces.length }}</span>
          <NuxtLink
            v-for="p in faces.slice(0, 5)"
            :key="p.playerId"
            :to="'/players/' + p.playerId"
            >{{ p.name }}</NuxtLink
          >
        </div>
        <button
          class="bare print"
          :aria-label="inspecting ? 'Повернуть крышку' : 'Рассмотреть диск'"
          @click="inspecting ? toggle() : view()"
        >
          <span class="spine" aria-hidden="true"
            >#{{ String(chosen.localRank).padStart(3, "0") }} &nbsp; / &nbsp;
            {{ chosen.name }}</span
          >
          <i
            aria-hidden="true"
            :style="{
              '--plate': label.run < 18 ? 'url(' + label.src + ')' : 'none',
              '--cut':
                (label.tile % 3) * 50 +
                '% ' +
                Math.floor(label.tile / 3) * 50 +
                '%',
            }"
          >
            <LevelArtwork :level="chosen" eager />
          </i>
        </button>
      </div>
    </div>
    <div class="toolbar" v-if="!inspecting">
      <NuxtLink
        class="index"
        :to="
          chosen.status === 'extended'
            ? '/demonlist?list=extended'
            : '/demonlist'
        "
        ><AppIcon name="list" :size="17" />Весь лист</NuxtLink
      >
      <div v-if="!flat" class="switch" role="group" aria-label="Раскладка">
        <button class="bare" :aria-pressed="!shelf" @click="setShelf(false)">
          <AppIcon name="wave" :size="18" />Волна
        </button>
        <button class="bare" :aria-pressed="shelf" @click="setShelf(true)">
          <AppIcon name="shelf" :size="17" />Полка
        </button>
      </div>
    </div>
    <div class="toolbar" v-else>
      <button class="bare index" @click="close">
        <AppIcon name="back" :size="17" />К коллекции
      </button>
      <button v-if="!flat" class="bare index" @click="rack?.reset()">
        <AppIcon name="replay" :size="17" />Сбросить ракурс
      </button>
    </div>

    <div class="lower">
      <div v-if="!inspecting" class="ruler">
        <div
          v-for="tick in ticks"
          :key="tick.d"
          aria-hidden="true"
          class="tick"
          :class="{
            here: tick.k === index,
            major: tick.major,
            progress: tick.k < index,
          }"
          :style="{ '--distance': tick.d }"
        >
          <i /><span v-if="tick.label">{{ tick.label }}</span>
        </div>
        <input
          type="range"
          min="1"
          :max="count"
          :value="index + 1"
          aria-label="Место в демонлисте"
          :aria-valuetext="chosen.name + ', место ' + chosen.localRank"
          @input="select(Number(($event.target as HTMLInputElement).value) - 1)"
        />
      </div>
      <div v-else class="action-hint">
        <span v-if="!flat">Потяни, чтобы повернуть</span>
        <button
          class="bare index"
          ref="lidButton"
          :aria-expanded="open"
          @click="toggle"
        >
          <AppIcon name="book" :size="16" />{{
            open ? "Закрыть футляр" : "Открыть футляр"
          }}
        </button>
      </div>
      <div class="description">
        <div class="identity" aria-live="polite" aria-atomic="true">
          <div class="data">
            <span class="rank"
              >#{{ chosen.localRank }} <span>/ {{ count }}</span></span
            >
            <strong v-if="chosen.creator">{{ chosen.creator }}</strong>
            <span v-if="duration">{{ duration }}</span>
          </div>
          <h1 ref="heading" :key="chosen.id">
            <NuxtLink :to="'/levels/' + chosen.id">{{ chosen.name }}</NuxtLink>
          </h1>
        </div>
        <div class="credits" v-if="faces.length">
          <span
            >{{ faces[0]?.isVerifier ? "Верификация" : "Прошли" }} ·
            {{ faces.length }}</span
          >
          <div>
            <NuxtLink
              v-for="p in faces.slice(0, 3)"
              :key="p.playerId"
              :to="'/players/' + p.playerId"
              >{{ p.name }}</NuxtLink
            ><NuxtLink v-if="faces.length > 3" :to="'/levels/' + chosen.id"
              >+{{ faces.length - 3 }}</NuxtLink
            >
          </div>
        </div>
        <div v-else-if="chosen.listPercent" class="credits">
          <span>Порог зачёта</span><strong>{{ chosen.listPercent }}%</strong>
        </div>
        <div class="arrows">
          <button
            v-if="!inspecting"
            ref="caseButton"
            class="bare inspect"
            @click="view()"
          >
            <AppIcon name="disc" :size="18" />Рассмотреть
          </button>
          <button
            v-if="!inspecting"
            class="bare dir"
            aria-label="Предыдущий уровень"
            @click="step(-1)"
          >
            <AppIcon name="back" />
          </button>
          <button
            v-if="!inspecting"
            class="bare dir"
            aria-label="Следующий уровень"
            @click="step(1)"
          >
            <AppIcon name="arrow" />
          </button>
          <NuxtLink class="explore" :to="'/levels/' + chosen.id"
            >{{ inspecting ? "К уровню" : "Об уровне"
            }}<AppIcon name="diagonal" :size="18"
          /></NuxtLink>
        </div>
      </div>
      <div v-if="flat && open" class="sr-only">
        {{ faces.map((v) => v.name).join(", ") }}
      </div>
    </div>
  </section>
  <div v-else class="empty-state wrap">
    <p>{{ error ? "Не удалось загрузить список" : "Коллекция пока пуста" }}</p>
    <button v-if="error" class="button" @click="refresh()">
      Загрузить ещё раз
    </button>
  </div>
</template>
<style scoped lang="scss">
.vinyl {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-rows: 1fr auto;
  min-height: max(635px, 100svh);
  height: 100dvh;
  --pad: var(--gutter);
  --quiet: color-mix(in srgb, var(--text) 66%, transparent);
  --paper: #f6f4ee;
  --shade: #302d23;
  color: #1e1e1d;
  background:
    radial-gradient(ellipse at 63% 28%, #fffdf9 12%, transparent 71%),
    linear-gradient(125deg, #edeae2, #f8f6f1 69%, #eeeae1);
  &::after {
    z-index: -1;
    opacity: 0.058;
  }
}
:root[data-theme="dark"] .vinyl {
  --paper: #101011;
  --shade: #000;
  color: #f1f0eb;
  background: radial-gradient(
    ellipse at 61% 40%,
    #1d1d1e 0%,
    #111112 58%,
    #0b0b0c 96%
  );
}
.theatre {
  position: absolute;
  inset: calc(var(--header) * 0.71) 0 clamp(136px, 17svh, 200px);
}
.theatre:before {
  content: "";
  position: absolute;
  inset: auto 11% 1%;
  height: 13%;
  background: radial-gradient(closest-side, var(--shade), transparent);
  filter: blur(19px);
  opacity: 0.165;
  transform: skewY(3deg);
  pointer-events: none;
}
.inspecting .theatre:before {
  inset-inline: 30%;
}
canvas {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  touch-action: none;
  cursor: grab;
  mask-image: linear-gradient(
    to right,
    transparent,
    #000 6%,
    #000 94%,
    transparent
  );
}
.vinyl:not(.ready) canvas {
  opacity: 0;
  pointer-events: none;
}
.proof {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 15px;
  font-size: 14px;
  font-weight: 555;
  color: var(--quiet);
  pointer-events: none;
  svg {
    width: 63px;
    height: 63px;
    opacity: 0.73;
  }
}
.toolbar {
  position: absolute;
  top: calc(var(--header) + 10px);
  inset-inline: var(--pad);
  display: flex;
  align-items: center;
  justify-content: space-between;
  pointer-events: none;
  & > * {
    pointer-events: auto;
  }
}
.index,
.switch,
.switch button,
.arrows,
.data,
.arrows > * {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 15px;
  font-weight: 595;
  letter-spacing: -0.02em;
}
.index,
.switch button {
  height: 40px;
}
.switch {
  gap: 20px;
}
.switch button {
  color: var(--quiet);
  position: relative;
}
.switch button[aria-pressed="true"] {
  color: inherit;
}
.switch button[aria-pressed="true"]::after {
  content: "";
  position: absolute;
  inset: auto 0 0;
  border-bottom: 1px solid currentColor;
}
.switch button:hover,
.index:hover,
.credits a:hover,
.identity a:hover {
  color: var(--accent);
}
.lower {
  grid-row: 2;
  position: relative;
  pointer-events: none;
  align-self: end;
}
.lower > * {
  pointer-events: auto;
}
.ruler,
.action-hint {
  position: relative;
  height: 66px;
  margin: auto;
  width: min(760px, 68%);
}
.ruler {
  font-size: 12px;
  font-weight: 595;
  font-variant-numeric: tabular-nums;
}
.tick {
  position: absolute;
  left: calc(50% + 50% * var(--distance));
  bottom: 18px;
  width: 1px;
  translate: -50% calc(-15px * var(--distance) * var(--distance));
  rotate: calc(var(--distance) * -5deg);
  background: color-mix(in srgb, currentColor 24%, transparent);
  height: 6px;
  pointer-events: none;
  span {
    position: absolute;
    bottom: calc(100% + 5px);
    left: 50%;
    translate: -50%;
    line-height: 1;
    color: var(--quiet);
  }
  &.major {
    height: 9px;
  }
  &:has(span) {
    height: 13px;
    background: var(--quiet);
  }
  &.progress {
    background: color-mix(in srgb, currentColor 57%, transparent);
  }
  &.here {
    height: 15px;
    color: var(--signal);
    background: var(--signal);
    font-weight: 735;
    width: 2px;
  }
  &.here span {
    color: inherit;
  }
  &.here::after {
    content: "";
    position: absolute;
    top: calc(100% + 4px);
    left: 50%;
    translate: -50% 0;
    width: 5px;
    height: 5px;
    border-radius: 100%;
    background: var(--signal);
  }
}
.ruler input {
  width: calc(100% + 16px);
  height: 100%;
  cursor: ew-resize;
  opacity: 0;
  position: absolute;
  inset: 0 -8px;
  margin: 0;
  padding: 0;
}
.ruler:has(input:focus-visible) {
  outline: 1px solid color-mix(in srgb, var(--accent) 45%, transparent);
  outline-offset: 3px;
  border-radius: 9px;
}
.action-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  color: var(--quiet);
  font-size: 14px;
}
.action-hint .index {
  color: var(--text);
}
.description {
  display: grid;
  grid-template-columns: minmax(0, 1.52fr) minmax(140px, 0.69fr) auto;
  gap: 22px;
  align-items: end;
  padding: 7px var(--pad) max(29px, env(safe-area-inset-bottom), 3.7svh);
}
.data {
  height: 1.36em;
  gap: clamp(12px, 1.45vw, 22px);
  font-size: clamp(14px, 1vw, 17px);
  font-variant-numeric: tabular-nums;
}
.data strong {
  font-weight: 655;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.rank {
  white-space: nowrap;
}
.data > span:last-child:not(:first-child),
.rank span,
.credits span {
  color: var(--quiet);
  font-weight: 545;
}
.identity {
  min-width: 0;
}
.identity h1 {
  display: flex;
  align-items: center;
  block-size: 1.04em;
  min-width: 0;
  a {
    display: block;
    width: max-content;
    max-width: none;
    flex: none;
    white-space: nowrap;
    letter-spacing: -0.064em;
  }
  margin-left: -0.04em;
  margin-top: 8px;
  letter-spacing: -0.064em;
  line-height: 1.04;
  font-size: clamp(53px, 5.48vw, 122px);
  font-weight: 665;
  @media (prefers-reduced-motion: no-preference) {
    animation: unfold 0.44s var(--ease) both;
  }
}
@keyframes unfold {
  from {
    transform: translateY(0.12em);
    opacity: 0.2;
    filter: blur(5px);
  }
}
.credits {
  align-self: end;
  min-height: 0;
  max-height: 4.3em;
  overflow: hidden;
  margin-bottom: 7px;
  font-size: clamp(14px, 1.08vw, 18px);
  font-weight: 660;
  line-height: 1.42;
  letter-spacing: -0.019em;
  overflow-wrap: anywhere;
}
.credits > span {
  display: block;
  font-size: 0.92em;
  margin-bottom: 5px;
}
.credits a + a::before {
  content: ", ";
  color: var(--muted);
}
.arrows {
  padding-bottom: 5px;
}
.arrows .dir,
.explore,
.arrows .inspect {
  height: 46px;
  padding: 0 18px;
  justify-content: center;
  border-radius: 28px;
  transition:
    background 0.3s,
    box-shadow 0.3s,
    translate 0.25s var(--ease);
  &:hover {
    translate: 0 -2px;
    box-shadow: var(--lift);
  }
}
.arrows .dir {
  width: 46px;
  padding: 0;
  background: color-mix(in srgb, currentColor 6%, transparent);
  box-shadow: inset 0 0 0 1px var(--line);
}
.arrows .dir:hover,
.arrows .inspect:hover {
  background: var(--surface);
}
.explore {
  color: var(--paper);
  background: var(--text);
  margin-left: 7px;
}
.explore svg {
  transition: translate 0.24s var(--ease);
}
.explore:hover svg {
  translate: 2px -2px;
}
.plain {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  --dim: min(47svh, 69vw);
  &.expanded {
    --dim: min(44svh, 42vw);
  }
  .sleeve {
    width: var(--dim);
    height: var(--dim);
    background: var(--paper);
    box-shadow: var(--shadow);
    padding: 4%;
    display: flex;
    flex-direction: column;
    justify-content: center;
    font-size: clamp(12px, 1.5vw, 25px);
    overflow-wrap: anywhere;
    line-height: 1.23;
  }
  .sleeve span {
    margin-bottom: 4%;
  }
  .print {
    aspect-ratio: 1.1;
    width: calc(var(--dim) * 1.1);
    background: var(--glass);
    position: relative;
    overflow: hidden;
    border-radius: calc(var(--dim) * 0.023);
    display: grid;
    grid-template: minmax(0, 1fr) / 8% minmax(0, 1fr);
    gap: 0;
    place-items: center;
    box-shadow:
      inset 0 0 0 2px #ffffff57,
      inset 0 0 0 4px #655d5327,
      inset 0 0 13px #13171a23,
      var(--floating);
    .spine {
      writing-mode: vertical-rl;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      letter-spacing: -0.03em;
      background: color-mix(in srgb, var(--label) 39%, var(--surface));
      height: 98%;
      width: 81%;
      padding-block: calc(var(--dim) * 0.009);
      padding-inline: 6%;
      font-size: calc(var(--dim) * 0.043);
      font-weight: 725;
      box-shadow:
        inset 0 1px 3px #0001,
        1px 0 #0001;
    }
    i {
      position: relative;
      display: block;
      width: 93%;
      aspect-ratio: 1;
      overflow: hidden;
      border-radius: 50%;
      isolation: isolate;
      mask-image: radial-gradient(circle, #0000 11%, black 11.6%);
      &::before,
      &::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        pointer-events: none;
      }
      &::before {
        background: var(--plate) var(--cut) / 300% 300%;
        z-index: 1;
      }
      &::after {
        z-index: 2;
        box-shadow:
          inset 0 0 0 2px #6b7779aa,
          inset 0 0 0 4px #f4fcffaa;
        background:
          radial-gradient(
            circle,
            #252527a1 13%,
            #aeb4b6 13.8%,
            #3736368a 15%,
            transparent 15.6%
          ),
          conic-gradient(
            from -0.22turn,
            transparent,
            #fffbcd29,
            transparent 25%,
            #e0fffc33,
            transparent 63%,
            #d0edff20,
            transparent
          );
      }
    }
    :deep(.level-artwork) {
      position: absolute;
      inset: 0;
    }
  }
}
@media (min-width: 821px) {
  .toolbar {
    top: calc(var(--header) - 6px);
    z-index: 3;
  }
  .vinyl:not(.inspecting) .toolbar {
    position: relative;
    grid-row: 2;
    grid-column: 1;
    align-self: start;
    inset: auto;
    margin: 9px var(--pad) 0;
  }
  .lower {
    grid-column: 1;
  }
  .ruler {
    width: min(52%, 780px);
  }

  .theatre {
    inset: calc(var(--header) * 0.67) 0
      clamp(193px, calc(129px + 5.48vw + 3.7svh), 306px);
  }
  .theatre:before {
    bottom: -3%;
  }
  .description {
    padding-top: 10px;
  }
}
@media (min-width: 1650px) {
  .vinyl {
    --pad: 3vw;
  }
}
@media (max-width: 1180px) {
  .description {
    grid-template-columns: 1fr auto;
    gap: 15px;
  }
  .credits {
    display: none;
  }
  .arrows .inspect {
    padding: 0 10px;
  }
  .identity h1 {
    font-size: 5.7vw;
  }
}
@media (max-width: 820px) {
  .vinyl {
    --pad: clamp(20px, 5vw, 42px);
  }
  .theatre {
    inset: calc(var(--header) + 22px) 0 206px;
  }
  .description {
    grid-template-columns: minmax(0, 1fr);
    gap: 18px;
    padding-bottom: max(24px, env(safe-area-inset-bottom));
  }
  .data {
    font-size: 15px;
  }
  .identity h1 {
    font-size: clamp(43px, 8.35vw, 62px);
  }

  .arrows .inspect {
    padding: 0;
    margin-right: auto;
  }
  .arrows .explore {
    margin-left: 4px;
  }
  .toolbar {
    top: var(--header);
  }
  .arrows {
    gap: 7px;
    padding: 0;
  }
  .switch {
    gap: 15px;
  }
  .switch button,
  .index,
  .arrows > * {
    font-size: 14px;
    gap: 5px;
  }
  .ruler,
  .action-hint {
    width: 100%;
    height: 56px;
  }
  .ruler {
    width: calc(100% - var(--pad) * 2 - 12px);
  }
  .tick {
    bottom: 14px;
    translate: -50% calc(-8px * var(--distance) * var(--distance));
  }
  .action-hint {
    flex-wrap: wrap;
    gap: 13px;
    font-size: 13px;
  }
}
@media (max-width: 430px) {
  .theatre {
    inset: calc(var(--header) + 30px) 0 195px;
  }
  .arrows .dir {
    width: 42px;
    height: 42px;
  }
  .arrows .explore {
    height: 42px;
    padding: 0 12px;
  }
  .arrows .inspect svg {
    display: none;
  }
  .toolbar .index,
  .toolbar button {
    font-size: 13px;
  }
  .tick:nth-child(odd):not(.here):not(.major):not(:has(span)) {
    display: none;
  }
}
@media (max-width: 368px) {
  .vinyl {
    --pad: 14px;
  }
  .arrows .dir {
    width: 39px;
    height: 39px;
  }
  .arrows > * {
    font-size: 13px;
  }
  .arrows .explore {
    margin: 0;
    padding: 0 10px;
  }
  .switch {
    gap: 11px;
  }
  .action-hint span {
    display: none;
  }
}
@media (max-height: 650px) and (min-width: 821px) {
  .vinyl {
    min-height: 520px;
  }
  .toolbar {
    top: calc(var(--header) - 5px);
  }
  .theatre {
    inset: 45px 0 96px;
  }
  .description {
    padding-block: 0 18px;
  }
  .identity h1 {
    font-size: clamp(35px, 4vw, 50px);
  }
  .ruler,
  .action-hint {
    height: 55px;
  }
}
</style>
