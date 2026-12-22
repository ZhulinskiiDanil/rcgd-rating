<script setup lang="ts">
import { levelVictors } from "#shared/utils/victors";
const { data, error, refresh } = await useCatalog();
const { playful } = useDesign();
useSeoMeta({
  title: "Петербургская гравюра — СПб Демонлист",
  description:
    "Уровни демонлиста и прохождения игроков Петербурга в интерактивной галерее.",
});
const date = new Intl.DateTimeFormat("ru-RU", {
  year: "numeric",
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const order = [
  "KOCMOC",
  "Azure Flare",
  "Firework",
  "Acheron",
  "Edge of Destiny",
  "LIMBO",
];
const collection = computed(() => {
  const catalog = data.value;
  if (!catalog) return [];
  const levels = catalog.levels.filter(
    (l) => l.status === "main" && !l.equivalentToId,
  );
  const preferred = playful.value ? [3, 2, 4, 0, 1, 5] : [0, 1, 2, 3, 4, 5];
  return preferred
    .flatMap((index) => {
      const level = levels.find((l) => l.name === order[index]);
      return level ? [{ level, index }] : [];
    })
    .concat(
      levels
        .filter((l) => !order.includes(l.name))
        .slice(0, 6)
        .map((level, i) => ({ level, index: i })),
    )
    .slice(0, 6)
    .map(({ level, index }) => {
      const story = levelVictors(catalog, level.id).find((v) => v.achievedAt);
      const when = story?.achievedAt
        ? date
            .format(new Date(story.achievedAt + "T00:00:00Z"))
            .replace(/\s?г\.$/, " года")
        : "";
      let caption =
        level.name +
        " занимает " +
        level.localRank +
        "-е место в демонлисте Петербурга.";
      if (story && when) {
        const what = story.isVerifier ? "Верификация" : "Прохождение";
        caption =
          what +
          " " +
          level.name +
          " игроком " +
          story.name +
          ". " +
          when +
          ".";
      }
      return { level, index, caption };
    });
});
const active = ref(0);
const wall = ref<HTMLElement>();
let tracker: IntersectionObserver | undefined;
function observe() {
  tracker?.disconnect();
  tracker = new IntersectionObserver(
    (items) => {
      for (const e of items)
        if (e.isIntersecting)
          active.value = Number((e.target as HTMLElement).dataset.slot);
    },
    { rootMargin: "-42% 0px -42% 0px" },
  );
  for (const node of wall.value?.querySelectorAll("[data-slot]") ?? [])
    tracker.observe(node);
}
function advance(amount: number) {
  const n = active.value + amount;
  const section = wall.value?.querySelector<HTMLElement>(
    '[data-slot="' + n + '"]',
  );
  section?.scrollIntoView({
    block: "start",
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
function keys(e: KeyboardEvent) {
  if (
    e.defaultPrevented ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey ||
    document.querySelector("dialog[open],.masthead [aria-expanded=true]")
  )
    return;
  if (
    e.target instanceof HTMLElement &&
    e.target.matches("input,textarea,select,[contenteditable=true]")
  )
    return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    advance(e.key === "ArrowRight" ? 1 : -1);
  } else if (e.key === "Escape") navigateTo("/");
}
onMounted(() => {
  observe();
  window.addEventListener("keydown", keys);
});
watch(
  collection,
  () => {
    if (import.meta.client) observe();
  },
  { flush: "post" },
);
onBeforeUnmount(() => {
  tracker?.disconnect();
  window.removeEventListener("keydown", keys);
});
</script>
<template>
  <div ref="wall" class="prints">
    <h1 class="sr-only">Петербургская гравюра</h1>
    <div v-if="error || !collection.length" class="empty-state">
      <p>
        {{
          error
            ? "Не удалось загрузить уровни"
            : "В основном листе пока нет уровней"
        }}
      </p>
      <button v-if="error" class="button" @click="refresh()">
        Попробовать ещё раз
      </button>
    </div>
    <article
      v-for="({ level, caption, index }, i) in collection"
      :key="level.id"
      :data-slot="i"
      class="leaf"
    >
      <h2>
        <NuxtLink :to="'/levels/' + level.id">{{ caption }}</NuxtLink>
      </h2>
      <NuxtLink
        class="plate"
        :data-print="index"
        :to="'/levels/' + level.id"
        :aria-label="'Открыть ' + level.name"
      >
        <LevelArtwork :level="level" :eager="!i" />
        <span>{{ level.name }} <AppIcon name="diagonal" :size="14" /></span>
        <span>#{{ level.localRank }}</span>
      </NuxtLink>
    </article>
    <NuxtLink class="all" to="/demonlist"
      >Весь демонлист <AppIcon name="diagonal" :size="15"
    /></NuxtLink>
    <div v-if="collection.length" class="pager">
      <button
        class="bare"
        aria-label="Предыдущий уровень"
        :disabled="active === 0"
        @click="advance(-1)"
      >
        <AppIcon name="up" :size="17" />
      </button>
      <span
        >{{ String(active + 1).padStart(2, "0") }} /
        {{ String(collection.length).padStart(2, "0") }}</span
      >
      <button
        class="bare"
        aria-label="Следующий уровень"
        :disabled="active === collection.length - 1"
        @click="advance(1)"
      >
        <AppIcon name="lower" :size="17" />
      </button>
    </div>
  </div>
</template>
<style scoped lang="scss">
.prints {
  position: relative;
  font-size: clamp(13px, 0.78vw, 16px);
  font-weight: 510;
}
.leaf {
  position: relative;
  height: max(100svh, 51vw);
  scroll-margin-top: -22px;
  h2 {
    position: absolute;
    top: 11.5%;
    left: 12%;
    width: 23.4%;
    font: 510 clamp(23px, 2.04vw, 65px)/1.19 var(--display);
    letter-spacing: -0.033em;
    text-wrap: pretty;
  }
  h2 a:hover {
    text-decoration: underline;
    text-underline-offset: 0.1em;
    text-decoration-thickness: 1px;
  }
}
.plate {
  display: block;
  position: absolute;
  left: 43%;
  top: 41.5%;
  width: 37.2%;
  aspect-ratio: 16/9;
  isolation: isolate;
  color: white;
  font-size: clamp(12px, 0.77vw, 15px);
  .artwork {
    position: absolute;
    inset: 0;
    z-index: -1;
    transition: opacity 0.45s;
  }
  &[data-lit] .artwork {
    opacity: 0;
  }
  span {
    position: absolute;
    bottom: 7.4%;
    display: flex;
    align-items: center;
    gap: 4px;
    text-shadow: 0 1px 5px #000b;
  }
  span:first-of-type {
    left: 5%;
  }
  span + span {
    right: 5%;
  }
  svg {
    transition: translate 0.4s var(--ease);
  }
  &:hover svg {
    translate: 3px -3px;
  }
}
.leaf:nth-of-type(3n + 2) {
  h2 {
    left: 56%;
    top: 10%;
    width: 26%;
  }
  .plate {
    left: 11.5%;
    width: 46%;
    top: 32%;
  }
}
.leaf:nth-of-type(3n) {
  h2 {
    left: 19%;
    top: 28.5%;
    width: 24%;
  }
  .plate {
    left: 58%;
    width: 30%;
    top: 16%;
    aspect-ratio: 4/5;
  }
}
.pager,
.all {
  display: flex;
  align-items: center;
  position: fixed;
  bottom: max(clamp(12px, 1.35vw, 32px), env(safe-area-inset-bottom));
  height: 40px;
}
.all {
  gap: 7px;
  left: clamp(19px, 1.8vw, 40px);
}
.pager {
  right: clamp(12px, 1.5vw, 36px);
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.pager button {
  width: 37px;
  height: 40px;
  display: grid;
  place-items: center;
  transition: translate 0.3s var(--ease);
}
.pager button:first-child:hover:enabled {
  translate: 0 -3px;
}
.pager button:last-child:hover:enabled {
  translate: 0 3px;
}
.empty-state {
  margin: 18vh auto;
  width: min(560px, 90%);
}
@media (max-aspect-ratio: 125/100) {
  .leaf h2 {
    width: 36%;
    font-size: clamp(26px, 3.4vw, 47px);
  }
  .leaf .plate {
    width: 52%;
    left: 38%;
  }
  .leaf:nth-of-type(3n + 2) {
    h2 {
      width: 38%;
      left: 52%;
    }
    .plate {
      width: 59%;
      top: 39%;
      left: 11%;
    }
  }
  .leaf:nth-of-type(3n) {
    h2 {
      width: 32%;
      left: 11%;
    }
    .plate {
      width: 38%;
      top: 24%;
      left: 53%;
    }
  }
}
@media (max-width: 680px), (max-aspect-ratio: 7/10) {
  .leaf {
    height: max(100svh, 610px);
  }
  .leaf:nth-of-type(n) h2 {
    left: 8%;
    top: 14%;
    font-size: clamp(25px, 5.75vw, 39px);
    width: 74%;
  }
  .leaf:nth-of-type(n) .plate {
    left: 12%;
    top: 49%;
    width: 83%;
    max-width: 62svh;
  }
  .leaf:nth-of-type(even) .plate {
    left: 5%;
    top: 43%;
  }
  .leaf:nth-of-type(3n) .plate {
    aspect-ratio: 1;
    width: min(68%, 40svh);
    left: 20%;
    top: 41%;
  }
}
</style>
