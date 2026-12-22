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
/* Keep the print and mask on the same 3:4 axis as the WebGL disc. */
.disc-print .artwork {
  position: absolute;
  top: 50%;
  left: 0;
  width: 100%;
  height: 56.25%;
  transform-origin: 50% 0;
  transform: rotate(-53.130102deg) translateY(-0.9%);
  mask-image:
    linear-gradient(to bottom, transparent, black 5%),
    url("/press/dry-brush.png");
  mask-size:
    100% 100%,
    112% auto;
  mask-position:
    center,
    center 95%;
  mask-repeat: no-repeat;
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
