<script setup lang="ts">
const { data, error, refresh } = await useFetch("/api/news");
if (error.value?.statusCode === 404)
  throw createError({ statusCode: 404, statusMessage: "Not Found" });
useHead({ title: "Новости · СПб Demonlist" });
const { playful } = useDesign();
</script>
<template>
  <section class="news" :class="{ playful }">
    <header class="page-heading">
      <h1>Новости</h1>
      <EntityEditButton resource="news" label="Добавить новость" />
    </header>
    <p v-if="error" class="error">
      Не удалось загрузить новости.
      <button @click="refresh()">Повторить</button>
    </p>
    <p v-else-if="!data?.length" class="muted">Новостей пока нет.</p>
    <div v-else class="stream">
      <article v-for="(item, i) in data" :key="item.id" class="news-item">
        <time :datetime="item.createdAt">{{
          new Date(item.createdAt).toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long",
            year: "numeric",
            timeZone: "Europe/Moscow",
          })
        }}</time>
        <p>{{ item.title }}</p>
        <EntityEditButton
          resource="news"
          :entity-id="item.id"
          label="Изменить новость"
        />
        <img
          v-if="i === 0"
          :src="playful ? '/scenes/sails.webp' : '/scenes/cube.webp'"
          alt=""
        />
      </article>
    </div>
    <NuxtLink class="text-link" to="/changelog"
      >История изменений<AppIcon name="arrow" :size="18"
    /></NuxtLink>
  </section>
</template>
<style scoped lang="scss">
.news {
  margin: auto;
  max-width: 980px;
}
.stream {
  margin-bottom: 26px;
}
.news-item {
  padding: 30px 0;
  position: relative;
  display: grid;
  grid-template-columns: clamp(145px, 18vw, 220px) minmax(0, 1fr) max-content;
  gap: 12px;
  align-items: baseline;
}
time {
  color: var(--muted);
  font-size: 15px;
}
p {
  overflow-wrap: anywhere;
  white-space: pre-line;
  line-height: 1.55;
  font-size: clamp(17px, 1.45vw, 21px);
}
.news-item:not(:nth-child(-n + 2)) {
  border-top: 1px solid var(--line);
}
.news-item:first-child {
  padding: clamp(22px, 4vw, 48px) 25% clamp(22px, 4vw, 48px)
    clamp(22px, 4vw, 48px);
  min-height: 200px;
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--shadow), var(--glint);
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  align-content: center;
  p {
    font-size: clamp(21px, 2.4vw, 30px);
    letter-spacing: -0.036em;
    font-weight: 575;
    line-height: 1.32;
  }
  img {
    width: 23%;
    position: absolute;
    right: 1%;
    top: 50%;
    transform: translateY(-56%);
    animation: drift 5s ease-in-out infinite alternate;
  }
}
@keyframes drift {
  from {
    translate: 0 6px;
  }
  to {
    translate: 0 -6px;
  }
}
.playful {
  h1 {
    font-family: var(--display);
    font-weight: var(--display-weight);
    line-height: 1.2;
    transform: rotate(-3deg);
  }
  .news-item:first-child {
    background: linear-gradient(115deg, var(--surface) 30%, var(--accent-soft));
  }
  .news-item:first-child img {
    right: 0;
    width: 26%;
  }
}
@media (max-width: 620px) {
  .news-item {
    grid-template-columns: minmax(0, 1fr);
    justify-items: start;
    gap: 8px;
    padding: 24px 0;
  }
  .news-item:first-child {
    min-height: 145px;
    padding-right: 27%;
  }
  .news-item:first-child img {
    top: 0;
    transform: translateY(-22%);
    width: 29%;
  }
  .playful .news-item:first-child img {
    width: 33%;
  }
  time {
    font-size: 13px;
  }
}
</style>
