<script setup lang="ts">
import type { RegionalFirstVictor } from "#shared/utils/victors";
defineProps<{ rows: RegionalFirstVictor[] }>();
</script>
<template>
  <template v-for="row in rows" :key="row.region">
    <small
      v-for="v in row.victors"
      :key="v.playerId"
      class="victor-line"
      :class="{ 'verified-name': v.isVerifier }"
    >
      <template v-if="v.isVerifier"
        ><AppIcon name="check" :size="15" /> Верифер{{
          v.isFirstRk ? " · Первый в РК" : ""
        }}</template
      >
      <span v-else
        >Первый в
        {{ v.isFirstRk ? "РК" : row.region === "spb" ? "СПб" : "ЛО" }}</span
      >
      <b>{{ v.name }}</b>
    </small>
  </template>
</template>
<style scoped>
.victor-line {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  line-height: 1.35;
  color: var(--muted);
  flex-wrap: wrap;
}
.victor-line b {
  color: var(--text);
  font-weight: 550;
  overflow-wrap: anywhere;
}
.verified-name b {
  color: inherit;
}
</style>
