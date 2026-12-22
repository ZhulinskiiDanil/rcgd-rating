<script setup lang="ts">
import { startRelief } from "~/lib/relief/wall";
const props = defineProps<{ home: boolean; dark: boolean }>();
const route = useRoute();
const gallery = computed(() => route.path === "/engraving");
const { design, playful } = useDesign();
const canvas = ref<HTMLCanvasElement>();
const flat = ref(false);
const ready = ref(false);
const src = computed(() => "/scenes/" + design.value + "-height.webp");
let wall: ReturnType<typeof startRelief>;
let current = 0;
async function bitmap(file: string) {
  const map = new Image();
  map.decoding = "async";
  map.src = "/scenes/" + file + (file === "vermilion" ? ".svg" : ".webp");
  await map.decode();
  return map;
}
async function load() {
  const stamp = ++current;
  const study = playful.value ? "griffin" : gallery.value ? "ivory" : "petals";
  const landscape = gallery.value && !playful.value ? "petals" : design.value;
  const front = playful.value ? "brig" : "harbor";
  const names = [landscape, study].flatMap((name) => [
    name + "-low",
    name + "-high",
  ]);
  names.push("stone");
  if (props.home) names.push(front + "-low", front + "-high", "vermilion");
  try {
    const plates = await Promise.all(names.map(bitmap));
    if (stamp !== current || !wall) return;
    wall.use(plates, playful.value);
    ready.value = true;
    flat.value = false;
  } catch {
    if (stamp === current) {
      ready.value = false;
      flat.value = true;
    }
  }
}
function start() {
  if (!canvas.value) return;
  wall = startRelief(canvas.value);
  flat.value = !wall;
  wall?.theme(props.dark, props.home, gallery.value);
  if (wall) load();
}
function lost(event: Event) {
  event.preventDefault();
  current++;
  ready.value = false;
  wall?.dispose();
  wall = undefined;
  flat.value = true;
}
watch(
  [src, gallery, () => props.home],
  () => {
    if (wall) load();
  },
  { flush: "post" },
);
watch(
  () => [props.dark, props.home, gallery.value],
  () => wall?.theme(props.dark, props.home, gallery.value),
);
watch(
  canvas,
  (element) => {
    if (element && !wall) start();
  },
  { flush: "post" },
);
onBeforeUnmount(() => {
  current++;
  wall?.dispose();
});
</script>
<template>
  <div class="wall" aria-hidden="true">
    <canvas
      ref="canvas"
      :class="{ ready }"
      @webglcontextlost="lost"
      @webglcontextrestored="start"
    />
    <div
      v-if="flat"
      class="still"
      :style="{ '--carving': 'url(' + src + ')' }"
    />
  </div>
</template>
<style scoped lang="scss">
.wall {
  pointer-events: none;
  position: fixed;
  inset: 0;
  z-index: -1;
  isolation: isolate;
}
canvas,
.still {
  display: block;
  width: 100%;
  height: 100%;
}
canvas {
  opacity: 0;
  transition: opacity 1.1s var(--ease);
}
.ready {
  opacity: 1;
}
.still {
  position: absolute;
  inset: 0;
  &:before,
  &:after {
    content: "";
    position: absolute;
    inset: 0;
    mask: var(--carving) left top/cover;
    mask-mode: luminance;
    opacity: 0.11;
    background: #54351a;
  }
  &:after {
    background: white;
    translate: -2px -3px;
    opacity: 0.28;
  }
}
:root[data-theme="dark"] .still {
  &:before {
    opacity: 0.35;
    background: black;
  }
  &:after {
    opacity: 0.11;
  }
}
</style>
