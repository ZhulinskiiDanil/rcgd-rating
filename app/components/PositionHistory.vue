<script setup lang="ts">
const props = defineProps<{
  idAttr?: string;
  id: number;
  type: "levels" | "players" | "districts";
}>();
interface Movement {
  id: number;
  fromRank: number | null;
  toRank: number | null;
  fromTier?: string | null;
  toTier?: string | null;
  note: string;
  createdAt: string;
  updatedAt: string | null;
}
const { data, error, refresh } = await useFetch<Movement[]>("/api/history", {
  key: `history-${props.type}-${props.id}`,
  query: { id: props.id, type: props.type },
});
const title = computed(
  () =>
    ({
      players: "История игрока",
      districts: "История района",
      levels: "История уровня",
    })[props.type],
);
const visible = ref(6);
const position = (rank: number | null, tier?: string | null) =>
  rank ? "#" + rank : tier === "legacy" ? "Legacy" : "—";
const delta = (event: Movement) =>
  event.fromRank && event.toRank ? event.fromRank - event.toRank : 0;
const date = new Intl.DateTimeFormat("ru-RU", {
  timeZone: "Europe/Moscow",
  day: "numeric",
  month: "short",
  year: "numeric",
});
</script>
<template>
  <section
    :id="idAttr"
    class="movements"
    :class="type === 'levels' ? 'level-history' : 'rating-history'"
  >
    <h2>{{ title }}</h2>
    <p v-if="error" class="error">
      Не удалось загрузить историю.
      <button @click="refresh()">Повторить</button>
    </p>
    <template v-else-if="data?.length">
      <ol aria-label="Изменения позиции">
        <li v-for="event in data.slice(0, visible)" :key="event.id">
          <time :datetime="event.createdAt">{{
            date.format(new Date(event.createdAt))
          }}</time>
          <div class="shift">
            <span>{{ position(event.fromRank, event.fromTier) }}</span>
            <AppIcon name="arrow" :size="17" />
            <strong>{{ position(event.toRank, event.toTier) }}</strong>
          </div>
          <span
            v-if="delta(event)"
            class="delta"
            :class="{ gain: delta(event) > 0 }"
          >
            <AppIcon :name="delta(event) > 0 ? 'up' : 'lower'" :size="16" />
            <span class="sr-only">{{
              delta(event) > 0 ? "Подъём на" : "Снижение на"
            }}</span>
            {{ Math.abs(delta(event)) }}
          </span>
          <div class="story">
            {{ event.note }}
            <HistoryEventEditor
              :type="type === 'levels' ? 'levels' : 'ratings'"
              :event="event"
              @saved="refresh()"
            />
          </div>
        </li>
      </ol>
      <button v-if="visible < data.length" class="more" @click="visible += 12">
        Показать ещё <AppIcon name="down" :size="16" />
      </button>
    </template>
    <p v-else class="muted">Позиция ещё не менялась.</p>
  </section>
</template>
<style scoped lang="scss">
.movements {
  margin: var(--unit) 0 0;
}
h2 {
  margin-bottom: 22px;
}
ol {
  list-style: none;
  padding: 0;
}
li {
  display: grid;
  grid-template-columns: 145px 143px minmax(0, 1fr) 70px;
  align-items: center;
  gap: 14px clamp(16px, 2.1vw, 38px);
  padding: 17px 0;
  line-height: 1.42;
  position: relative;
  & + li {
    border-top: 1px solid var(--line);
  }
}
time {
  font-size: 14px;
  color: var(--muted);
  white-space: nowrap;
}
.shift,
.delta {
  display: flex;
  align-items: center;
  font: 590 16px var(--numeric);
  letter-spacing: -0.03em;
  white-space: nowrap;
}
.shift {
  color: var(--muted);
  gap: 10px;
  strong {
    color: var(--text);
    font-weight: 655;
  }
}
.delta {
  grid-column: 4;
  grid-row: 1;
  justify-self: end;
  gap: 3px;
  color: var(--danger);
  font-size: 15px;
}
.gain {
  color: var(--success);
}
.story {
  grid-column: 3;
  grid-row: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 15px;
}
.more {
  margin: 16px auto 0;
  display: flex;
}
@media (max-width: 850px) {
  li {
    grid-template-columns: 135px 1fr max-content;
    gap: 8px 12px;
  }
  .story {
    grid-area: 2/1/3/-1;
  }
  .story:empty {
    display: none;
  }
  .delta {
    grid-column: 3;
  }
}
@media (max-width: 490px) {
  li {
    grid-template-columns: 1fr max-content;
    gap: 6px 12px;
    padding: 15px 0;
  }
  time {
    grid-area: 1/1/2/-1;
    font-size: 13px;
  }
  .delta {
    grid-area: 2/2;
  }
  .story {
    grid-area: 3/1/4/-1;
    font-size: 14px;
  }
}
</style>
