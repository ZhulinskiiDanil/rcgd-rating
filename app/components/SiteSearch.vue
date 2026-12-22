<script setup lang="ts">
import type { Level } from "#shared/types/domain";

interface Hit {
  to: string;
  name: string;
  type: string;
  rank?: number | null;
  level?: Level;
  avatar?: string | null;
}
const { data: cached } =
  useNuxtData<
    NonNullable<Awaited<ReturnType<typeof useCatalog>>["data"]["value"]>
  >("catalog");
const dialog = ref<HTMLDialogElement>();
const field = ref<HTMLInputElement>();
const term = ref("");
const current = ref(0);
const loading = ref(false);
const failed = ref(false);
const normalize = (s: string) => s.toLowerCase().replaceAll("ё", "е").trim();
const matches = computed<Hit[]>(() => {
  const d = cached.value;
  if (!d) return [];
  const text = normalize(term.value);
  const number = /^#\d+$/.test(text) ? Number(text.slice(1)) : 0;
  const found: Hit[] = [];
  for (const l of d.levels) {
    if (l.status === "catalog" || l.equivalentToId || l.deletedAt) continue;
    if (number ? l.localRank === number : normalize(l.name).includes(text))
      found.push({
        to: "/levels/" + l.id,
        name: l.name,
        level: l,
        type: l.status === "legacy" ? "Legacy" : "Уровень",
        rank: l.localRank,
      });
  }
  for (const p of d.players) {
    if (
      !p.hidden &&
      !p.deletedAt &&
      (number ? p.rank === number : normalize(p.name).includes(text))
    )
      found.push({
        to: "/players/" + p.id,
        name: p.name,
        avatar: p.avatar,
        type: "Игрок",
        rank: p.rank,
      });
  }
  for (const district of d.districts) {
    if (!district.completionCount && !district.legacyCompletionCount) continue;
    if (
      number
        ? district.rank === number
        : normalize(district.name).includes(text)
    )
      found.push({
        to: "/districts/" + district.id,
        name: district.name,
        type: "Район",
        rank: district.rank,
      });
  }
  const score = (hit: Hit) =>
    normalize(hit.name) === text
      ? 0
      : normalize(hit.name).startsWith(text)
        ? 1
        : 2;
  return found
    .sort(
      (a, b) =>
        score(a) - score(b) || (a.rank ?? Infinity) - (b.rank ?? Infinity),
    )
    .slice(0, 40);
});
async function open() {
  term.value = "";
  current.value = 0;
  dialog.value?.showModal();
  field.value?.focus();
  if (loading.value || cached.value) return;
  failed.value = false;
  loading.value = true;
  try {
    cached.value = await $fetch("/api/catalog");
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}
function close() {
  dialog.value?.close();
}
function move(delta: number) {
  const n = matches.value.length;
  if (!n) return;
  current.value = (current.value + delta + n) % n;
  document
    .getElementById("match-" + current.value)
    ?.scrollIntoView({ block: "nearest" });
}
function follow() {
  const chosen = matches.value[current.value];
  if (chosen) {
    close();
    navigateTo(chosen.to);
  }
}
watch(term, () => {
  current.value = 0;
  dialog.value?.querySelector(".hits")?.scrollTo(0, 0);
});
defineExpose({ open, close });
</script>
<template>
  <dialog
    ref="dialog"
    class="finder"
    aria-label="Поиск по сайту"
    @click.self="close"
  >
    <div class="finder-inner">
      <div class="prompt">
        <AppIcon name="search" :size="22" />
        <input
          ref="field"
          v-model="term"
          placeholder="Уровень, игрок или район"
          aria-label="Уровень, игрок или район"
          type="search"
          autocomplete="off"
          role="combobox"
          aria-controls="matches"
          aria-expanded="true"
          :aria-activedescendant="
            matches.length ? 'match-' + current : undefined
          "
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter.prevent="follow"
        />
        <button class="bare" aria-label="Закрыть поиск" @click="close">
          <AppIcon name="close" />
        </button>
      </div>
      <p v-if="loading" class="empty-state">Ищем…</p>
      <p v-else-if="failed" class="empty-state">
        Нет связи с каталогом. <button @click="open">Повторить</button>
      </p>
      <p v-else-if="!matches.length" class="empty-state">
        Совпадений нет. Попробуйте часть названия или место с #.
      </p>
      <div class="hits" role="listbox" id="matches" aria-label="Результаты">
        <NuxtLink
          v-for="(hit, i) in matches"
          :key="hit.to"
          :id="'match-' + i"
          :to="hit.to"
          :aria-selected="current === i"
          role="option"
          tabindex="-1"
          :prefetch="false"
          @pointermove="current = i"
          @click="close"
        >
          <div class="preview">
            <LevelArtwork v-if="hit.level" :level="hit.level" />
            <UserAvatar
              v-else-if="'avatar' in hit"
              :name="hit.name"
              :url="hit.avatar"
            />
            <AppIcon v-else name="map" />
          </div>
          <strong>{{ hit.name }}</strong
          ><span
            >{{ hit.type }} <b v-if="hit.rank">#{{ hit.rank }}</b></span
          >
        </NuxtLink>
      </div>
    </div>
  </dialog>
</template>
<style scoped lang="scss">
.finder {
  width: min(600px, 93vw);
  max-width: 100%;
  margin: clamp(30px, 15svh, 200px) auto auto;
  padding: 0;
  background: transparent;
  color: var(--text);
  border: 0;
  border-radius: var(--radius);
  box-shadow: var(--floating);
  &[open] {
    animation: focus-in 0.32s var(--ease);
  }
  &::backdrop {
    background: rgb(var(--umber) / 0.25);
    backdrop-filter: blur(8px);
  }
}
.finder-inner {
  background: var(--surface);
  padding: 10px;
}
.prompt {
  padding: 5px 13px 10px;
  display: flex;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 7px;
  input,
  input:focus-visible {
    flex: 1;
    background: none;
    box-shadow: none;
    padding: 0;
    border: 0;
    font-size: 17px;
  }
  button {
    width: 30px;
    height: 38px;
    color: var(--muted);
  }
}
.hits {
  max-height: 55dvh;
  overflow: auto;
  overscroll-behavior: contain;
}
.hits a {
  display: flex;
  align-items: center;
  gap: 15px;
  border-radius: var(--radius-sm);
  padding: 9px 14px;
  min-height: 54px;
  font-size: 16px;
  &[aria-selected="true"] {
    background: var(--surface-raised);
  }
  strong {
    flex: 1;
    min-width: 0;
    font-weight: 595;
    overflow-wrap: anywhere;
    line-height: 1.26;
  }
  span {
    color: var(--muted);
    font-size: 13px;
    text-align: right;
  }
}
.preview {
  width: 52px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  .level-artwork {
    border-radius: 8px;
  }
}
@media (max-width: 600px) {
  .finder {
    margin-top: 4svh;
  }
  .prompt {
    padding-inline: 6px;
    gap: 9px;
    input,
    input:focus-visible {
      font-size: 16px;
    }
  }
  .hits a {
    font-size: 15px;
    gap: 8px;
    padding: 8px;
  }
  .preview {
    width: 40px;
  }
}
</style>
