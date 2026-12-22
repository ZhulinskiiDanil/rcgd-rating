<script setup lang="ts">
import type { Level } from "#shared/types/domain";
import { edition } from "~/lib/pressing/labels";
const props = defineProps<{ level: Level }>();
const art = computed(() => edition(props.level));
</script>
<template>
  <span
    class="disc-print"
    aria-hidden="true"
    :style="{
      '--plate': 'url(' + art.src + ')',
      '--cut': (art.tile % 3) * 50 + '% ' + Math.floor(art.tile / 3) * 50 + '%',
      '--focus': art.run === 0 ? '-40%' : '23%',
      '--tint': art.run < 18 ? 'transparent' : art.color + '88',
    }"
  >
    <LevelArtwork :level="level" eager />
  </span>
</template>
<style scoped>
.disc-print {
  position: relative;
  display: block;
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: 50%;
  isolation: isolate;
  background:
    linear-gradient(var(--tint), var(--tint)),
    var(--plate) var(--cut) / 300% 300%;
  mask-image: radial-gradient(circle, transparent 11%, black 11.6%);
}
.artwork {
  clip-path: polygon(87.5% 0, 100% 0, 100% 100%, 12.5% 100%);
}
.artwork :deep(img) {
  object-position: var(--focus) 50%;
}
.disc-print::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow:
    inset 0 0 0 2px #6b7779aa,
    inset 0 0 0 4px #f4fcffaa;
  background:
    radial-gradient(
      circle,
      #252527cc 15%,
      #aeb4b6 15.8%,
      #3736368a 17%,
      transparent 17.6%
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
</style>
