<script setup lang="ts">
const view = defineModel<LevelView>({ required: true });
const options = [
  { value: "tiles", label: "Плитка" },
  { value: "list", label: "Список" },
] as const;
const choose = (v: LevelView) => {
  if (view.value !== v)
    changeView(() => {
      view.value = v;
    });
};
</script>
<template>
  <div class="segmented format" role="group" aria-label="Вид уровней">
    <button
      v-for="item in options"
      :key="item.value"
      :aria-label="item.label"
      :title="item.label"
      :aria-pressed="item.value === view"
      @click="choose(item.value)"
    >
      <AppIcon :name="item.value" :size="19" /><span>{{ item.label }}</span>
    </button>
  </div>
</template>
<style scoped>
.format {
  flex-shrink: 0;
  width: max-content;
}
.format button {
  padding: 8px 13px;
}
@media (max-width: 1070px) {
  .format button {
    min-width: 40px;
    padding: 8px 10px;
  }
  .format span {
    display: none;
  }
}
</style>
