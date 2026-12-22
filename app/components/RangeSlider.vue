<script setup lang="ts">
defineOptions({ inheritAttrs: false });
const value = defineModel<number>({ required: true });
const props = withDefaults(
  defineProps<{
    min: number;
    max: number;
    step?: number;
    wave?: boolean;
  }>(),
  { step: 1 },
);
const fill = computed(() => {
  const size = props.max - props.min;
  return size > 0
    ? Math.min(1, Math.max(0, (value.value - props.min) / size))
    : 0;
});

const waveform = [
  4, 8, 12, 7, 5, 11, 19, 24, 15, 9, 17, 8, 4, 7, 11, 6, 9, 17, 22, 14, 8, 19,
  25, 16, 8, 5, 9, 14, 7, 11, 7, 4,
];
</script>
<template>
  <span class="slider">
    <span v-if="wave" class="waveform" aria-hidden="true">
      <i
        v-for="(height, i) in waveform"
        :key="i"
        :style="{ height: height + 'px' }"
        :class="{ filled: i <= fill * (waveform.length - 1) }"
      />
    </span>
    <span
      v-else
      class="scale"
      aria-hidden="true"
      :style="{ '--fill': fill * 100 + '%' }"
    />
    <input
      v-bind="$attrs"
      type="range"
      v-model.number="value"
      :min="min"
      :max="max"
      :step="step"
    />
  </span>
</template>
<style scoped lang="scss">
.slider {
  --grip: 18px;
  --empty: color-mix(in srgb, var(--text) 31%, transparent);
  display: grid;
  align-items: center;
  position: relative;
  min-width: 0;
  width: 100%;
  height: 44px;
  color: var(--signal);
  border-radius: 10px;
}
.slider:has(:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
/* Match the travel of the native thumb, including both endpoints. */
.waveform,
.scale {
  margin-inline: calc(var(--grip) / 2);
  pointer-events: none;
}
.waveform {
  display: flex;
  align-items: center;
  justify-content: space-between;
  i {
    width: 2px;
    background: var(--empty);
    border-radius: 4px;
    transition: background-color 0.09s;
  }
  .filled {
    background: currentColor;
  }
}
.scale {
  position: relative;
  height: 6px;
  border-radius: 5px;
  background: linear-gradient(
    to right,
    currentColor var(--fill),
    var(--line) var(--fill)
  );
  box-shadow:
    inset 0 1px 2px #29160224,
    0 1px 0 var(--light);
  &::before,
  &::after {
    content: "";
    position: absolute;
    inset: 10px -0.5px auto;
    height: 4px;
    background: linear-gradient(
      to right,
      currentColor var(--fill),
      var(--empty) var(--fill)
    );
    mask: linear-gradient(to right, #000 1px, transparent 1px) left center /
      calc((100% - 1px) / 20) 100% repeat-x;
  }
  &::after {
    height: 7px;
    mask-size: calc((100% - 1px) / 4) 100%;
  }
}
input {
  position: absolute;
  inset: 0;
  appearance: none;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0;
  border: 0;
  background: none;
  box-shadow: none;
  cursor: pointer;
  touch-action: pan-y;
  -webkit-tap-highlight-color: transparent;
  &:hover {
    --zoom: 1.08;
  }
  &:active {
    --zoom: 0.94;
    cursor: grabbing;
  }
  &:disabled {
    cursor: default;
  }
}
@mixin grip {
  appearance: none;
  box-sizing: border-box;
  width: var(--grip);
  height: 26px;
  border-radius: 8px;
  background:
    linear-gradient(#80664e99, #80664e99) calc(50% - 1.5px) center / 1px 10px
      no-repeat,
    linear-gradient(#80664e99, #80664e99) calc(50% + 1.5px) center / 1px 10px
      no-repeat,
    linear-gradient(#fffefa, #f8f2e7);
  border: 0;
  box-shadow:
    inset 0 1px 1px #fff,
    inset 0 -2px 2px #66380520,
    0 0 0 1px #45250336,
    0 1px 2px #2c170532,
    0 4px 8px -2px #21110038;
  transform: scale(var(--zoom, 1));
  transition: transform 0.24s var(--spring);
}
@media (forced-colors: none) {
  input::-webkit-slider-thumb {
    @include grip;
  }
  input::-moz-range-thumb {
    @include grip;
  }
  input::-moz-range-track {
    background: transparent;
  }
}
@media (forced-colors: active) {
  .waveform,
  .scale {
    display: none;
  }
  input {
    appearance: auto;
  }
}
</style>
