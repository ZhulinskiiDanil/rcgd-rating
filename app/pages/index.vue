<script setup lang="ts">
import { regionalFirstVictors } from "#shared/utils/victors";
import { formatScore } from "#shared/utils/presentation";
const { data, error, refresh } = await useCatalog();
const mainLevels = computed(
  () =>
    data.value?.levels
      .filter((l) => l.status === "main")
      .sort((a, b) => a.localRank! - b.localRank!) ?? [],
);
const leaders = computed(
  () =>
    data.value?.players
      .filter((p) => !p.hidden && p.rank !== null)
      .slice(0, 6) ?? [],
);
const victors = computed(() =>
  Object.fromEntries(
    mainLevels.value
      .slice(0, 3)
      .map((l) => [l.id, regionalFirstVictors(data.value!, l.id)]),
  ),
);
const districts = computed(
  () =>
    data.value?.districts.filter((d) => d.completionCount > 0).slice(0, 6) ??
    [],
);
const { data: recent } = await useFetch("/api/changes", {
  query: { kind: "level" },
});
const day = (stamp: string) =>
  new Date(stamp).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Moscow",
  });
useHead({ title: "СПб Demonlist — демоны Санкт-Петербурга" });
</script>
<template>
  <section class="home">
    <div v-if="error" class="error" role="alert">
      Не удалось загрузить главную.
      <button @click="refresh()">Повторить</button>
    </div>
    <div class="city">
      <img
        class="view"
        src="/images/white-nights-neva.png"
        alt=""
        fetchpriority="high"
      />
      <div class="city-text">
        <h1>Демонлист<br />Санкт-Петербурга</h1>
        <p>Прохождения Geometry Dash в Петербурге и Ленобласти</p>
        <div class="actions">
          <NuxtLink to="/demonlist" class="button primary"
            >Открыть лист <AppIcon name="arrow" :size="18"
          /></NuxtLink>
          <NuxtLink to="/forecast" class="projection"
            >Рассчитать рейтинг</NuxtLink
          >
        </div>
      </div>
    </div>
    <div class="boards">
      <HomepageHighlights :levels="mainLevels" :victors="victors" />
      <section aria-labelledby="leaders-heading">
        <header class="board-title">
          <h2 id="leaders-heading">Лидеры города</h2>
          <NuxtLink to="/players"
            >Все игроки <AppIcon name="chevron" :size="16"
          /></NuxtLink>
        </header>
        <ol class="leaders">
          <li v-for="player in leaders" :key="player.id">
            <NuxtLink :to="'/players/' + player.id">
              <span class="place">{{ player.rank }}</span>
              <UserAvatar :name="player.name" :url="player.avatar" />
              <span class="name" :class="{ inactive: player.inactive }"
                >{{ player.name
                }}<small
                  >{{ player.top[0]?.name }}
                  {{
                    player.top[0]?.kind === "progress"
                      ? player.top[0].percent + "%"
                      : ""
                  }}</small
                ></span
              >
              <b class="score">{{ formatScore(player.score) }}</b>
            </NuxtLink>
          </li>
        </ol>
        <NuxtLink class="rules-link" to="/rules"
          ><AppIcon name="book" :size="17" />Как считается рейтинг</NuxtLink
        >
      </section>
      <section class="updates" v-if="recent?.length">
        <header class="board-title">
          <h2>Последние изменения</h2>
          <NuxtLink to="/changelog"
            >История <AppIcon name="chevron" :size="16"
          /></NuxtLink>
        </header>
        <NuxtLink
          v-for="entry in recent.slice(0, 5)"
          :key="entry.id"
          class="update"
          :to="
            entry.entityId &&
            data?.levels.some(
              (l) => l.id === entry.entityId && l.status !== 'catalog',
            )
              ? '/levels/' + entry.entityId
              : '/changelog'
          "
        >
          <time :datetime="entry.createdAt">{{ day(entry.createdAt) }}</time
          ><span>{{ entry.title }}</span>
        </NuxtLink>
      </section>
      <section>
        <header class="board-title">
          <h2>Районы</h2>
          <NuxtLink to="/districts"
            >Весь рейтинг <AppIcon name="chevron" :size="16"
          /></NuxtLink>
        </header>
        <ol class="territories">
          <li v-for="d in districts" :key="d.id">
            <NuxtLink :to="'/districts/' + d.id">
              <span class="place">{{ d.rank }}</span
              ><span class="name"
                >{{ d.name
                }}<small>{{
                  d.region === "spb"
                    ? "Санкт-Петербург"
                    : "Ленинградская область"
                }}</small></span
              >
              <b class="score">{{ formatScore(d.score) }}</b>
            </NuxtLink>
          </li>
        </ol>
      </section>
    </div>
    <div class="source">
      <SourceStatus :sync="data?.sync ?? null" /><NuxtLink to="/rules#sources"
        >Источники данных</NuxtLink
      >
    </div>
  </section>
</template>
<style scoped lang="scss">
.city {
  position: relative;
  isolation: isolate;
  background: #09192a;
  color: #fff;
  overflow: hidden;
  border-radius: 12px;
}
.view,
.city::after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 72% 58%;
  z-index: -2;
}
.view {
  filter: saturate(0.91) brightness(0.88) contrast(1.25);
}
.city::after {
  content: "";
  background:
    linear-gradient(
      90deg,
      #081b2ff7 0%,
      #0a1e35e8 25%,
      #112a427a 55%,
      #172b430b 85%
    ),
    linear-gradient(0deg, #0717264d, transparent 58%);
  z-index: -1;
}
.city-text {
  padding: clamp(24px, 3.3vw, 50px);
}
.city h1 {
  font-size: clamp(40px, 4.55vw, 68px);
  font-weight: 600;
  letter-spacing: -0.05em;
  line-height: 1.03;
  margin: 0;
  text-wrap: balance;
}
.city p {
  margin: 16px 0 26px;
  color: #e3edf7;
  font-size: clamp(14px, 1.2vw, 17px);
}
.actions,
.projection,
.rules-link,
.source,
.board-title a {
  display: flex;
  align-items: center;
}
.actions {
  gap: 24px;
  flex-wrap: wrap;
}
.actions .button.primary {
  color: #122031;
  background: #f3c58b;
  border-color: #f3c58b;
  padding: 12px 19px;
  font-size: 15px;
}
.actions .button.primary:hover {
  background: #ffdaa9;
}
.projection {
  font-size: 15px;
  color: #fff;
  border-bottom: 1px solid #ffffff80;
}
.projection:hover {
  border-color: currentColor;
}
.boards {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(335px, 1fr);
  gap: 42px clamp(32px, 4vw, 62px);
  margin: 38px 0;
}
.boards > section {
  min-width: 0;
}
.boards :deep(.board-title) {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 18px;
}
.boards :deep(.board-title h2) {
  margin: 0;
  font-size: clamp(21px, 1.8vw, 27px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.035em;
}
.boards :deep(.board-title a),
.source a,
.rules-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  color: var(--accent);
  font-size: 14px;
  white-space: nowrap;
}
.boards :deep(.board-title a:hover),
.rules-link:hover,
.source a:hover {
  text-decoration: underline;
  text-underline-offset: 4px;
}
ol {
  list-style: none;
  padding: 0;
  margin: 0;
}
li a,
.update {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 2px;
  border-bottom: 1px solid var(--line);
  font-size: 16px;
  min-width: 0;
  line-height: 1.4;
}
li:first-child a,
.board-title + .update {
  border-top: 1px solid var(--line);
}
li :deep(img) {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
}
.leaders li a {
  min-height: clamp(68px, 5.25vw, 80px);
}
.name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.name small {
  display: block;
  color: var(--muted);
  font-size: 13px;
  font-weight: 400;
  margin-top: 3px;
}
.place {
  width: 24px;
  font-weight: 600;
  font-size: 17px;
  text-align: center;
  color: var(--muted);
}
li:first-child .place {
  color: var(--warm);
}
.score {
  font-size: 18px;
  letter-spacing: -0.025em;
  font-weight: 600;
}
.rules-link {
  margin-top: 20px;
  gap: 10px;
}
.territories li a {
  padding: 10px 0;
}
.update {
  align-items: baseline;
  padding: 18px 0;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
time {
  font-size: 14px;
  color: var(--muted);
  min-width: 72px;
}
.source {
  border-top: 1px solid var(--line);
  padding-top: 20px;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}
@media (min-width: 621px) and (max-width: 949px) {
  .city::after {
    background: linear-gradient(
      90deg,
      #081b2ff7 0%,
      #091e35e8 34%,
      #102b449c 62%,
      transparent 99%
    );
  }
}
@media (max-width: 949px) {
  .boards {
    grid-template-columns: minmax(0, 1fr);
    gap: 32px;
  }
  .city h1 {
    font-size: clamp(32px, 5.4vw, 50px);
  }
}
@media (max-width: 620px) {
  .city {
    display: flex;
    align-items: flex-end;
    min-height: 355px;
  }
  .view {
    object-position: 85% 50%;
    height: 72%;
    mask-image: linear-gradient(black 58%, transparent);
  }
  .city::after {
    background: linear-gradient(
      0deg,
      #081b2f 0%,
      #081b2ffa 24%,
      #081b2f7a 58%,
      transparent 90%
    );
  }
  .city-text {
    padding: 22px 18px;
  }
  .city h1 {
    font-size: clamp(24px, 7.8vw, 40px);
  }
  .city p {
    font-size: 14px;
    line-height: 1.4;
    margin: 11px 0 18px;
    max-width: 320px;
  }
  .actions {
    gap: 14px;
  }
  .actions .button.primary {
    padding: 11px 13px;
    font-size: 14px;
    gap: 6px;
  }
  .projection {
    font-size: 13px;
  }
  .boards {
    margin: 28px 0;
  }
  .boards :deep(.board-title h2) {
    font-size: 20px;
  }
  .boards :deep(.board-title a) {
    font-size: 13px;
  }
  .boards :deep(.board-title) {
    gap: 6px;
    margin-bottom: 14px;
  }
  li a {
    gap: 10px;
  }
  .score {
    font-size: 16px;
  }
  li :deep(img) {
    width: 40px;
    height: 40px;
  }
  .name {
    font-size: 15px;
  }
  .update {
    gap: 10px;
    font-size: 14px;
  }
  time {
    font-size: 12px;
    min-width: 53px;
  }
}
@media (max-width: 374px) {
  .actions .button.primary svg {
    display: none;
  }
  .actions {
    gap: 10px;
  }
  .projection {
    font-size: 12px;
  }
}
</style>
