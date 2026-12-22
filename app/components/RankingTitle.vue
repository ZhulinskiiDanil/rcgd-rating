<script setup lang="ts">
import type { RankedPlayer } from "#shared/types/domain";
const props = defineProps<{ players?: RankedPlayer[] }>();
const { playful } = useDesign();
const leaders = computed(
  () =>
    props.players
      ?.filter((p) => !p.hidden && !p.deletedAt && p.rank !== null)
      .slice(0, 3) ?? [],
);
</script>
<template>
  <header class="ranking-head">
    <div class="head-title">
      <h1>Рейтинг {{ players ? "игроков" : "районов" }}</h1>
      <p v-if="players" class="page-intro">
        В зачёте шесть лучших результатов игрока. Чем меньше балл, тем выше
        место.
      </p>
      <p v-else class="page-intro">
        В зачёте шесть самых сложных уровней, пройденных жителями района. Каждый
        уровень учитывается один раз, прогрессы не входят в рейтинг.
      </p>
      <div class="direct">
        <NuxtLink to="/rules" class="text-link"
          >Как считается рейтинг<AppIcon name="diagonal" :size="16"
        /></NuxtLink>
        <EntityEditButton
          :resource="players ? 'players' : 'districts'"
          :label="players ? 'Добавить игрока' : 'Добавить район'"
        />
      </div>
    </div>
    <div
      class="rounds"
      v-if="players"
      :class="{ podium: leaders.length === 3 }"
    >
      <img class="crown" src="/scenes/crown.webp" alt="" />
      <img class="shine" src="/scenes/star.webp" alt="" />
      <img class="shine two" src="/scenes/star.webp" alt="" />
      <template v-if="leaders.length === 3">
        <NuxtLink
          v-for="leader in leaders"
          :key="leader.id"
          :to="'/players/' + leader.id"
          :aria-label="`${leader.rank} место, ${leader.name}`"
          :title="leader.name"
        >
          <UserAvatar :name="leader.name" :url="leader.avatar" size="large" />
          <span>{{ leader.rank }}</span>
        </NuxtLink>
      </template>
    </div>
    <div class="quay" v-else aria-hidden="true">
      <img alt="" :src="playful ? '/scenes/east.webp' : '/scenes/neva.webp'" />
    </div>
  </header>
</template>
<style scoped lang="scss">
.ranking-head {
  display: flex;
  position: relative;
  align-items: center;
  margin-bottom: clamp(34px, 4vw, 70px);
}
.head-title {
  width: 67%;
  position: relative;
  z-index: 1;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
}
.head-title p {
  margin-top: 16px;
  max-width: 50ch;
}
h1 {
  font-size: clamp(42px, 5.25vw, 76px);
}
.direct {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  flex-wrap: wrap;
}
.rounds,
.quay {
  width: min(27%, 330px);
  margin-left: auto;
  position: absolute;
  right: 4%;
  aspect-ratio: 1.55;
  display: grid;
  place-items: center;
}
.rounds img,
.quay img {
  width: 100%;
  display: block;
  filter: drop-shadow(0 16px 21px rgb(var(--umber) / 0.1));
}
.quay {
  aspect-ratio: auto;
  width: min(22%, 290px);
  right: 6%;
}
.crown {
  position: absolute;
  width: 74% !important;
  transform: rotate(5deg);
  animation: rock 7s ease-in-out infinite;
}
.rounds .shine {
  position: absolute;
  top: 17%;
  left: 0;
  width: 17%;
  animation: rock 5s ease-in-out infinite reverse;
  rotate: -18deg;
  &.two {
    left: auto;
    top: auto;
    bottom: 15%;
    right: 0;
    width: 13%;
    animation-delay: -2.3s;
  }
}
.podium {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 0;
  right: 2%;
  width: min(30%, 400px);
  .crown {
    width: 37% !important;
    right: 32%;
    top: -12%;
    z-index: 2;
    pointer-events: none;
  }
  .shine {
    top: 6%;
    width: 13%;
    left: 10%;
  }
  .shine.two {
    right: 4%;
    top: 12%;
    left: auto;
  }
  a {
    position: relative;
    aspect-ratio: 1;
    box-shadow: var(--floating);
    background: var(--surface);
    width: 33%;
    border-radius: 50%;
    padding: 5px;
    flex-shrink: 0;
    rotate: -13deg;
    transition:
      scale 0.4s var(--spring),
      translate 0.4s var(--spring);
    &:first-of-type {
      width: 43%;
      order: 2;
      z-index: 1;
      rotate: 7deg;
      margin: 0 -4% 5%;
    }
    &:nth-of-type(3) {
      order: 3;
      rotate: 14deg;
    }
    &:hover {
      scale: 1.06;
      translate: 0 -6px;
    }
  }
  a :deep(img) {
    width: 100%;
    height: auto;
    display: block;
    border-radius: 50%;
    aspect-ratio: 1;
    filter: none;
  }
  a span {
    position: absolute;
    display: grid;
    place-items: center;
    bottom: -6%;
    left: 50%;
    translate: -50% 0;
    background: var(--surface);
    font: 725 18px var(--numeric);
    letter-spacing: -0.05em;
    border-radius: 50%;
    width: 32px;
    height: 32px;
    box-shadow: var(--lift);
  }
  a:first-of-type span {
    background: #ffe5a0;
    color: #6b3910;
  }
}
:root[data-design="sails"] {
  h1 {
    font: var(--display-weight) clamp(38px, 4.58vw, 65px)/1.16 var(--display);
    letter-spacing: -0.035em;
    transform: rotate(-1.5deg);
  }
  .quay {
    width: min(31%, 365px);
    right: 2%;
    rotate: -5deg;
  }
}
@keyframes rock {
  0%,
  100% {
    transform: translateY(-3%) rotate(1deg);
  }
  50% {
    transform: translateY(3%) rotate(7deg);
  }
}
@media (max-width: 940px) {
  .rounds,
  .quay {
    right: 0;
    width: 28%;
  }
}
@media (max-width: 740px) {
  .ranking-head {
    margin-bottom: 24px;
  }
  .head-title {
    width: 100%;
    pointer-events: auto;
  }
  .head-title p {
    font-size: 15px;
    margin-top: 12px;
    max-width: 93%;
  }
  .direct {
    margin-top: 8px;
    gap: 8px;
  }
  h1 {
    font-size: clamp(32px, 6.45vw, 45px);
    max-width: 77%;
  }
  .rounds,
  .quay,
  :root[data-design="sails"] .quay {
    width: 20%;
    top: -10px;
    right: 1%;
  }
  .quay {
    width: 17%;
  }
  :root[data-design="sails"] h1 {
    font-size: clamp(26px, 5.33vw, 38px);
    max-width: 74%;
  }
  .ranking-head:has(.podium) .head-title {
    width: 67%;
    h1,
    .page-intro {
      max-width: 100%;
    }
  }
  .rounds.podium {
    width: 30%;
    right: 0;
    top: auto;
  }
  .podium a {
    padding: 2px;
    min-width: 30%;
  }
  .podium a span {
    width: clamp(16px, 3vw, 22px);
    height: clamp(16px, 3vw, 22px);
    font-size: clamp(11px, 2vw, 14px);
    bottom: -12%;
  }
}
@media (max-width: 470px) {
  .head-title p {
    max-width: 100%;
  }
  .rounds,
  .quay,
  :root[data-design="sails"] .quay {
    width: 28%;
    top: 0;
  }
  .quay {
    width: 24%;
    top: -5px;
  }
  h1,
  :root[data-design="sails"] h1 {
    max-width: 64%;
  }
  h1 {
    font-size: 36px;
  }
  :root[data-design="sails"] h1 {
    font-size: 30px;
  }
}
@media (max-width: 520px) {
  .ranking-head:has(.podium) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(112px, 32vw, 148px);
    column-gap: 10px;
    .head-title {
      display: contents;
    }
    h1 {
      max-width: 100%;
      font-size: clamp(30px, 8.9vw, 38px);
    }
    .page-intro,
    .direct {
      grid-column: 1 / -1;
      max-width: 100%;
    }
    .rounds {
      grid-area: 1 / 2;
      position: relative;
      width: 100%;
      margin-top: 5%;
    }
  }
}
</style>
