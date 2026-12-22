<script setup lang="ts" generic="T extends ChoiceValue | undefined">
import type { Choice, ChoiceValue } from "~/types/choice";

const props = defineProps<{
  modelValue: T;
  options: readonly Choice[];
  label: string;
  id?: string;
  search?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}>();
const emit = defineEmits<{
  "update:modelValue": [value: T];
  change: [value: T];
}>();
const uid = useId();
const listId = "choices-" + uid;
const button = ref<HTMLButtonElement>();
const popup = ref<HTMLElement>();
const host = shallowRef<HTMLElement>();
const filter = ref<HTMLInputElement>();
const items = ref<HTMLElement>();
const invalid = ref(false);
const expanded = ref(false);
const above = ref(false);
const words = ref("");
const current = ref(-1);
const cap = ref(36);
const selected = computed(() =>
  props.options.find((o) => o.value === props.modelValue),
);
const searchable = computed(() => !!props.search || props.options.length > 10);
const normalize = (value: string) =>
  value.toLowerCase().replaceAll("ё", "е").trim();
const matches = computed(() => {
  const tokens = normalize(words.value).split(/\s+/).filter(Boolean);
  if (!tokens.length) return props.options;
  return props.options.filter((item) => {
    const haystack = normalize(
      [item.label, item.hint, item.group, item.keywords]
        .filter(Boolean)
        .join(" "),
    );
    return tokens.every((token) => haystack.includes(token));
  });
});
const visible = computed(() => matches.value.slice(0, cap.value));
const activeId = computed(() =>
  expanded.value && current.value >= 0
    ? listId + "-" + current.value
    : undefined,
);
const missing = computed(
  () =>
    !selected.value ||
    selected.value.value == null ||
    selected.value.value === "",
);

function align() {
  const trigger = button.value;
  const menu = popup.value;
  if (!trigger || !menu) return;
  const box = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const width = viewport?.width || window.innerWidth;
  const height = viewport?.height || window.innerHeight;
  const top = viewport?.offsetTop || 0,
    left = viewport?.offsetLeft || 0;
  const space = 12,
    offset = 8;
  const wide = searchable.value;
  const sheet = wide && width <= 570;
  const menuWidth = sheet
    ? width - space * 2
    : Math.min(Math.max(box.width, wide ? 320 : 218), width - 2 * space);
  const x = sheet
    ? left + space
    : Math.max(
        left + space,
        Math.min(box.left, left + width - space - menuWidth),
      );
  const after = top + height - box.bottom - offset - space;
  const before = box.top - top - offset - space;
  const max = wide ? 411 : Math.min(360, props.options.length * 50 + 20);
  above.value = !sheet && before > after && after < max;
  const maxHeight = Math.max(
    110,
    Math.min(max, sheet ? height * 0.72 : Math.max(after, before)),
  );
  menu.style.width = menuWidth + "px";
  menu.style.maxHeight = maxHeight + "px";
  menu.style.left = x + "px";
  menu.style.top =
    (sheet
      ? top + height - space - menu.offsetHeight
      : Math.max(
          top + space,
          Math.min(
            above.value
              ? box.top - offset - menu.offsetHeight
              : box.bottom + offset,
            top + height - space - menu.offsetHeight,
          ),
        )) + "px";
}
let frame = 0;
function position(event?: Event) {
  if (
    frame ||
    !expanded.value ||
    (event?.target instanceof Node && popup.value?.contains(event.target))
  )
    return;
  frame = requestAnimationFrame(() => {
    frame = 0;
    align();
  });
}

function outside(event: Event) {
  if (
    event.target instanceof Node &&
    !button.value?.contains(event.target) &&
    !popup.value?.contains(event.target)
  )
    hide(false);
}
function removeListeners() {
  document.removeEventListener("pointerdown", outside, true);
  document.removeEventListener("focusin", outside, true);
  window.removeEventListener("resize", position);
  window.removeEventListener("scroll", position, true);
  window.visualViewport?.removeEventListener("resize", position);
  window.visualViewport?.removeEventListener("scroll", position);
  cancelAnimationFrame(frame);
  frame = 0;
}
function hide(restore = true) {
  if (!expanded.value) return;
  removeListeners();
  expanded.value = false;
  if (restore) button.value?.focus({ preventScroll: true });
}
function focusOption(index: number) {
  current.value = index;
  cap.value = Math.max(cap.value, index + 12);
  nextTick(() => {
    const row = document.getElementById(listId + "-" + index);
    const area = items.value;
    if (!row || !area) return;
    const box = row.getBoundingClientRect(),
      scrollBox = area.getBoundingClientRect();
    if (box.top < scrollBox.top) area.scrollTop += box.top - scrollBox.top;
    if (box.bottom > scrollBox.bottom)
      area.scrollTop += box.bottom - scrollBox.bottom;
  });
}
function step(n: number, from = current.value) {
  const count = matches.value.length;
  for (let i = 1; i <= count; i++) {
    const index = (from + n * i + count) % count;
    if (!matches.value[index]?.disabled) {
      focusOption(index);
      return;
    }
  }
  focusOption(-1);
}

async function show(initial = "") {
  if (
    expanded.value ||
    props.disabled ||
    !button.value ||
    button.value.matches(":disabled")
  )
    return;
  host.value = button.value.closest("dialog") || document.body;
  words.value = initial;
  cap.value = 36;
  expanded.value = true;
  const index = matches.value.findIndex(
    (o) => o.value === props.modelValue && !o.disabled,
  );
  current.value = index;
  cap.value = Math.max(36, index + 12);
  await nextTick();
  if (!expanded.value || !popup.value) return;
  popup.value.showPopover?.();
  align();
  if (index < 0) step(1, -1);
  else focusOption(index);
  if (searchable.value && (!matchMedia("(pointer:coarse)").matches || initial))
    filter.value?.focus({ preventScroll: true });
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("focusin", outside, true);
  window.addEventListener("resize", position);
  window.addEventListener("scroll", position, true);
  window.visualViewport?.addEventListener("resize", position);
  window.visualViewport?.addEventListener("scroll", position);
}
function more() {
  const area = items.value;
  if (
    area &&
    area.scrollHeight - area.scrollTop - area.clientHeight < 220 &&
    cap.value < matches.value.length
  )
    cap.value += 36;
}
function choose(item?: Choice) {
  if (!item || item.disabled || props.disabled) return;
  hide();
  if (props.modelValue !== item.value) {
    emit("update:modelValue", item.value as T);
    emit("change", item.value as T);
  }
}
function keys(e: KeyboardEvent) {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const typing = e.target === filter.value;
  if (!expanded.value) {
    if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
      e.preventDefault();
      void show();
      return;
    }
    if (e.key.length !== 1) return;
    e.preventDefault();
    if (searchable.value) void show(e.key);
    else {
      const hit = props.options.find(
        (o) => !o.disabled && normalize(o.label).startsWith(normalize(e.key)),
      );
      choose(hit);
    }
    return;
  }
  if (e.key === "Tab") {
    hide();
    return;
  }
  if (e.key === "Escape") {
    e.preventDefault();
    e.stopPropagation();
    hide();
    return;
  }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    step(e.key === "ArrowDown" ? 1 : -1);
    return;
  }
  if (e.key === "Enter" || (e.key === " " && !typing)) {
    e.preventDefault();
    choose(matches.value[current.value]);
    return;
  }
  if (!typing && (e.key === "Home" || e.key === "End")) {
    e.preventDefault();
    step(e.key === "Home" ? 1 : -1, e.key === "Home" ? -1 : 0);
    return;
  }
  if (!typing && e.key.length === 1) {
    e.preventDefault();
    if (searchable.value) {
      words.value += e.key;
      filter.value?.focus({ preventScroll: true });
    } else {
      const index = matches.value.findIndex(
        (item) =>
          !item.disabled && normalize(item.label).startsWith(normalize(e.key)),
      );
      if (index >= 0) focusOption(index);
    }
  }
}
function invalidField() {
  invalid.value = true;
  const form = button.value?.form;
  if (
    !form ||
    form.querySelector(":invalid") === button.value?.nextElementSibling
  )
    button.value?.focus();
}
watch(words, async () => {
  if (!expanded.value) return;
  cap.value = 36;
  const index = matches.value.findIndex(
    (item) => item.value === props.modelValue && !item.disabled,
  );
  if (index >= 0) focusOption(index);
  else step(1, -1);
  await nextTick();
  align();
});
watch(
  () => props.modelValue,
  () => (invalid.value = false),
);
watch(
  () => props.disabled,
  (value) => {
    if (value) hide(false);
  },
);
onBeforeUnmount(removeListeners);
</script>
<template>
  <span class="choice" :class="{ expanded, invalid: invalid && missing }">
    <button
      ref="button"
      type="button"
      class="choice-trigger"
      :id="id || 'pick-' + uid"
      role="combobox"
      aria-haspopup="listbox"
      :aria-label="label"
      :aria-required="required || undefined"
      :aria-invalid="(invalid && missing) || undefined"
      :aria-describedby="invalid && missing ? listId + '-error' : undefined"
      :aria-expanded="expanded"
      :aria-controls="expanded ? listId : undefined"
      :aria-activedescendant="activeId"
      :disabled="disabled"
      @keydown="keys"
      @click="expanded ? hide() : show()"
    >
      <ChoiceVisual v-if="selected" :item="selected" />
      <span class="selection">{{
        selected?.label || placeholder || "Выберите"
      }}</span>
      <span class="knob"><AppIcon name="down" :size="16" /></span>
    </button>
    <input
      v-if="required"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      :disabled="disabled"
      :value="missing ? '' : String(modelValue)"
      required
      @invalid.prevent="invalidField"
    />
    <span
      v-if="invalid && missing"
      :id="listId + '-error'"
      class="missing"
      role="alert"
      >Выберите значение</span
    >
    <Teleport v-if="expanded && host" :to="host">
      <div
        v-if="searchable"
        class="choice-veil"
        aria-hidden="true"
        @pointerdown.prevent.stop="hide()"
      />
      <div
        ref="popup"
        popover="manual"
        class="choice-popup"
        :class="{ above, searchable }"
        @keydown="keys"
        @click.stop
      >
        <div v-if="searchable" class="query">
          <AppIcon name="search" :size="19" />
          <input
            ref="filter"
            v-model="words"
            type="search"
            role="combobox"
            aria-expanded="true"
            :aria-label="search || 'Поиск по списку'"
            :placeholder="search || 'Найти…'"
            :aria-controls="listId"
            aria-autocomplete="list"
            :aria-activedescendant="activeId"
            autocomplete="off"
            spellcheck="false"
          />
          <button
            type="button"
            class="bare dismiss"
            tabindex="-1"
            aria-label="Закрыть список"
            @click="hide()"
          >
            <AppIcon name="close" :size="17" />
          </button>
        </div>
        <div
          class="choices"
          ref="items"
          :id="listId"
          role="listbox"
          :aria-label="label"
          @scroll.passive="more"
        >
          <template
            v-for="(item, index) in visible"
            :key="String(item.value) + '-' + index"
          >
            <div
              class="group"
              v-if="item.group && item.group !== visible[index - 1]?.group"
              role="presentation"
            >
              {{ item.group }}
            </div>
            <div
              :id="listId + '-' + index"
              role="option"
              :aria-selected="modelValue === item.value"
              :aria-disabled="item.disabled || undefined"
              :aria-posinset="index + 1"
              :aria-setsize="matches.length"
              :class="{ pointed: index === current }"
              @pointermove="
                !item.disabled &&
                $event.pointerType === 'mouse' &&
                (current = index)
              "
              @mousedown.prevent
              @click="choose(item)"
            >
              <ChoiceVisual :item="item" />
              <span class="caption">{{ item.label }}</span>
              <span v-if="item.hint" class="hint">{{ item.hint }}</span>
              <AppIcon
                v-if="modelValue === item.value"
                name="check"
                :size="18"
                class="tick"
              />
            </div>
          </template>
        </div>
        <p v-if="!matches.length" class="none" role="status">
          Ничего не найдено
        </p>
      </div>
    </Teleport>
  </span>
</template>
<style scoped lang="scss">
.choice {
  display: grid;
  min-width: 0;
  width: 100%;
  position: relative;
}
.choice-trigger {
  --photo: 27px;
  --cover-width: 48px;
  min-height: 46px;
  min-width: 0;
  width: 100%;
  justify-content: flex-start;
  padding: 7px 9px 7px 13px;
  gap: 10px;
  text-align: left;
  color: var(--text);
  font-size: 15px;
  line-height: 1.26;
  background: linear-gradient(
    180deg,
    var(--surface),
    color-mix(in srgb, var(--surface), var(--surface-raised) 26%)
  );
  border-radius: var(--control);
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--line) 75%, transparent),
    var(--glint),
    var(--lift);
  font-weight: 530;
  transition: box-shadow 0.3s;
  .selection {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }
}
.knob {
  display: grid;
  place-items: center;
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  color: var(--muted);
  background: var(--surface-raised);
  transition:
    background 0.3s,
    color 0.3s,
    transform 0.52s var(--spring);
}
.choice-trigger:hover:not(:disabled) .knob {
  background: var(--accent-soft);
  color: var(--accent);
}
.expanded .choice-trigger,
.choice-trigger:focus-visible {
  outline: 0;
  box-shadow:
    0 0 0 1.5px var(--accent),
    0 0 0 5px color-mix(in srgb, var(--accent-soft) 64%, transparent),
    var(--glint),
    var(--lift);
}
.expanded .choice-trigger .knob {
  transform: rotate(180deg);
  background: var(--ink);
  color: var(--on-ink);
}
.invalid .choice-trigger {
  box-shadow: 0 0 0 1.5px var(--danger);
}
.missing {
  font-size: 13px;
  font-weight: 510;
  color: var(--danger);
  margin-top: 5px;
}
.choice-veil {
  display: none;
}
.choice-popup {
  position: fixed;
  inset: auto;
  z-index: 1010;
  margin: 0;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  color: var(--text);
  font-family: var(--ui);
  font-size: 15px;
  font-weight: 520;
  line-height: 1.32;
  letter-spacing: -0.018em;
  white-space: normal;
  border: none;
  border-radius: 21px;
  padding: 7px;
  background: color-mix(in srgb, var(--surface) 95%, transparent);
  backdrop-filter: blur(19px) saturate(135%);
  box-shadow:
    var(--glint),
    var(--floating),
    0 28px 60px -18px rgb(var(--umber) / 0.2);
  animation: unfold 0.32s var(--ease) both;
  transform-origin: 32px top;
  --shift: -7px;
}
.choice-popup:popover-open {
  display: flex;
}
@supports not selector(:popover-open) {
  .choice-popup {
    display: flex;
  }
}
.choice-popup.above {
  transform-origin: 32px bottom;
  --shift: 7px;
}
.choice-popup::backdrop {
  pointer-events: none;
  background: transparent;
}
@keyframes unfold {
  from {
    transform: translateY(var(--shift)) scale(0.97);
    opacity: 0;
    filter: blur(4px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}
.query {
  display: flex;
  align-items: center;
  margin: 2px 2px 8px;
  gap: 10px;
  flex-shrink: 0;
  color: var(--muted);
  padding: 0 5px 0 13px;
  border-radius: 14px;
  background: var(--surface-raised);
}
.query input,
.query input:focus-visible {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  background: transparent;
  font-size: 16px;
  box-shadow: none;
  padding: 0;
  outline: none;
  border: none;
  color: var(--text);
  border-radius: 0;
}
.query input::-webkit-search-cancel-button {
  cursor: pointer;
}
.dismiss {
  width: 34px;
  height: 36px;
  color: var(--muted);
  flex-shrink: 0;
}
.dismiss:hover {
  color: var(--text);
}
.choices {
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: color-mix(in srgb, var(--muted) 32%, transparent) transparent;
  overscroll-behavior: contain;
}
[role="option"] {
  display: flex;
  align-items: center;
  gap: 11px;
  cursor: pointer;
  min-height: 44px;
  min-width: 0;
  padding: 9px 12px;
  border-radius: 14px;
  color: var(--text);
  transition: background-color 0.15s;
}
[role="option"] + [role="option"] {
  margin-top: 2px;
}
[role="option"][aria-disabled="true"] {
  opacity: 0.48;
  cursor: default;
}
[role="option"].pointed {
  background: var(--surface-raised);
}
[role="option"][aria-selected="true"] {
  color: var(--accent);
  font-weight: 640;
}
[role="option"].pointed[aria-selected="true"] {
  background: var(--accent-soft);
}
.caption {
  flex: 1;
  overflow-wrap: anywhere;
  min-width: 0;
}
.hint,
.group {
  color: var(--muted);
  font-size: 13px;
  font-weight: 480;
}
.hint {
  max-width: 38%;
  overflow-wrap: anywhere;
  text-align: right;
  font-family: var(--numeric);
}
.group {
  margin: 8px 12px 4px;
  line-height: 1.4;
}
.none {
  text-align: center;
  color: var(--muted);
  font-size: 14px;
  padding: 25px;
}
.tick {
  flex-shrink: 0;
}
:root[data-design="sails"] {
  .choice-popup {
    border-radius: 26px;
  }
  [role="option"],
  .query {
    border-radius: 19px;
  }
  [role="option"] :deep(.visual) {
    transition: transform 0.32s var(--spring);
  }
  [role="option"].pointed :deep(.visual) {
    transform: rotate(-5deg) scale(1.05);
  }
}
@media (max-width: 640px) {
  .choice-trigger {
    font-size: 14px;
    min-height: 44px;
    gap: 7px;
    padding: 6px 7px 6px 11px;
  }
  .knob {
    width: 24px;
    height: 24px;
  }
}
@media (max-width: 570px) {
  .choice-veil {
    display: block;
    position: fixed;
    inset: 0;
    background: #16090855;
    z-index: 1009;
    animation: shade 0.24s both;
    touch-action: none;
  }
  .searchable.choice-popup {
    --shift: 14px;
    border-radius: 26px;
    padding: 10px;
    transform-origin: center bottom;
  }
  .searchable [role="option"] {
    min-height: 51px;
  }
  .searchable .choices {
    scroll-padding: 4px;
  }
  @keyframes shade {
    from {
      opacity: 0;
    }
  }
}
</style>
