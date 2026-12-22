<script setup lang="ts">
import type { Choice } from "~/types/choice";
defineProps<{ item: Choice }>();
</script>
<template>
  <span
    v-if="item.level || item.avatar !== undefined || item.icon"
    class="visual"
    aria-hidden="true"
  >
    <LevelArtwork v-if="item.level" :level="item.level" />
    <UserAvatar
      v-else-if="item.avatar !== undefined"
      :name="item.label"
      :url="item.avatar"
    />
    <AppIcon v-else-if="item.icon" :name="item.icon" :size="18" />
  </span>
</template>
<style scoped lang="scss">
.visual {
  display: inline-grid;
  flex: none;
  place-items: center;
  color: var(--accent);
  line-height: 1;
}
.level-artwork {
  width: var(--cover-width, 60px);
  height: auto;
  aspect-ratio: 16/9;
  overflow: hidden;
  border-radius: 8px;
  box-shadow: var(--lift);
}
.visual img {
  width: var(--photo, 32px);
  height: var(--photo, 32px);
}
</style>
