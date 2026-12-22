<script setup lang="ts">
import type { ForecastEntity } from "#shared/utils/forecast";
const { data } = await useCatalog();
const route = useRoute();
const type = ref<ForecastEntity>(
  route.query.type === "districts" ? "districts" : "players",
);
const entityId = ref(Number(route.query.id) || 0);
const entities = computed(() =>
  type.value === "districts"
    ? (data.value?.districts ?? [])
    : (data.value?.players.filter(
        (player) => !player.hidden && !player.deletedAt,
      ) ?? []),
);
const entityOptions = computed(() => [
  {
    value: 0,
    label: type.value === "players" ? "Новый игрок" : "Выберите район",
    icon: type.value === "players" ? "plus" : "map",
  },
  ...entities.value.map((entity) => ({
    label: entity.name,
    value: entity.id,
    hint: entity.rank ? "#" + entity.rank : "",
    ...("avatar" in entity
      ? { avatar: entity.avatar || null }
      : { icon: "map" }),
  })),
]);
watch(type, () => (entityId.value = 0));
useHead({ title: "Будущий рейтинг · СПб Demonlist" });
</script>
<template>
  <section class="calculator-page">
    <header class="page-heading">
      <div>
        <h1>Будущий рейтинг</h1>
        <p class="page-intro">
          Узнайте, как прохождение или прогресс изменят место и балл.
        </p>
      </div>
      <div class="toss" aria-hidden="true">
        <img src="/scenes/ring.webp" alt="" />
        <img src="/scenes/star.webp" alt="" />
        <img src="/scenes/cube.webp" alt="" />
      </div>
    </header>
    <div class="filters">
      <label
        >Рейтинг
        <ChoiceMenu
          label="Рейтинг"
          v-model="type"
          :options="[
            { label: 'Игроки', value: 'players', icon: 'users' },
            { label: 'Районы', value: 'districts', icon: 'map' },
          ]"
        />
      </label>
      <label
        >{{ type === "players" ? "Игрок" : "Район" }}
        <ChoiceMenu
          v-model="entityId"
          :label="type === 'players' ? 'Игрок' : 'Район'"
          :options="entityOptions"
          :search="type === 'players' ? 'Ник или место' : 'Название района'"
        />
      </label>
    </div>
    <ForecastCalculator
      standalone
      v-if="
        (type === 'players' && entityId === 0) ||
        entities.some((e) => e.id === entityId)
      "
      :entity-type="type"
      :entity-id="entityId"
    />
    <p v-else class="muted">
      Выберите игрока или район, чтобы составить сценарий.
    </p>
  </section>
</template>
<style scoped lang="scss">
.page-heading {
  position: relative;
  align-items: center;
  margin-bottom: 32px;
}
.page-heading > div:first-child {
  width: 70%;
}
.page-intro {
  max-width: 38ch;
}
.filters {
  gap: 16px;
  margin-bottom: 22px;
  label {
    font-size: 14px;
    color: var(--muted);
  }
  label:first-child {
    width: min(210px, 28%);
  }
  label:last-child {
    width: min(364px, 57%);
  }
}
.toss {
  width: 26%;
  position: absolute;
  right: 5%;
  top: 50%;
  aspect-ratio: 1.8;
  translate: 0 -50%;
  img {
    position: absolute;
    height: auto;
    animation: drift 5s infinite ease-in-out;
    filter: drop-shadow(0 13px 14px rgb(var(--umber) / 0.1));
  }
  img:nth-child(1) {
    width: 54%;
    right: 7%;
    top: -6%;
    rotate: 13deg;
  }
  img:nth-child(2) {
    width: 20%;
    top: -4%;
    left: 17%;
    animation-delay: -2.2s;
  }
  img:nth-child(3) {
    width: 45%;
    top: 27%;
    left: 3%;
    animation-delay: -3.4s;
    rotate: 4deg;
  }
}
:root[data-design="sails"] {
  h1 {
    font: var(--display-weight) clamp(30px, 4.52vw, 62px)/1.1 var(--display);
    letter-spacing: -0.037em;
    transform: rotate(-1.5deg);
  }
}
@keyframes drift {
  50% {
    transform: translateY(-7%) rotate(9deg);
  }
}
@media (max-width: 730px) {
  .page-heading {
    margin-bottom: 20px;
  }
  .page-heading > div:first-child {
    width: 100%;
  }
  h1 {
    max-width: 68%;
    font-size: clamp(33px, 8.75vw, 45px);
  }
  .toss {
    top: 23%;
    width: 30%;
    right: 0;
  }
  .filters {
    flex-wrap: nowrap;
    gap: 9px;
  }
  .filters label:first-child {
    width: auto;
    flex: 1;
  }
  .filters label:last-child {
    width: 60%;
  }
  .filters {
    display: grid;
    grid-template-columns: minmax(114px, 0.75fr) minmax(0, 1.2fr);
    gap: 10px;
  }
  .filters label:first-child,
  .filters label:last-child {
    width: 100%;
  }
  .filters label:first-child :deep(.visual) {
    display: none;
  }
}
</style>
