<script setup lang="ts">
import type { RegionalFirstVictor } from "#shared/utils/victors";
import { formatCompletionDate } from "#shared/utils/victors";
const props = defineProps<{ rows: RegionalFirstVictor[] }>();
const visibleRows = computed(() =>
  props.rows.filter((row) => row.hasCompletions),
);
</script>

<template>
  <section
    v-if="visibleRows.length"
    class="regional-victors"
    aria-labelledby="first-victors-heading"
  >
    <h2 id="first-victors-heading">Первые викторы</h2>
    <div v-for="row in visibleRows" :key="row.region" class="region-row">
      <div class="region-heading">
        <span class="region-label">{{ row.label }}</span
        ><small
          v-if="row.victors.some((victor) => victor.isFirstRk)"
          class="rk-victor"
          >Первый в РК</small
        >
      </div>
      <div class="region-result">
        <div class="victor-names" v-if="row.victors.length">
          <NuxtLink
            v-for="victor in row.victors"
            :key="victor.playerId"
            :to="`/players/${victor.playerId}`"
            :class="{ 'verified-name': victor.isVerifier }"
            ><template v-if="victor.isVerifier"
              ><AppIcon name="check" :size="15" /> Верифер </template
            >{{ victor.name }}</NuxtLink
          >
        </div>
        <template v-if="row.firstDate">
          <span v-if="!row.victors.length" class="unknown"
            >Виктор не указан</span
          >
          <div class="date-line">
            <time :datetime="row.firstDate">{{
              formatCompletionDate(row.firstDate)
            }}</time>
            <span
              v-if="
                row.victors.length > 1 &&
                row.victors.every(
                  (victor) => victor.achievedAt === row.firstDate,
                )
              "
              >одна дата прохождения</span
            >
          </div>
        </template>
        <span v-else-if="row.hasCompletions" class="unknown"
          >Дата первого прохождения не указана</span
        >
      </div>
    </div>
  </section>
</template>

<style scoped lang="scss">
.regional-victors h2 {
  font: 550 15px var(--ui);
  color: var(--muted);
  letter-spacing: -0.02em;
  margin-bottom: 5px;
}
.region-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  align-items: start;
  padding: 13px 0;
  border-top: 1px solid var(--line);
  font-size: 15px;
}
.region-heading,
.region-result {
  display: flex;
  flex-direction: column;
  gap: 3px;
  overflow-wrap: anywhere;
}
.victor-names {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 12px;
}
.victor-names a {
  font-size: 16px;
  line-height: 1.42;
  font-weight: 660;
}
.victor-names a:hover {
  color: var(--accent);
}
.date-line,
.unknown {
  font-size: 13px;
  color: var(--muted);
}
.date-line span {
  display: block;
}
.rk-victor {
  font-weight: 550;
  color: var(--warm);
}
@media (max-width: 480px) {
  .region-row {
    font-size: 14px;
  }
  .victor-names a {
    font-size: 15px;
  }
}
</style>
