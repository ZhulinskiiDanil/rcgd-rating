<script setup lang="ts">
const props = defineProps<{ value: string }>();
const status = ref("");
const number = ref<HTMLElement>();
let timer: ReturnType<typeof setTimeout>;
async function copy() {
  try {
    await navigator.clipboard.writeText(props.value);
    status.value = "Скопировано";
  } catch {
    if (number.value) {
      const selection = getSelection();
      selection?.removeAllRanges();
      const range = document.createRange();
      range.selectNodeContents(number.value);
      selection?.addRange(range);
    }
    status.value = "Выделено";
  }
  clearTimeout(timer);
  timer = setTimeout(() => {
    status.value = "";
  }, 1800);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>
<template>
  <button
    class="copy bare"
    :aria-label="'Скопировать ID ' + value"
    title="Скопировать ID"
    @click="copy"
  >
    <strong ref="number" class="entity-id">{{ value }}</strong>
    <svg
      v-if="!status"
      width="17"
      height="17"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="8" y="8" width="12" height="13" rx="3" />
      <path d="M5 15H4a1 1 0 0 1-1-1V6a3 3 0 0 1 3-3h8a1 1 0 0 1 1 1v1" />
    </svg>
    <AppIcon v-else name="check" :size="17" />
    <span v-if="status" role="status">{{ status }}</span>
  </button>
</template>
<style scoped>
.copy {
  position: relative;
  font-size: inherit;
  gap: 6px;
  user-select: text;
}
.copy:hover,
.copy svg {
  color: var(--accent);
}
strong {
  font: inherit;
}
.copy span {
  position: absolute;
  background: var(--ink);
  color: var(--on-ink);
  padding: 7px 12px;
  border-radius: 12px;
  font: 550 13px var(--ui);
  bottom: calc(100% + 6px);
  left: 0;
  animation: focus-in 0.25s var(--ease);
}
</style>
