<script setup lang="ts">
withDefaults(defineProps<{ name: string; size?: number }>(), { size: 20 });
const paths: Record<string, string> = {
  expand: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  disc: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-7.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM6 12a6 6 0 0 1 6-6m6 6a6 6 0 0 1-6 6",
  wave: "M2 9c5-7 11 7 20 0M2 15c5-7 11 7 20 0",
  shelf: "M3 19V5h4v14zM10 19V5h3v14zM16 6l3-1 3 13-3 1z",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  edit: "m16 3 5 5M4 20l4-1L21 6a2 2 0 0 0-3-3L5 16l-1 4Z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  moon: "M20.8 13.4A9 9 0 0 1 10.6 3.2 9 9 0 1 0 20.8 13.4Z",
  list: "M8 6h12M8 12h12M8 18h12M3 6h.01M3 12h.01M3 18h.01",
  trophy:
    "M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v6m-4 1h8",
  users:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m18 0v-2a4 4 0 0 0-3-3.87M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-7.87a4 4 0 0 1 0 7.75",
  map: "m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15",
  history: "M3 11a9 9 0 1 1 2.6 7M3 4v7h7m2-4v5l3 2",
  book: "M12 5C8 2 5 3 2 4v15c4-1 7-1 10 1m0-15c4-3 7-2 10-1v15c-4-1-7-1-10 1V5Z",
  archive: "M3 3h18v4H3V3Zm2 4v14h14V7M9 11h6",
  shield: "m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3Zm-4 9 3 3 5-6",
  user: "M20 21v-2a7 7 0 0 0-14 0v2M13 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8",
  search: "m21 21-5-5M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15",
  chevron: "m9 5 7 7-7 7",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  external:
    "M14 3h7v7m0-7L10 14m0-11H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M6 18 18 6",
  menu: "M4 6h16M4 12h16M4 18h16",
  play: "m9 5 11 7-11 7V5Z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20m0-16v6l4 2",
  globe:
    "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z",
  plus: "M12 4v16M4 12h16",
  tiles:
    "M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Zm11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Zm11 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1Z",
  back: "M20 12H4m6-6-6 6 6 6",
  diagonal: "M5.5 18.5 18 6M6 6h12v12",
  down: "m5 9 7 7 7-7",
  up: "M12 20V4m-6 6 6-6 6 6",
  lower: "M12 4v16m6-6-6 6-6-6",
  brush:
    "m11 10 7.3-7.3a2.1 2.1 0 0 1 3 3L14 13M4 12l5-4 7 7-4 5c-1.6 2-6 1-10 1 2-2 2-4 2-9Zm3.5 2L5 16m5 1-4 4",
  palette:
    "M12 2a10 10 0 0 0 0 20c1.7 0 2.5-.9 2.5-2.1 0-1.6-2-2.6-.6-4 1.7-1.8 8.1.6 8.1-5.3C22 5.5 17 2 12 2ZM7 10a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0Zm4-3a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0Zm5 .3a.8.8 0 1 1-1.6 0 .8.8 0 1 1 1.6 0Z",
  news: "M6 5H3v14a2 2 0 1 0 4 0V3h14v16a2 2 0 0 1-2 2H5M10 7h8m-8 4h8m-8 4h5",
  forecast: "m3 17 6-6 4 4 8-9M14 6h7v7",
  bridge:
    "M2 14h4l5-8m2 0 5 8h4M6 14v4m12-4v4M2 20q2.5-2 5 0t5 0q2.5-2 5 0t5 0",
  ship: "M4 14h16l-3 5H7l-3-5Zm7-12v9H4zm3 3v6h6zM2 21q2.5-2 5 0t5 0q2.5-2 5 0t5 0",
  replay: "M3 11a9 9 0 1 1 2.64 7.36M3 4v7h7",
  pause: "M8 5v14m8-14v14",
  sliders:
    "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  home: "m3 10 9-7 9 7v10H15v-7H9v7H3z",
};
</script>
<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.65"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <path :d="paths[name] || paths.list" />
  </svg>
</template>
<style scoped lang="scss">
svg {
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
