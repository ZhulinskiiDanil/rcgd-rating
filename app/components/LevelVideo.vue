<script setup lang="ts">
import type { Level } from "#shared/types/domain";
import { videoEmbed } from "#shared/utils/video-embed";
const props = defineProps<{ level: Level; fallbackVideo?: string }>();
const playing = ref(false);
const video = computed(
  () => props.level.showcaseVideo || props.fallbackVideo || props.level.video,
);
const embed = computed(() => videoEmbed(video.value));
watch(playing, (active) => {
  if (active) window.dispatchEvent(new Event("spb-open-video"));
});
watch(video, () => (playing.value = false));
</script>
<template>
  <div class="video-frame" :class="{ playing }">
    <iframe
      v-if="playing && embed?.kind === 'iframe'"
      :src="embed.url"
      :title="`Видео уровня ${level.name}`"
      allow="
        accelerometer;
        autoplay;
        clipboard-write;
        encrypted-media;
        gyroscope;
        picture-in-picture;
        fullscreen;
      "
      referrerpolicy="strict-origin-when-cross-origin"
      allowfullscreen
    />
    <video
      v-else-if="playing && embed?.kind === 'video'"
      :src="embed.url"
      controls
      preload="metadata"
    />
    <template v-else
      ><LevelArtwork :level="level" eager /><button
        v-if="embed"
        class="play"
        @click="playing = true"
      >
        <AppIcon name="play" :size="22" /><span>Смотреть видео</span></button
      ><a
        v-else-if="level.showcaseVideo"
        :href="level.showcaseVideo"
        class="play"
        target="_blank"
        rel="noopener noreferrer"
        ><AppIcon name="play" :size="22" /><span
          >Смотреть видео<AppIcon name="external" /></span></a
    ></template>
  </div>
</template>
<style scoped lang="scss">
.video-frame {
  position: relative;
  display: grid;
  place-items: center;
  aspect-ratio: 16/9;
  overflow: hidden;
  background: var(--art-bg);
  border-radius: calc(var(--radius) - 6px);
  isolation: isolate;
}
iframe,
video {
  display: block;
  width: 100%;
  height: 100%;
  position: absolute;
  inset: 0;
  border: 0;
}
:deep(.level-artwork) {
  grid-area: 1/1;
  transition: scale 0.78s var(--ease);
}
.video-frame:has(.play:hover) :deep(.level-artwork) {
  scale: 1.04;
}
.play {
  grid-area: 1/1;
  position: relative;
  z-index: 1;
  align-self: end;
  justify-self: start;
  margin: 17px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  min-height: 44px;
  font-size: 15px;
  line-height: 1;
  font-weight: 595;
  letter-spacing: -0.02em;
  border-radius: 19px;
  padding: 12px 18px;
  color: white;
  background: rgba(29, 21, 19, 0.57);
  backdrop-filter: blur(19px) saturate(135%);
  box-shadow:
    inset 0 1px 2px #fff3,
    0 6px 24px #0001;
  transition:
    transform 0.32s var(--spring),
    background 0.25s;
  > svg {
    fill: currentColor;
  }
  &:hover {
    transform: translateY(-3px);
    background: #201c1acf;
  }
  &::after {
    content: "";
    position: absolute;
    inset: -1px;
  }
}
@media (max-width: 600px) {
  .play {
    margin: 10px;
    font-size: 13px;
    gap: 6px;
    min-height: 40px;
    padding: 9px 14px;
    border-radius: 15px;
  }
}
</style>
