<script setup lang="ts">
const route = useRoute();
const { data: session } = await useAccount();
const user = computed(() => session.value?.user);
const { data: visibility, refresh: refreshVisibility } = await useFetch(
  "/api/visibility",
  { key: "visibility" },
);
const { design, preference, playful } = useDesign();
const theme = useCookie<"light" | "dark">("spb-theme", {
  default: () => "light",
  sameSite: "lax",
  maxAge: 31536000,
});
const dark = computed(() => theme.value === "dark");
provide("spb-dark", dark);
const discs = computed(() => route.path === "/disc");
const gallery = computed(() => route.path === "/engraving");
const home = computed(() => route.path === "/");
const soundLevel = useState("river-volume", () => 0.46);
const listening = useState("river-enabled", () => false);
const panel = ref<"menu" | "design" | null>(null);
const menuButton = ref<HTMLButtonElement>();
const designButton = ref<HTMLButtonElement>();
const finder = ref<{ open: () => void; close: () => void }>();
const top = ref<HTMLElement>();
const navigation = computed(() => [
  { to: "/demonlist", text: "Демонлист", icon: "list" },
  { to: "/players", text: "Игроки", icon: "users" },
  { to: "/districts", text: "Районы", icon: "map" },
  { to: "/changelog", text: "История", icon: "history" },
  { to: "/forecast", text: "Будущий рейтинг", icon: "forecast" },
  { to: "/rules", text: "Правила", icon: "book" },
  ...(!visibility.value?.newsHidden
    ? [{ to: "/news", text: "Новости", icon: "news" }]
    : []),
  { to: "/administration", text: "Администрация", icon: "shield" },
  ...(user.value?.headAdmin ||
  user.value?.seniorAdmin ||
  user.value?.permissions.length
    ? [{ to: "/admin", text: "Админка", icon: "sliders" }]
    : []),
]);
const active = (path: string) =>
  route.path === path ||
  route.path.startsWith(path + "/") ||
  (path === "/demonlist" && route.path.startsWith("/levels/"));

function setTheme() {
  changeView(() => {
    theme.value = dark.value ? "light" : "dark";
  });
}
function applyDesign(next: Design) {
  preference.value = next;
  if (design.value === next) return;
  changeView(() => {
    design.value = next;
  });
}
function choose(next: Design) {
  closePanel();
  // Do not navigate or discard open forms when switching art direction.
  if (route.query.design !== undefined) {
    navigateTo(
      {
        path: route.path,
        query: { ...route.query, design: next },
        hash: route.hash,
      },
      { replace: true },
    );
  } else applyDesign(next);
}
watch(
  () => route.query.design,
  (name) => {
    if (isDesign(name)) applyDesign(name);
  },
  { immediate: true },
);
watch(
  () => route.path,
  () => {
    panel.value = null;
    finder.value?.close();
    refreshVisibility();
  },
);
function closePanel() {
  if (panel.value)
    (panel.value === "menu" ? menuButton : designButton).value?.focus({
      preventScroll: true,
    });
  panel.value = null;
}
function togglePanel(next: typeof panel.value) {
  panel.value = panel.value === next ? null : next;
}
function outside(event: Event) {
  if (event.target instanceof Node && !top.value?.contains(event.target))
    panel.value = null;
}
function search() {
  panel.value = null;
  finder.value?.open();
}
function shortcut(e: KeyboardEvent) {
  if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
  if ((e.metaKey || e.ctrlKey) && e.code === "KeyK") {
    e.preventDefault();
    search();
  }
}
onMounted(() => {
  document.addEventListener("pointerdown", outside);
  document.addEventListener("focusin", outside);
  document.addEventListener("keydown", shortcut);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", outside);
  document.removeEventListener("focusin", outside);
  document.removeEventListener("keydown", shortcut);
});
useHead(() => ({
  htmlAttrs: {
    "data-theme": dark.value ? "dark" : "light",
    "data-design": design.value,
  },
  meta: [
    {
      name: "theme-color",
      content: dark.value
        ? playful.value
          ? "#171818"
          : "#1c1b19"
        : playful.value
          ? "#fff1d2"
          : "#f5e7d4",
    },
  ],
}));
</script>
<template>
  <div
    class="app"
    :class="{
      homepage: home,
      festival: playful,
      exhibition: gallery,
      pressings: discs,
    }"
  >
    <a class="skip-link" href="#main-content">Перейти к содержимому</a>
    <div
      v-if="!gallery && !discs"
      :class="home ? 'dawn grain' : 'site-haze grain'"
      aria-hidden="true"
    />
    <ReliefWall
      v-if="!discs"
      :dark="dark"
      :home="home && route.query.hero === 'city'"
    />
    <header ref="top" class="masthead wrap" @keydown.esc="closePanel">
      <div class="brand-zone">
        <SiteBrand v-if="!gallery" @click="panel = null" /><AmbientSwitch />
      </div>
      <nav class="navigation glass" aria-label="Основная навигация">
        <NuxtLink
          v-for="item in navigation.slice(0, 3)"
          :key="item.to"
          :to="item.to"
          class="nav-link"
          :class="{ selected: active(item.to) }"
          :aria-current="active(item.to) ? 'page' : undefined"
          @click="panel = null"
          >{{ item.text }}</NuxtLink
        >
        <button
          ref="menuButton"
          class="nav-link menu-toggle bare"
          :aria-label="panel === 'menu' ? 'Закрыть меню' : 'Открыть меню'"
          aria-controls="extra-menu"
          :class="{
            selected: navigation.slice(3).some((item) => active(item.to)),
          }"
          :aria-expanded="panel === 'menu'"
          @click="togglePanel('menu')"
        >
          <span class="desktop">Ещё</span><span class="mobile">Меню</span>
          <AppIcon name="down" :size="15" />
        </button>
        <span class="hairline" />
        <button
          class="quick-find bare"
          title="Поиск по сайту (Ctrl + K)"
          aria-label="Поиск по сайту"
          @click="search"
        >
          <AppIcon name="search" :size="20" />
        </button>
        <Transition name="drop">
          <div
            v-show="panel === 'menu'"
            class="pocket menu-pocket"
            id="extra-menu"
          >
            <NuxtLink
              v-for="(item, i) in navigation"
              :key="item.to"
              :to="item.to"
              :class="{ 'mobile-row': i < 3, selected: active(item.to) }"
              :aria-current="active(item.to) ? 'page' : undefined"
              @click="panel = null"
            >
              <AppIcon :name="item.icon" :size="18" />{{ item.text }}
            </NuxtLink>
          </div>
        </Transition>
      </nav>
      <div class="header-actions">
        <button
          ref="designButton"
          class="appearance puck glass"
          title="Оформление"
          aria-label="Оформление"
          aria-controls="appearance-panel"
          :aria-expanded="panel === 'design'"
          @click="togglePanel('design')"
        >
          <AppIcon name="palette" :size="21" />
        </button>
        <Transition name="drop">
          <section
            v-show="panel === 'design'"
            id="appearance-panel"
            class="pocket look-pocket"
            aria-label="Оформление сайта"
          >
            <div class="looks">
              <button
                v-for="item in designs"
                :key="item.id"
                class="bare"
                :aria-pressed="design === item.id"
                @click="choose(item.id)"
              >
                <span :class="item.id"
                  ><img
                    :src="
                      item.id === 'neva'
                        ? '/scenes/harbor.webp'
                        : '/scenes/brig.webp'
                    "
                    alt=""
                    loading="lazy"
                /></span>
                {{ item.title }}
                <AppIcon v-if="design === item.id" name="check" :size="15" />
              </button>
            </div>
            <label v-if="listening" class="volume"
              >Громкость
              <input
                v-model.number="soundLevel"
                type="range"
                min="0.03"
                max="1"
                step=".01"
                aria-label="Громкость звуков Невы"
              />
            </label>
            <NuxtLink
              class="gallery-link"
              :to="gallery ? '/' : '/engraving'"
              @click="panel = null"
            >
              <AppIcon :name="gallery ? 'back' : 'brush'" :size="17" />{{
                gallery ? "На главную" : "Петербургская гравюра"
              }}<AppIcon name="diagonal" :size="15" />
            </NuxtLink>
            <NuxtLink
              class="gallery-link"
              :to="discs ? '/' : '/disc'"
              @click="panel = null"
            >
              <AppIcon :name="discs ? 'back' : 'disc'" :size="17" />{{
                discs ? "На главную" : "Коллекция дисков"
              }}<AppIcon name="diagonal" :size="15" />
            </NuxtLink>
            <button
              class="theme-toggle bare"
              role="switch"
              :aria-checked="dark"
              @click="setTheme"
            >
              <AppIcon name="moon" :size="17" /> Тёмная тема
              <i aria-hidden="true" />
            </button>
          </section>
        </Transition>
        <NuxtLink
          v-if="gallery"
          to="/"
          aria-label="На главную"
          class="gallery-exit bare"
          ><AppIcon name="close" :size="19"
        /></NuxtLink>
        <NuxtLink
          v-else
          :to="user ? '/account' : '/login'"
          :aria-label="user ? 'Мой профиль' : 'Войти'"
          class="account-link"
          :class="{ member: !!user }"
          @click="panel = null"
        >
          <UserAvatar
            v-if="user"
            :name="user.nickname || user.login"
            :url="user.avatar"
          />
          <template v-else
            ><AppIcon name="user" :size="17" /><span>Войти</span></template
          >
        </NuxtLink>
      </div>
    </header>
    <main id="main-content" tabindex="-1"><NuxtPage /></main>
    <ClientOnly><SiteSearch ref="finder" /><EntityEditorDialog /></ClientOnly>
    <footer v-if="!gallery && !discs" class="colophon">
      <div class="wrap foot-inner">
        <div class="footer-brand">
          <SiteBrand />
          <p>Санкт-Петербург и Ленинградская область</p>
        </div>
        <div class="foot-links">
          <NuxtLink to="/rules">Правила рейтинга</NuxtLink>
          <NuxtLink to="/administration">Администрация</NuxtLink>
          <a href="https://demonlist.org" target="_blank" rel="noopener"
            >Global Demonlist <AppIcon name="diagonal" :size="15"
          /></a>
          <a
            href="https://coreboard.pythonanywhere.com/main/levels"
            target="_blank"
            rel="noopener"
            >Coreboard <AppIcon name="diagonal" :size="15"
          /></a>
        </div>
        <div
          class="foot-choice segmented"
          role="group"
          aria-label="Оформление сайта"
        >
          <button
            v-for="item in designs"
            :key="item.id"
            :aria-pressed="design === item.id"
            @click="choose(item.id)"
          >
            <AppIcon :name="item.icon" :size="17" />{{ item.title }}
          </button>
        </div>
      </div>
    </footer>
  </div>
</template>
<style scoped lang="scss">
.app {
  position: relative;
  isolation: isolate;
}
.site-haze {
  z-index: -2;
}
.dawn {
  position: absolute;
  inset: 0 0 auto;
  height: clamp(658px, 97svh, 1180px);
  z-index: -2;
  pointer-events: none;
  mask-image: linear-gradient(to top, transparent, #000 22%);
  background:
    radial-gradient(ellipse at 71% 21%, #fffdf7a8, transparent 58%),
    radial-gradient(ellipse 66% 64% at 15% 1%, #e0dbcf99, transparent 73%),
    linear-gradient(124deg, #eeeae0 30%, #e9e4d8 67%, #d1c9b9);
}
.festival .dawn {
  background:
    radial-gradient(ellipse at 12% 65%, #f1e0c8 2%, transparent 53%),
    radial-gradient(ellipse at 70% 14%, #fffdf3aa, transparent 67%),
    linear-gradient(137deg, #e1c8a9, #f2e9d8 43%, #f5eedf 82%, #e2d5bf);
}
:root[data-theme="dark"] {
  .dawn {
    background:
      radial-gradient(ellipse at 77% 28%, #41413f, transparent 55%),
      linear-gradient(to bottom, #272724, var(--bg));
  }
  .festival .dawn {
    background:
      radial-gradient(ellipse at 27% 26%, #40403e, transparent 53%),
      linear-gradient(144deg, #1b1b1b, #202121);
  }
}
.masthead {
  position: relative;
  z-index: 20;
  display: grid;
  grid-template-columns: 1fr max-content 1fr;
  align-items: center;
  height: var(--header);
  gap: 10px;
}
.brand-zone {
  display: flex;
  align-items: center;
  gap: clamp(7px, 1.25vw, 20px);
}
.volume {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 12px;
  padding: 8px 2px 0;
  border-top: 1px solid var(--line);
  font-size: 14px;
}
.volume input {
  flex: 1;
  min-width: 0;
  min-height: 32px;
  padding: 0;
  accent-color: var(--accent);
  box-shadow: none;
  background: none;
  border: 0;
}
@media (min-width: 741px) and (max-width: 970px), (max-width: 473px) {
  .brand-zone {
    gap: 4px;
  }
  .brand-zone :deep(.signature span) {
    display: none;
  }
}
@media (max-width: 360px) {
  .brand-zone {
    gap: 2px;
  }
  .brand-zone :deep(.signature svg) {
    width: 29px;
    height: 29px;
  }
}
.navigation {
  position: relative;
  display: flex;
  align-items: center;
  padding: 6px;
  border-radius: calc(var(--control) + 6px);
  gap: 1px;
  min-height: 54px;
}
.nav-link,
.quick-find {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 16px;
  height: 42px;
  font-size: 15px;
  line-height: 1;
  font-weight: 555;
  border-radius: var(--control);
  transition:
    background 0.22s,
    color 0.22s;
  &:hover,
  &[aria-expanded="true"] {
    background: color-mix(in srgb, var(--text) 6%, transparent);
  }
  &.selected {
    background: var(--surface);
    box-shadow: var(--lift), var(--glint);
    font-weight: 655;
  }
}
.menu-toggle {
  svg {
    transition: transform 0.35s var(--spring);
  }
  &[aria-expanded="true"] svg {
    transform: rotate(180deg);
  }
}
.hairline {
  width: 1px;
  height: 20px;
  background: var(--line);
  margin-inline: 4px;
}
.quick-find {
  width: 42px;
  padding: 0;
}
.header-actions {
  display: flex;
  gap: 10px;
  justify-self: end;
  align-items: center;
  position: relative;
}
.appearance {
  width: 44px;
  height: 44px;
  border-radius: var(--control);
  position: relative;
  svg {
    transition: transform 0.5s var(--spring);
  }
  &:hover svg,
  &[aria-expanded="true"] svg {
    transform: rotate(-17deg);
  }
}
.account-link {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--ink);
  color: var(--on-ink);
  padding: 0 19px;
  height: 44px;
  border-radius: var(--control);
  font-size: 15px;
  font-weight: 590;
  box-shadow:
    inset 0 1px 2px #ffffff38,
    0 1px 2px rgb(var(--umber) / 0.1),
    0 6px 12px -4px rgb(var(--umber) / 0.17);
  transition:
    transform 0.35s var(--spring),
    box-shadow 0.3s;
  &:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow);
  }
  &.member {
    padding: 3px;
    background: var(--surface);
    border-radius: 50%;
    img {
      width: 38px;
      height: 38px;
    }
  }
}
.pocket {
  position: absolute;
  z-index: 2;
  top: calc(100% + 10px);
  right: 0;
  background: color-mix(in srgb, var(--surface) 96%, transparent);
  backdrop-filter: blur(22px) saturate(135%);
  box-shadow: var(--glint), var(--floating);
  border-radius: 22px;
  padding: 8px;
  max-height: calc(100dvh - var(--header) - 12px);
  overflow: auto;
  transform-origin: 82% top;
}
.menu-pocket {
  width: 225px;
  a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 14px;
    border-radius: 14px;
    font-size: 15px;
    font-weight: 540;
    transition: background 0.2s;
  }
  a svg {
    color: var(--muted);
    flex-shrink: 0;
  }
  a:hover,
  a.selected {
    background: var(--surface-raised);
  }
  a.selected {
    color: var(--accent);
  }
  .mobile-row {
    display: none;
  }
}
.mobile {
  display: none;
}
.look-pocket {
  width: min(310px, calc(100vw - var(--gutter) * 2));
  padding: 14px;
}
.looks {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  button {
    display: block;
    text-align: left;
    font-size: 14px;
    border-radius: 14px;
  }
  span {
    display: grid;
    place-items: center;
    overflow: hidden;
    height: 92px;
    border-radius: 14px;
    background: linear-gradient(135deg, #f3f2e8, #dbd5c8);
    margin-bottom: 7px;
  }
  .sails {
    background: linear-gradient(130deg, #fff5e3, #dfbe9e);
  }
  img {
    width: 100%;
    height: 90px;
    object-fit: contain;
    transition: transform 0.4s var(--spring);
  }
  button:hover img {
    transform: translateY(-2px) rotate(4deg) scale(1.05);
  }
  [aria-pressed="true"] {
    color: var(--accent);
    span {
      outline: 2px solid currentColor;
      outline-offset: 1px;
    }
  }
}
.theme-toggle {
  width: 100%;
  margin-top: 12px;
  padding: 14px 2px 2px;
  border-top: 1px solid var(--line);
  font-size: 14px;
  i {
    position: relative;
    background: var(--line);
    border-radius: 30px;
    width: 40px;
    height: 24px;
    margin-left: auto;
    transition: background 0.3s;
  }
  i::before {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: white;
    box-shadow: 0 1px 4px #0002;
    transition: transform 0.35s var(--spring);
  }
  &[aria-checked="true"] i {
    background: var(--accent);
    &::before {
      transform: translateX(16px);
    }
  }
}
.drop-enter-active {
  transition:
    opacity 0.24s,
    filter 0.32s,
    transform 0.38s var(--ease);
}
.drop-leave-active {
  transition:
    opacity 0.15s,
    filter 0.18s,
    transform 0.18s;
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  filter: blur(5px);
  transform: translateY(-10px) scale(0.96);
}
.colophon {
  background: linear-gradient(
    to bottom,
    transparent,
    color-mix(in srgb, var(--sky) 33%, transparent)
  );
  font-size: 14px;
}
.foot-inner {
  padding: 42px 0 58px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  border-top: 1px solid var(--line);
}
.footer-brand p {
  color: var(--muted);
  margin: 7px 0 0;
}
.foot-links {
  display: grid;
  grid-template-columns: auto auto;
  gap: 10px 32px;
  font-weight: 515;
  a:hover {
    color: var(--accent);
  }
}
.foot-choice {
  white-space: nowrap;
  align-self: center;
}
@media (max-width: 1050px) {
  .nav-link {
    font-size: 14px;
    padding-inline: 11px;
  }
  .header-actions {
    gap: 7px;
  }
  .account-link {
    padding-inline: 15px;
  }
  .foot-inner {
    flex-wrap: wrap;
  }
}
@media (max-width: 880px) {
  .nav-link {
    padding-inline: 9px;
  }
  .navigation {
    min-height: 48px;
    padding: 4px;
  }
  .account-link:not(.member) {
    padding: 0;
    width: 44px;
    justify-content: center;
    span {
      display: none;
    }
  }
  .foot-inner {
    padding-block: 30px;
  }
}
@media (max-width: 740px) {
  .masthead {
    grid-template-columns: 1fr max-content 1fr;
    gap: 0;
  }
  .navigation {
    min-height: 44px;
    position: relative;
    border-radius: 18px;
    padding: 3px;
  }
  .festival .navigation {
    border-radius: 30px;
  }
  .desktop,
  .nav-link:not(button) {
    display: none;
  }
  .mobile,
  .menu-pocket .mobile-row {
    display: flex;
  }
  .nav-link {
    padding: 0 8px 0 12px;
    height: 38px;
    font-size: 15px;
  }
  .quick-find {
    width: 38px;
    height: 38px;
  }
  .hairline {
    margin: 0 1px;
  }
  .account-link,
  .account-link:not(.member),
  .appearance {
    width: 38px;
    height: 38px;
  }
  .account-link:not(.member) {
    padding: 0;
    justify-content: center;
  }
  .account-link.member img {
    width: 32px;
    height: 32px;
  }
  .header-actions {
    gap: 6px;
  }
  .menu-pocket {
    width: min(294px, calc(100vw - 2 * var(--gutter)));
    left: 50%;
    right: auto;
    translate: -50% 0;
    top: calc(100% + 10px);
    transform-origin: center top;
  }
  .look-pocket {
    top: calc(100% + 14px);
  }
  .foot-links {
    grid-template-columns: auto auto;
    gap: 12px 24px;
  }
}
@media (max-width: 360px) {
  .appearance,
  .account-link:not(.member) {
    width: 34px;
    height: 36px;
    border-radius: 14px;
  }
  .header-actions {
    gap: 4px;
  }
  .nav-link {
    padding-inline: 7px 4px;
  }
  .foot-links {
    gap: 10px 16px;
    font-size: 13px;
  }
}
.gallery-link {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  min-height: 44px;
  margin-top: 10px;
  border-top: 1px solid var(--line);
  font-weight: 550;
  padding: 8px 2px 0;
}
.gallery-link :last-child {
  margin-left: auto;
}
.gallery-link:hover {
  color: var(--accent);
}
.pressings {
  background: #f6f4ee;
  #main-content {
    width: 100%;
    padding: 0;
  }
  .masthead {
    position: absolute;
    inset: 0 0 auto;
    width: calc(100% - var(--gutter) * 2);
    pointer-events: none;
  }
  .masthead > * {
    pointer-events: auto;
  }
}
:root[data-theme="dark"] .pressings {
  background: #121213;
}
.exhibition {
  --studio: #cac9c4;
  --text: #161616;
  background: var(--studio);
  #main-content {
    padding: 0;
    width: 100%;
  }
  .masthead {
    position: fixed;
    inset: 0 0 auto;
    display: flex;
    justify-content: flex-end;
    gap: 4px;
    width: auto;
    height: auto;
    margin: clamp(10px, 1.3vw, 26px) clamp(12px, 1.7vw, 34px);
    pointer-events: none;
    & > * {
      pointer-events: auto;
    }
  }
  .brand-zone {
    margin-right: auto;
  }
  .appearance,
  .navigation {
    background: none;
    box-shadow: none;
    border: 0;
    backdrop-filter: none;
    padding: 0;
    min-height: 0;
  }
  .appearance,
  .gallery-exit {
    width: 37px;
    height: 40px;
    display: grid;
    place-items: center;
  }
  .header-actions {
    gap: 1px;
  }
  .navigation .nav-link:not(button),
  .quick-find,
  .hairline,
  .desktop {
    display: none;
  }
  .mobile,
  .menu-pocket .mobile-row {
    display: flex;
  }
  .nav-link {
    font-size: 14px;
    font-weight: 510;
    padding: 0 8px;
    gap: 7px;
  }
  .menu-pocket {
    right: -70px;
    left: auto;
    translate: 0;
    transform-origin: top right;
    font-size: 15px;
  }
}
:root[data-theme="dark"] .exhibition {
  --studio: #252626;
  --text: #f7f6f1;
}
</style>
