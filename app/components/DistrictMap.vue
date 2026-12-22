<script setup lang="ts">
import type { RankedDistrict } from "#shared/types/domain";
import {
  DISTRICT_MAP_MAX_ZOOM,
  useDistrictMapViewport,
  type MapBounds,
} from "../composables/useDistrictMapViewport";

type Bounds = MapBounds;
interface MapFeature {
  osmId: number;
  name: string;
  sourceName: string;
  region: "spb" | "lo";
  bounds: Bounds;
  path: string;
}
interface MapData {
  viewBox: Bounds;
  cityBounds: Bounds;
  timestamp: string;
  features: MapFeature[];
}
const props = defineProps<{
  districts: RankedDistrict[];
  focusDistrictId?: number;
  staticView?: boolean;
}>();
const emit = defineEmits<{ select: [districtId: number] }>();
const selectId = useId();
const { data, error, refresh } = await useFetch<MapData>(
  "/geo/districts.json",
  {
    key: `district-geometry-shoreline-${selectId}`,
    server: false,
    getCachedData: (key, nuxtApp) =>
      nuxtApp.isHydrating ? nuxtApp.payload.data[key] : undefined,
  },
);
const svg = ref<SVGSVGElement | null>(null);
const selectedId = ref<number | null>(null);
const hoveredId = ref<number | null>(null);
const dragging = ref(false);
let pointer: {
  id: number;
  x: number;
  y: number;
  initial: Bounds;
  factor: number;
  moved: boolean;
  feature: number | null;
} | null = null;

function normalizedName(value: string) {
  return value
    .toLocaleLowerCase("ru")
    .replace(/ё/g, "е")
    .replace(/ (район|муниципальный округ|городской округ)$/, "")
    .trim();
}
const mapped = computed(() =>
  (data.value?.features ?? []).map((feature) => ({
    ...feature,
    district: props.districts.find(
      (district) =>
        district.region === feature.region &&
        normalizedName(district.name) === normalizedName(feature.name),
    ),
  })),
);
const focusedFeature = computed(() =>
  props.focusDistrictId === undefined
    ? undefined
    : mapped.value.find(
        (feature) => feature.district?.id === props.focusDistrictId,
      ),
);
const { view, setView, fit, reset } = useDistrictMapViewport(
  computed(() => data.value?.viewBox),
  computed(() => focusedFeature.value?.bounds),
);
watch(
  focusedFeature,
  (feature) => {
    if (feature) selectedId.value = feature.osmId;
  },
  { immediate: true },
);
const selected = computed(() =>
  mapped.value.find((feature) => feature.osmId === selectedId.value),
);
const hovered = computed(() =>
  mapped.value.find((feature) => feature.osmId === hoveredId.value),
);
const district = computed(() => selected.value?.district);
const legacyCount = computed(() => district.value?.legacyCompletionCount ?? 0);
const hasProfile = computed(
  () =>
    !!district.value && district.value.completionCount + legacyCount.value > 0,
);
const completedDistricts = computed(
  () => props.districts.filter((item) => item.completionCount > 0).length,
);
const featured = computed(() =>
  mapped.value
    .filter(
      (area) =>
        area.district?.rank != null && area.district.completionCount > 0,
    )
    .sort((a, b) => a.district!.rank! - b.district!.rank!)
    .slice(0, 3),
);
const zoom = computed(() => (data.value?.viewBox[2] ?? 1000) / view.value[2]);
const regionName = (region: "spb" | "lo") =>
  region === "spb" ? "Санкт-Петербург" : "Ленинградская область";
const score = (value: number) =>
  value.toLocaleString("ru-RU", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

function zoomAt(factor: number) {
  if (props.staticView) return;
  const [x, y, width, height] = view.value;
  const nextWidth = Math.min(
    data.value?.viewBox[2] ?? 1000,
    Math.max(
      (data.value?.viewBox[2] ?? 1000) / DISTRICT_MAP_MAX_ZOOM,
      width / factor,
    ),
  );
  const ratio = nextWidth / width;
  setView([
    x + (width * (1 - ratio)) / 2,
    y + (height * (1 - ratio)) / 2,
    nextWidth,
    height * ratio,
  ]);
}
function choose(id: number | null, focus = false) {
  if (props.staticView) return;
  selectedId.value = id;
  const feature = mapped.value.find((item) => item.osmId === id);
  if (feature?.district) emit("select", feature.district.id);
  if (focus && feature) fit(feature.bounds);
}
const districtOptions = computed(() => [
  { value: null, label: "Все районы", icon: "map" },
  ...(["spb", "lo"] as const).flatMap((region) =>
    mapped.value
      .filter((f) => f.region === region)
      .map((f) => ({
        label: f.name,
        value: f.osmId,
        group: regionName(region),
        hint: f.district?.rank ? "#" + f.district.rank : "",
      })),
  ),
]);
function pointerDown(event: PointerEvent) {
  if (props.staticView || event.button !== 0 || pointer || !svg.value) return;
  const rectangle = svg.value.getBoundingClientRect();
  const target =
    event.target instanceof Element
      ? event.target.closest("[data-district]")
      : null;
  pointer = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    initial: [...view.value],
    factor: Math.max(
      view.value[2] / rectangle.width,
      view.value[3] / rectangle.height,
    ),
    moved: false,
    feature: target ? Number(target.getAttribute("data-district")) : null,
  };
  svg.value.setPointerCapture(event.pointerId);
}
function pointerMove(event: PointerEvent) {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x,
    dy = event.clientY - pointer.y;
  if (Math.hypot(dx, dy) > 4) {
    pointer.moved = true;
    dragging.value = true;
  }
  if (pointer.moved)
    setView([
      pointer.initial[0] - dx * pointer.factor,
      pointer.initial[1] - dy * pointer.factor,
      pointer.initial[2],
      pointer.initial[3],
    ]);
}
function pointerUp(event: PointerEvent) {
  if (!pointer || pointer.id !== event.pointerId) return;
  const previous = pointer;
  pointer = null;
  dragging.value = false;
  if (svg.value?.hasPointerCapture(event.pointerId))
    svg.value.releasePointerCapture(event.pointerId);
  if (!previous.moved && previous.feature !== null) choose(previous.feature);
}
function pointerCancel() {
  pointer = null;
  dragging.value = false;
}
function wheel(event: WheelEvent) {
  if (props.staticView || (!event.ctrlKey && !event.metaKey)) return;
  event.preventDefault();
  zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15);
}
function keyboard(event: KeyboardEvent) {
  if (props.staticView) return;
  const [x, y, width, height] = view.value;
  const movements: Record<string, Bounds> = {
    ArrowLeft: [x - width / 8, y, width, height],
    ArrowRight: [x + width / 8, y, width, height],
    ArrowUp: [x, y - height / 8, width, height],
    ArrowDown: [x, y + height / 8, width, height],
  };
  const movement = movements[event.key];
  if (movement) {
    event.preventDefault();
    setView(movement);
  } else if (["+", "="].includes(event.key)) {
    event.preventDefault();
    zoomAt(1.4);
  } else if (["-", "−"].includes(event.key)) {
    event.preventDefault();
    zoomAt(1 / 1.4);
  } else if (event.key === "Home") {
    event.preventDefault();
    reset();
  }
}
</script>

<template>
  <section
    class="district-map"
    :class="{ 'static-map': staticView }"
    aria-label="Карта районов Санкт-Петербурга и Ленинградской области"
  >
    <div v-if="!error && !data" class="map-pending" role="status">
      Загружаем карту районов…
    </div>
    <div v-else-if="error" class="map-error" role="alert">
      <p>Не удалось загрузить границы районов.</p>
      <button v-if="!staticView" type="button" @click="refresh()">
        Попробовать снова
      </button>
    </div>
    <div v-else-if="data" class="map-layout">
      <div class="map-canvas">
        <div v-if="!staticView" class="map-controls">
          <div>
            <button type="button" @click="reset">Весь регион</button
            ><button type="button" @click="fit(data.cityBounds)">
              Петербург
            </button>
          </div>
          <div class="zoom-controls">
            <button
              type="button"
              aria-label="Уменьшить масштаб карты"
              :disabled="zoom <= 1"
              @click="zoomAt(1 / 1.4)"
            >
              −</button
            ><span>{{ zoom.toFixed(1) }}×</span
            ><button
              type="button"
              aria-label="Увеличить масштаб карты"
              :disabled="zoom >= DISTRICT_MAP_MAX_ZOOM"
              @click="zoomAt(1.4)"
            >
              +
            </button>
          </div>
        </div>
        <svg
          ref="svg"
          :viewBox="view.join(' ')"
          :class="{ dragging }"
          :role="staticView ? 'img' : 'group'"
          :aria-label="
            staticView
              ? `Расположение района ${focusedFeature?.name ?? ''}`
              : 'Интерактивная карта. Стрелки перемещают карту, плюс и минус меняют масштаб, Home показывает весь регион.'
          "
          :tabindex="staticView ? undefined : 0"
          @pointerdown="pointerDown"
          @pointermove="pointerMove"
          @pointerup="pointerUp"
          @pointercancel="pointerCancel"
          @lostpointercapture="pointerCancel"
          @wheel="wheel"
          @keydown="keyboard"
          @pointerleave="hoveredId = null"
        >
          <path
            v-for="feature in mapped"
            :key="feature.osmId"
            :d="feature.path"
            :data-district="feature.osmId"
            :class="[
              'district-shape',
              feature.region,
              {
                populated: (feature.district?.completionCount ?? 0) > 0,
                selected: selectedId === feature.osmId,
              },
            ]"
            fill-rule="evenodd"
            vector-effect="non-scaling-stroke"
            :role="staticView ? undefined : 'button'"
            :tabindex="staticView ? undefined : 0"
            :aria-pressed="
              staticView ? undefined : selectedId === feature.osmId
            "
            :aria-label="`${feature.name}, ${regionName(feature.region)}. ${feature.district?.completionCount || 0} пройденных уровней в топ-150.`"
            @pointerenter="hoveredId = feature.osmId"
            @focus="hoveredId = feature.osmId"
            @blur="hoveredId = null"
            @keydown.enter.prevent.stop="choose(feature.osmId)"
            @keydown.space.prevent.stop="choose(feature.osmId)"
          >
            <title>{{ feature.name }} · {{ regionName(feature.region) }}</title>
          </path>
        </svg>
        <div v-if="!staticView" class="map-caption" aria-hidden="true">
          <strong v-if="hovered">{{ hovered.name }}</strong
          ><span v-else>Выберите район</span
          ><span>Масштаб меняется с Ctrl и прокруткой</span>
        </div>
        <div v-if="!staticView" class="map-legend">
          <span><i class="populated"></i>Есть прохождения в топ-150</span
          ><span><i></i>Нет прохождений в топ-150</span>
        </div>
      </div>
      <aside v-if="!staticView" class="map-sidebar">
        <label :for="selectId">Выбрать район</label>
        <ChoiceMenu
          :id="selectId"
          label="Выбрать район"
          search="Поиск района"
          :model-value="selectedId"
          :options="districtOptions"
          @update:model-value="choose($event, true)"
        />
        <div v-if="selected" class="district-info" aria-live="polite">
          <p class="region-label">{{ regionName(selected.region) }}</p>
          <h3>{{ selected.name }}</h3>
          <template v-if="district">
            <div v-if="district.completionCount > 0" class="district-score">
              <strong>{{ score(district.score) }}</strong
              ><span v-if="district.rank"
                >#{{ district.rank }} в рейтинге районов</span
              >
            </div>
            <p v-else class="empty-district">
              {{
                legacyCount
                  ? "Нет прохождений в текущем топ-150"
                  : "Нет прохождений"
              }}
            </p>
            <dl>
              <div>
                <dt>Игроков</dt>
                <dd>{{ district.playerCount }}</dd>
              </div>
              <div>
                <dt>Пройденных уровней</dt>
                <dd>
                  {{ district.completionCount + legacyCount }}
                  <DistrictCompletionCounts :district="district" />
                </dd>
              </div>
            </dl>
            <NuxtLink
              v-if="hasProfile"
              :to="`/districts/${district.id}`"
              class="district-link ts-button"
              >Открыть район<AppIcon name="arrow" :size="18"
            /></NuxtLink>
          </template>
          <p v-else class="empty-district">
            Для этой территории пока нет данных рейтинга.
          </p>
          <button
            type="button"
            class="focus-district"
            @click="fit(selected.bounds)"
          >
            Приблизить район
          </button>
        </div>
        <div v-else class="map-invitation">
          <h3>Лидеры на карте</h3>
          <p>
            В рейтинге {{ completedDistricts }} из
            {{ districts.length }} районов.
          </p>
          <button
            v-for="area in featured"
            :key="area.osmId"
            class="spot bare"
            @click="choose(area.osmId, true)"
          >
            <span class="rank">#{{ area.district?.rank }}</span
            >{{ area.name }}<AppIcon name="diagonal" :size="16" />
          </button>
          <p v-if="!featured.length">Выберите район на карте или в списке.</p>
        </div>
      </aside>
    </div>
    <p class="map-attribution">
      Границы районов по данным
      <a
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noopener noreferrer"
        >© OpenStreetMap contributors</a
      >,
      <a
        href="https://opendatacommons.org/licenses/odbl/1-0/"
        target="_blank"
        rel="noopener noreferrer"
        >ODbL</a
      >.
      <a v-if="!staticView" href="/geo/districts.json" download>Данные карты</a>
    </p>
  </section>
</template>

<style scoped lang="scss">
.district-map {
  --land: color-mix(in srgb, var(--signal) 53%, var(--surface));
  --sea: color-mix(in srgb, var(--water) 12%, var(--surface));
  --empty-district: color-mix(in srgb, var(--muted) 24%, var(--surface));
}
.map-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) clamp(300px, 28vw, 370px);
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow), var(--glint);
  padding: 10px;
}
.map-canvas {
  min-width: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  border-radius: calc(var(--radius) - 6px);
  background:
    radial-gradient(
      ellipse at 87% 1%,
      color-mix(in srgb, var(--water) 10%, transparent),
      transparent 50%
    ),
    var(--sea);
  box-shadow: inset 0 1px 3px rgb(var(--umber) / 0.035);
  overflow: hidden;
}
.map-controls,
.map-controls > div,
.map-caption,
.map-legend,
.map-legend span,
.spot,
dl div {
  display: flex;
  align-items: center;
}
.map-controls {
  padding: 14px;
  justify-content: space-between;
  gap: 12px;
  > div {
    gap: 7px;
  }
  button {
    min-height: 39px;
    padding: 8px 14px;
    font-size: 14px;
    background: var(--surface);
    box-shadow: var(--lift), var(--glint);
  }
  button:hover {
    color: var(--accent);
  }
  .zoom-controls {
    button {
      font: 500 24px/1 var(--numeric);
      width: 40px;
      padding: 0;
      border-radius: 50%;
    }
    span {
      font-size: 13px;
      width: 40px;
      text-align: center;
      color: var(--muted);
    }
  }
}
.map-canvas > svg {
  width: 100%;
  height: clamp(332px, 33vw, 456px);
  flex: 1;
  display: block;
  touch-action: none;
  cursor: grab;
  outline-offset: -3px;
  filter: drop-shadow(0 3px 1px rgb(var(--umber) / 0.08))
    drop-shadow(0 12px 14px rgb(var(--umber) / 0.07));
  &.dragging {
    cursor: grabbing;
  }
}
.district-shape {
  stroke: var(--surface);
  stroke-width: 1.55px;
  fill: var(--empty-district);
  outline: none;
  cursor: pointer;
  transition: fill 0.19s;
  &.spb {
    stroke-width: 1px;
  }
  &.populated {
    fill: var(--land);
  }
  &:hover,
  &:focus-visible {
    fill: var(--signal);
  }
  &:focus-visible {
    stroke: var(--text);
    stroke-width: 2px;
  }
  &.selected {
    fill: var(--accent);
    stroke: var(--text);
    stroke-width: 1.9px;
  }
}
.map-caption,
.map-legend {
  font-size: 13px;
  color: var(--muted);
  gap: 10px;
  justify-content: space-between;
  padding: 10px 19px;
}
.map-caption strong {
  color: var(--text);
}
.map-legend {
  justify-content: start;
  padding: 0 19px 16px;
  gap: 8px 23px;
  flex-wrap: wrap;
  span {
    gap: 6px;
    color: var(--text);
  }
  i {
    display: block;
    border-radius: 4px;
    width: 13px;
    height: 13px;
    background: var(--empty-district);
    box-shadow: 0 0 0 1px var(--surface);
  }
  .populated {
    background: var(--land);
  }
}
.map-sidebar {
  padding: clamp(18px, 2vw, 32px);
  min-width: 0;
  align-self: start;
  label {
    margin-bottom: 7px;
  }
  .region-label {
    font-size: 14px;
    color: var(--muted);
    margin: 0 0 5px;
  }
  h3 {
    font-size: clamp(24px, 2.1vw, 31px);
  }
}
.map-invitation,
.district-info {
  margin-top: 42px;
  animation: focus-in 0.42s var(--ease);
}
.map-invitation {
  p {
    margin: 10px 0 19px;
    font-size: 15px;
    color: var(--muted);
  }
}
.spot {
  padding: 15px 0;
  width: 100%;
  gap: 16px;
  justify-content: start;
  text-align: left;
  border-top: 1px solid var(--line);
  font-size: 16px;
  .rank {
    color: var(--accent);
  }
  svg {
    margin-left: auto;
    color: var(--muted);
  }
  &:hover {
    color: var(--accent);
  }
}
.district-score,
.empty-district {
  margin-top: 14px;
  font-size: 14px;
  color: var(--muted);
}
.district-score strong {
  display: block;
  color: var(--accent);
  font: 665 38px/1.2 var(--numeric);
  letter-spacing: -0.055em;
}
dl {
  margin-block: 18px;
  font-size: 14px;
  div {
    justify-content: space-between;
    border-top: 1px solid var(--line);
    padding-block: 11px;
    gap: 12px;
    align-items: start;
  }
  dt {
    color: var(--muted);
  }
  dd {
    font-weight: 620;
    text-align: right;
  }
}
.district-link,
.focus-district {
  width: 100%;
  margin-top: 7px;
  font-size: 14px;
}
.map-attribution {
  font-size: 12px;
  color: var(--muted);
  margin-top: 13px;
  a {
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-color: var(--line);
  }
  a:hover {
    color: var(--accent);
  }
}
.map-pending,
.map-error {
  display: grid;
  place-items: center;
  min-height: 350px;
  background: var(--sea);
  border-radius: var(--radius);
}
.static-map {
  .map-layout {
    grid-template-columns: 1fr;
    padding: 0;
    box-shadow: none;
  }
  .map-canvas > svg {
    height: clamp(228px, 24vw, 360px);
    touch-action: auto;
    cursor: default;
  }
  .district-shape {
    pointer-events: none;
    cursor: default;
  }
  .map-attribution {
    font-size: 11px;
  }
}
:root[data-design="sails"] .district-map:not(.static-map) {
  .map-layout {
    grid-template-columns: clamp(290px, 28vw, 360px) minmax(0, 1fr);
  }
  .map-sidebar {
    order: -1;
  }
}
@media (max-width: 980px) {
  .map-layout,
  :root[data-design="sails"] .district-map:not(.static-map) .map-layout {
    grid-template-columns: 1fr;
  }
  :root[data-design="sails"] .district-map:not(.static-map) .map-sidebar {
    order: initial;
  }
  .map-sidebar {
    display: grid;
    grid-template-columns: 1fr 1.4fr;
    grid-template-rows: auto 1fr;
    gap: 6px 24px;
    padding-top: 23px;
  }
  .map-sidebar label,
  .map-sidebar .choice {
    grid-column: 1;
    align-self: start;
  }
  .map-invitation,
  .district-info {
    margin: 0;
    grid-area: 1/2/3/3;
  }
}
@media (max-width: 650px) {
  .map-layout {
    padding: 7px;
  }
  .map-controls {
    align-items: center;
    gap: 10px;
    padding: 11px 8px;
    flex-wrap: wrap;
    > div {
      gap: 4px;
    }
    button {
      padding: 8px 9px;
      font-size: 12px;
    }
    .zoom-controls {
      margin-left: auto;
      button {
        width: 34px;
        min-height: 34px;
        font-size: 21px;
      }
      span {
        width: 30px;
        font-size: 11px;
      }
    }
  }
  .map-canvas > svg {
    height: clamp(240px, 72vw, 330px);
  }
  .map-caption {
    padding: 7px 12px 0;
    span:last-child {
      display: none;
    }
  }
  .map-legend {
    padding: 8px 12px 14px;
    font-size: 12px;
  }
  .map-sidebar {
    display: block;
    padding: 18px 10px 10px;
  }
  .map-invitation,
  .district-info {
    margin-top: 22px;
  }
  .map-invitation p {
    margin-block: 6px 10px;
  }
  .spot {
    padding-block: 12px;
    font-size: 15px;
  }
  .map-attribution {
    font-size: 11px;
  }
}
</style>
