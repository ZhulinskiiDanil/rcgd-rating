<script setup lang="ts">
const { playful } = useDesign();
</script>
<template>
  <div class="opening" :class="{ pageant: playful }">
    <div class="layout wrap">
      <NuxtLink
        to="/engraving"
        class="monument"
        data-emboss
        aria-label="Смотреть Петербургскую гравюру"
      >
        <img
          :src="playful ? '/scenes/brig.webp' : '/scenes/harbor.webp'"
          fetchpriority="high"
          :alt="
            playful
              ? 'Барельеф с бригом на волнах Невы'
              : 'Барельеф с разводным мостом, Исаакиевским собором и шпилем Адмиралтейства'
          "
        />
        <span class="reveal"
          >Петербургская гравюра <AppIcon name="diagonal" :size="16"
        /></span>
      </NuxtLink>
      <div class="greeting">
        <h1 aria-label="Демонлист Петербурга">
          <span>Демонлист</span>
          <span>Петербурга</span>
        </h1>
        <p>
          Рейтинг уровней Geometry Dash, пройденных игроками Петербурга и
          Ленобласти
        </p>
        <div class="actions">
          <NuxtLink to="/demonlist" class="ts-button"
            >Открыть лист<AppIcon name="arrow" :size="20"
          /></NuxtLink>
          <NuxtLink to="/forecast" class="project"
            >Рассчитать рейтинг<AppIcon name="diagonal" :size="17"
          /></NuxtLink>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped lang="scss">
.opening {
  --stage: clamp(530px, calc(81svh - var(--header)), 814px);
  position: relative;
}
.layout {
  position: relative;
  display: flex;
  align-items: center;
  min-height: var(--stage);
  padding-bottom: clamp(18px, 2.1svh, 32px);
}
.monument {
  --width: min(67.5vw, calc(var(--stage) * 1.53), 1130px);
  position: absolute;
  display: block;
  width: var(--width);
  aspect-ratio: 3/2;
  right: max(-9.5%, -7.2vw);
  top: 47%;
  translate: 0 -50%;
  img {
    width: 100%;
    height: 100%;
    display: block;
    object-fit: contain;
    opacity: 0.94;
    mask-image: linear-gradient(
      to right,
      transparent,
      #000 20%,
      #000 97%,
      transparent
    );
    transition: opacity 0.55s var(--ease);
  }
  .reveal {
    position: absolute;
    bottom: 2%;
    right: 12%;
    color: var(--text);
    font-size: 14px;
    letter-spacing: -0.02em;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    translate: 0 6px;
    opacity: 0;
    transition:
      opacity 0.28s,
      translate 0.42s var(--ease);
    background: var(--glass);
    padding: 9px 14px;
    backdrop-filter: blur(14px);
    border-radius: 16px;
    box-shadow: var(--lift), var(--glint);
  }
  &:focus-visible .reveal {
    opacity: 1;
    translate: 0 0;
  }
  &[data-lit] img {
    opacity: 0;
  }
}
@media (hover: hover) {
  .monument:hover .reveal {
    opacity: 1;
    translate: 0 0;
    transition-delay: 0.27s;
  }
}
:root[data-theme="dark"] .monument img {
  opacity: 0.42;
}
:root[data-theme="dark"] .monument[data-lit] img {
  opacity: 0;
}
.greeting {
  position: relative;
  max-width: 51%;
  padding-bottom: 8px;
  pointer-events: none;
}
.greeting > * {
  pointer-events: auto;
}
h1 {
  font: 720 clamp(51px, min(7.05vw, 11.4svh), 103px)/0.95 var(--display);
  letter-spacing: -0.056em;
  margin-left: -0.04em;
  span {
    display: block;
    white-space: nowrap;
    animation: unveil 0.95s var(--ease) backwards;
  }
  span + span {
    animation-delay: 0.11s;
  }
}
@keyframes unveil {
  from {
    opacity: 0;
    translate: 0 17px;
    filter: blur(8px);
  }
  60% {
    filter: blur(0);
  }
}
.greeting p {
  margin-top: clamp(23px, 3.8svh, 36px);
  max-width: 21.8em;
  font-size: clamp(16px, 1.35vw, 20px);
  line-height: 1.47;
  letter-spacing: -0.022em;
  color: color-mix(in srgb, var(--text) 78%, transparent);
  animation: focus-in 0.87s 0.19s var(--ease) backwards;
}
.actions {
  margin-top: clamp(24px, 4.4svh, 42px);
  display: flex;
  align-items: center;
  gap: clamp(18px, 2.05vw, 36px);
  animation: focus-in 0.85s 0.25s var(--ease) backwards;
}
.actions a {
  white-space: nowrap;
}
.ts-button {
  padding: 0 23px;
  min-height: 55px;
  gap: 22px;
  font-size: 16px;
  letter-spacing: -0.022em;
  border-radius: var(--control);
  svg {
    transition: transform 0.38s var(--spring);
  }
  &:hover {
    transform: translateY(-2px);
    svg {
      transform: translateX(4px);
    }
  }
}
.project {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 16px;
  font-weight: 545;
  padding: 10px 0;
  svg {
    transition: transform 0.38s var(--spring);
  }
  &:hover {
    color: var(--accent);
    svg {
      transform: translate(1px, -2px);
    }
  }
}
.pageant {
  --stage: clamp(548px, calc(82svh - var(--header)), 810px);
  .layout {
    justify-content: flex-end;
  }
  .greeting {
    width: 51.5%;
    max-width: none;
    padding-bottom: 24px;
  }
  .monument {
    aspect-ratio: 1;
    width: min(45vw, calc(var(--stage) * 0.935), 710px);
    right: auto;
    left: -2%;
    top: 47%;
  }
  .reveal {
    left: 10%;
    right: auto;
  }
  .monument img {
    mask-image: none;
  }
  .monument::after {
    content: "";
    position: absolute;
    inset: 0;
    mask: url("/scenes/vermilion.svg") center/contain no-repeat;
    mask-mode: luminance;
    opacity: 0.56;
    background: #af301e;
    transition: opacity 0.55s;
  }
  .monument[data-lit]::after {
    opacity: 0;
  }
  h1 {
    font-size: clamp(54px, min(6.88vw, 11.6svh), 99px);
    transform: rotate(-2.2deg);
    width: fit-content;
  }
  h1 span + span {
    width: fit-content;
    margin: 0.015em 0 0 0.35em;
    font: 735 1em/0.98 var(--display);
    letter-spacing: -0.055em;
  }
  p,
  .actions {
    margin-left: clamp(12px, 4.2vw, 64px);
  }
}
:root[data-theme="light"],
:root[data-design="sails"] {
  h1 span + span {
    color: var(--accent);
  }
  .ts-button {
    background: var(--accent);
    color: var(--on-accent);
  }
}
@media (min-width: 741px) and (max-width: 980px) {
  .opening {
    --stage: clamp(438px, 57vw, 546px);
  }
  h1 {
    font-size: 7.18vw;
  }
  .greeting p {
    max-width: 36vw;
    font-size: 16px;
    margin-top: 22px;
  }
  .actions {
    gap: 15px;
    margin-top: 25px;
  }
  .ts-button,
  .project {
    font-size: 14px;
    gap: 6px;
  }
  .ts-button {
    padding: 0 16px;
    min-height: 48px;
  }
  .monument {
    right: -6.5%;
  }
  .pageant {
    .monument {
      width: 47vw;
      top: 48%;
    }
    h1 {
      font-size: 7.14vw;
    }
    p,
    .actions {
      margin-left: 16px;
    }
  }
}
@media (max-width: 740px) {
  .opening,
  .pageant {
    --stage: clamp(540px, calc(85svh - var(--header)), 865px);
  }
  .layout,
  .pageant .layout {
    flex-direction: column;
    justify-content: center;
    gap: clamp(4px, 1.25svh, 18px);
    padding-bottom: clamp(29px, 5svh, 70px);
  }
  .monument,
  .pageant .monument {
    width: min(106vw, calc(49svh * 1.5), 688px);
    translate: 0;
    position: relative;
    inset: auto;
    flex-shrink: 0;
  }
  .monument {
    margin: -5px 0 0 1.5%;
  }
  .pageant .monument {
    width: min(85vw, 41svh, 455px);
  }
  .greeting,
  .pageant .greeting {
    padding: 0;
    width: 100%;
    max-width: 100%;
    text-align: center;
  }
  h1,
  .pageant h1 {
    margin: 0 auto;
    font-size: clamp(42px, min(13.45vw, 8.52svh), 82px);
    line-height: 0.96;
  }
  .pageant h1 span + span {
    margin-left: 0.16em;
  }
  .pageant h1 {
    translate: -0.08em 0;
  }
  .greeting p,
  .pageant .greeting p {
    font-size: clamp(15px, 3.1vw, 18px);
    margin: clamp(16px, 2.5svh, 26px) auto 0;
    max-width: 22em;
    text-wrap: balance;
  }
  .actions,
  .pageant .actions {
    justify-content: center;
    margin: clamp(21px, 3svh, 32px) auto 0;
    gap: clamp(15px, 4.1vw, 25px);
  }
  .ts-button,
  .project {
    font-size: clamp(14px, 3.6vw, 16px);
    gap: 7px;
  }
  .ts-button {
    padding: 0 17px;
    min-height: 49px;
    gap: 12px;
  }
  .monument .reveal {
    font-size: 12px;
  }
}
@media (max-width: 374px) {
  .ts-button,
  .project {
    font-size: 13px;
    gap: 6px;
  }
  .ts-button {
    min-height: 46px;
    padding: 0 12px;
  }
  .actions,
  .pageant .actions {
    gap: 13px;
  }
  h1,
  .pageant h1 {
    font-size: 13.6vw;
  }
  .monument {
    width: min(101vw, 60svh);
  }
  .pageant .monument {
    width: min(76vw, 38svh);
  }
}
</style>
