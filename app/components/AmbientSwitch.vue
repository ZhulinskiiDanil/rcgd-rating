<script setup lang="ts">
import { createRiver } from "~/lib/river";

const { playful } = useDesign();
const enabled = useState("river-enabled", () => false);
const volume = useState("river-volume", () => 0.46);
const error = ref(false);
let ctx: AudioContext | undefined;
let sound: ReturnType<typeof createRiver> | undefined;
let sequence: ReturnType<typeof setInterval> | undefined,
  sleepTimer: ReturnType<typeof setTimeout> | undefined;
let broadcast: BroadcastChannel | undefined;
function hideTab() {
  clearInterval(sequence);
  clearTimeout(sleepTimer);
  if (!ctx) return;
  sound?.volume(0, 0.35);
  sleepTimer = setTimeout(() => ctx?.suspend().catch(() => {}), 440);
}
async function play() {
  try {
    clearTimeout(sleepTimer);
    clearInterval(sequence);
    error.value = false;
    if (!ctx) ctx = new AudioContext();
    await ctx.resume();
    if (!enabled.value || !ctx) return;
    sound ||= createRiver(ctx);
    sound.arrange(playful.value);
    sound.volume(volume.value, 1.15);
    sequence = setInterval(() => sound?.arrange(playful.value), 4500);
  } catch {
    enabled.value = false;
    error.value = true;
  }
}
function toggle() {
  enabled.value = !enabled.value;
  if (enabled.value) {
    broadcast?.postMessage("listening");
    void play();
  } else hideTab();
}
function visibility() {
  if (!enabled.value) return;
  if (document.hidden) hideTab();
  else void play();
}
function silence() {
  if (!enabled.value) return;
  enabled.value = false;
  hideTab();
}
watch(volume, (level) => {
  if (enabled.value && !document.hidden) sound?.volume(level, 0.13);
});
onMounted(() => {
  if (typeof BroadcastChannel === "function") {
    broadcast = new BroadcastChannel("spb-ambience");
    broadcast.onmessage = silence;
  }
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("spb-open-video", silence);
  window.addEventListener("pagehide", hideTab);
  window.addEventListener("pageshow", visibility);
});
onBeforeUnmount(() => {
  enabled.value = false;
  clearInterval(sequence);
  clearTimeout(sleepTimer);
  document.removeEventListener("visibilitychange", visibility);
  window.removeEventListener("spb-open-video", silence);
  window.removeEventListener("pagehide", hideTab);
  window.removeEventListener("pageshow", visibility);
  broadcast?.close();
  if (ctx) void ctx.close().catch(() => {});
  ctx = undefined;
});
</script>
<template>
  <div class="sound">
    <button
      class="bare listening"
      type="button"
      aria-label="Звуки Невы"
      :aria-pressed="enabled"
      @click="toggle"
    >
      <span class="meter" aria-hidden="true">
        <i v-for="i in 5" :key="i" :style="{ '--bar': i }" />
      </span>
    </button>
    <span
      class="tooltip"
      :role="error ? 'alert' : 'tooltip'"
      :class="{ error }"
    >
      {{
        error
          ? "Не удалось включить звук"
          : enabled
            ? "Выключить звуки Невы"
            : "Включить звуки Невы"
      }}
    </span>
  </div>
</template>
<style scoped lang="scss">
.sound {
  display: grid;
  place-items: center;
  position: relative;
}
.listening {
  height: 42px;
  width: 42px;
  border-radius: 50%;
  color: var(--text);
  transition: background 0.3s;
}
.listening:hover {
  background: color-mix(in srgb, var(--surface) 44%, transparent);
}
.listening[aria-pressed="true"] {
  color: var(--accent);
  background: var(--glass);
  box-shadow: var(--lift), var(--glint);
}
.meter {
  height: 24px;
  display: inline-flex;
  align-items: center;
  gap: 2.5px;
}
i {
  display: block;
  width: 2.25px;
  height: 7px;
  transform-origin: center;
  border-radius: 5px;
  background: currentColor;
}
i:nth-child(2) {
  height: 13px;
}
i:nth-child(3) {
  height: 19px;
}
i:nth-child(4) {
  height: 11px;
}
i:nth-child(5) {
  height: 6px;
}
[aria-pressed="true"] i {
  height: 19px;
  animation: beat calc(0.52s + var(--bar) * 0.083s) calc(var(--bar) * -0.57s)
    ease-in-out infinite alternate;
}
@keyframes beat {
  from {
    transform: scaleY(0.26);
  }
  to {
    transform: scaleY(1);
  }
}
.tooltip {
  pointer-events: none;
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  font-size: 13px;
  white-space: nowrap;
  line-height: 1.26;
  padding: 10px 14px;
  opacity: 0;
  translate: -50% -5px;
  transition:
    opacity 0.16s,
    translate 0.22s;
  box-shadow: var(--floating);
  background: var(--ink);
  color: var(--on-ink);
  border-radius: 13px;
}
.listening:focus-visible + .tooltip,
.tooltip.error {
  opacity: 1;
  translate: -50% 0;
}
@media (hover: hover) {
  .listening:hover + .tooltip {
    opacity: 1;
    translate: -50% 0;
    transition-delay: 0.35s;
  }
}
@media (max-width: 740px) {
  .listening {
    width: 37px;
    height: 38px;
  }
  .meter {
    scale: 0.88;
  }
  .tooltip {
    left: 60px;
  }
}
@media (max-width: 375px) {
  .listening {
    width: 33px;
  }
}
</style>
