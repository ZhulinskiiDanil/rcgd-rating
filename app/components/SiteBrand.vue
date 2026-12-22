<template>
  <NuxtLink to="/" class="signature" aria-label="СПб Demonlist — главная">
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      <path
        d="M2 32 14 9a1.8 1.8 0 0 1 3.3.2l4.3 11.6-6.1 11.4L9 29l-5.3 4a1.1 1.1 0 0 1-1.7-1Zm44 0L34 9a1.8 1.8 0 0 0-3.3.2l-4.3 11.6 6.1 11.4L39 29l5.3 4a1.1 1.1 0 0 0 1.7-1Z"
      />
      <rect
        x="20"
        y="6"
        width="8"
        height="8"
        rx="1.5"
        transform="rotate(45 24 10)"
      />
      <path
        fill="currentColor"
        d="M3 36q5-4 10 0t11 0q5-4 10 0t11 0v5q-5 4-11 0-5-4-10 0t-11 0q-5-4-10 0Z"
      />
    </svg>
    <span>СПб <b>Demonlist</b></span>
  </NuxtLink>
</template>

<style scoped lang="scss">
.signature {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  width: max-content;
  white-space: nowrap;
  font-size: 20px;
  letter-spacing: -0.055em;
  font-weight: 780;
  line-height: 1;
  b {
    font-weight: inherit;
  }
  svg {
    width: 39px;
    height: 39px;
    color: var(--signal);
    overflow: visible;
  }
  rect {
    transform-origin: 24px 10px;
    transform: rotate(45deg);
    transition: transform 0.65s var(--spring);
  }
  &:hover rect {
    transform: translateY(-5px) rotate(225deg);
  }
}
@media (max-width: 1050px) {
  .signature {
    font-size: 17px;
    gap: 6px;
    svg {
      width: 34px;
      height: 34px;
    }
  }
}
@media (max-width: 740px) {
  .signature {
    font-size: 18px;
    b {
      display: none;
    }
  }
}
@media (max-width: 370px) {
  .signature span {
    display: none;
  }
}
</style>
