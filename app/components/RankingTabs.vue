<template>
  <nav class="ranking-tabs segmented" aria-label="Вид рейтинга">
    <NuxtLink to="/players"><AppIcon name="users" :size="18" />Игроки</NuxtLink>
    <NuxtLink to="/districts"><AppIcon name="map" :size="18" />Районы</NuxtLink>
  </nav>
</template>
<style scoped>
.ranking-tabs {
  width: max-content;
}
</style>
