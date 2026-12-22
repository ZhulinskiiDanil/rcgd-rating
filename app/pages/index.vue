<script setup lang="ts">
import { collection } from "~/lib/pressing/collection";
import { levelVictors, regionalFirstVictors } from "#shared/utils/victors";
import { formatScore } from "#shared/utils/presentation";
const { data, error, refresh } = await useCatalog();
const route = useRoute();
const discs = computed(() => collection(data.value?.levels));
const discVictors = (id: number) =>
  data.value ? levelVictors(data.value, id) : [];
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
      .slice(0, 6)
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
  <div class="home">
    <DiscPrologue
      v-if="route.query.hero !== 'city' && discs.length"
      :levels="discs"
      :victors="discVictors"
    />
    <CityPrologue v-else />
    <div class="wrap home-content">
      <div v-if="error" class="error" role="alert">
        Не удалось загрузить данные.
        <button @click="refresh()">Повторить</button>
      </div>
      <HomepageHighlights :levels="mainLevels" :victors="victors" />
      <div class="boards">
        <section class="people" aria-labelledby="leaders-heading">
          <header class="section-heading">
            <h2 id="leaders-heading">Лидеры города</h2>
            <NuxtLink class="text-link" to="/players"
              >Все игроки <AppIcon name="diagonal" :size="17"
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
          <header class="section-heading">
            <h2>Последние изменения</h2>
            <NuxtLink class="text-link" to="/changelog"
              >История <AppIcon name="diagonal" :size="17"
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
        <section class="boroughs">
          <header class="section-heading">
            <h2>Районы</h2>
            <NuxtLink class="text-link" to="/districts"
              >Весь рейтинг <AppIcon name="diagonal" :size="17"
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
    </div>
  </div>
</template>
<style scoped lang="scss">
.home-content {
  position: relative;
}
.boards {
  display: grid;
  grid-template-columns: 1.04fr 1fr;
  gap: clamp(36px, 6.6vw, 108px);
  row-gap: var(--unit);
  margin-top: var(--unit);
}
.section-heading {
  margin-bottom: 20px;
  align-items: baseline;
}
.people,
.boroughs {
  min-width: 0;
}
.boroughs {
  grid-column: 2;
  grid-row: 1;
}
.boards ol {
  list-style: none;
  padding: 0;
}
.boards li a {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 13px 10px 13px 0;
  position: relative;
  isolation: isolate;
  &::before {
    content: "";
    position: absolute;
    inset: 1px -6px 1px -7px;
    border-radius: var(--radius-sm);
    z-index: -1;
    transition:
      background 0.3s,
      box-shadow 0.3s;
  }
  &:hover::before {
    background: var(--surface);
    box-shadow: var(--lift);
  }
}
.boards li + li {
  border-top: 1px solid var(--line);
}
.boards .place {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--muted);
  font-size: 15px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-weight: 550;
}
.boards li:first-child .place {
  color: #783e05;
  background: linear-gradient(130deg, #fff1bc, #ffc56e);
  box-shadow: inset 0 1px 2px #fff9;
}
.boards li:nth-child(2) .place {
  background: var(--surface-raised);
  color: var(--silver);
}
.boards li:nth-child(3) .place {
  background: color-mix(in srgb, var(--bronze) 11%, var(--surface));
  color: var(--bronze);
}
.boards img {
  width: 46px;
  height: 46px;
}
.name {
  min-width: 0;
  flex: 1;
  font-size: 18px;
  font-weight: 625;
  line-height: 1.26;
  letter-spacing: -0.036em;
  overflow-wrap: anywhere;
}
.name small {
  display: block;
  color: var(--muted);
  font-size: 14px;
  font-weight: 455;
  letter-spacing: -0.02em;
  margin-top: 3px;
}
.score {
  font-size: 19px;
  font-weight: 615;
}
.rules-link {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--muted);
  font-size: 15px;
  margin-top: 21px;
}
.rules-link:hover {
  color: var(--accent);
}
.updates {
  grid-column: 1/-1;
}
.update {
  display: grid;
  grid-template-columns: 85px 1fr;
  gap: 10px;
  padding-block: 19px;
  font-size: 17px;
  font-weight: 535;
  line-height: 1.45;
  overflow-wrap: anywhere;
  & + .update {
    border-top: 1px solid var(--line);
  }
  &:hover {
    color: var(--accent);
  }
  time {
    font: 500 14px/1.65 var(--ui);
    color: var(--muted);
    white-space: nowrap;
  }
}
.source {
  display: flex;
  align-items: center;
  gap: 20px;
  justify-content: space-between;
  margin-top: 48px;
  > a {
    color: var(--muted);
    font-size: 14px;
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-color: var(--line);
  }
  > a:hover {
    color: var(--text);
  }
}
:root[data-design="sails"] {
  .boards {
    grid-template-columns: 1.13fr 1fr;
    gap: clamp(24px, 4vw, 70px);
  }
  .people {
    padding: clamp(22px, 2.4vw, 40px);
    background: var(--surface);
    box-shadow: var(--shadow);
    border-radius: var(--radius);
    align-self: start;
  }
  .boroughs {
    align-self: center;
  }
  .boards li:first-child .place {
    transform: rotate(-8deg);
  }
  .updates {
    margin-top: 22px;
  }
}
@media (max-width: 980px) {
  .boards {
    column-gap: 5vw;
  }
  .boards li a {
    gap: 10px;
  }
  .section-heading {
    flex-wrap: wrap;
    gap: 8px;
  }
  .section-heading h2 {
    flex-basis: 100%;
  }
}
@media (max-width: 760px) {
  .boards,
  :root[data-design="sails"] .boards {
    grid-template-columns: minmax(0, 1fr);
    row-gap: var(--unit);
  }
  .section-heading h2 {
    flex-basis: auto;
  }
  .section-heading {
    align-items: center;
  }
  .boroughs {
    grid-column: auto;
    grid-row: 2;
  }
  .update {
    grid-template-columns: 56px 1fr;
    font-size: 15px;
    padding-block: 15px;
    time {
      font-size: 12px;
    }
  }
  .boards li a {
    gap: 10px;
    padding: 12px 0;
  }
  .boards .place {
    font-size: 14px;
    width: 27px;
    height: 27px;
  }
  .boards img {
    width: 39px;
    height: 39px;
  }
  .score,
  .name {
    font-size: 16px;
  }
  .name small {
    font-size: 13px;
  }
  .source {
    flex-wrap: wrap;
    gap: 12px;
  }
  :root[data-design="sails"] .people {
    padding: 18px;
    margin-inline: -7px;
  }
}
</style>
