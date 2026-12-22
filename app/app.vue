<script setup lang="ts">
const { data: session } = await useAccount();
const user = computed(() => session.value?.user);
const route = useRoute(),
  menuOpen = ref(false);
const preference = useCookie<"light" | "dark">("spb-theme", {
  default: () => "dark",
  sameSite: "lax",
  maxAge: 31536000,
});
const theme = computed(() => (preference.value === "dark" ? "dark" : "light"));
const toggleTheme = () => {
  preference.value = theme.value === "light" ? "dark" : "light";
};
watch(
  () => route.path,
  () => {
    menuOpen.value = false;
  },
);
useHead(() => ({
  htmlAttrs: { "data-theme": theme.value },
  meta: [
    {
      name: "theme-color",
      content: theme.value === "dark" ? "#0b141f" : "#f1f4f6",
    },
  ],
}));
const { data: visibility, refresh: refreshVisibility } = await useFetch(
  "/api/visibility",
  { key: "visibility" },
);
watch(
  () => route.path,
  () => refreshVisibility(),
);
const navigation = computed(() => [
  { to: "/demonlist", text: "Демонлист" },
  { to: "/players", text: "Игроки" },
  { to: "/districts", text: "Районы" },
  { to: "/changelog", text: "История" },
  { to: "/rules", text: "Правила" },
  { to: "/forecast", text: "Будущий рейтинг" },
  { to: "/administration", text: "Администрация" },
  ...(!visibility.value?.newsHidden ? [{ to: "/news", text: "Новости" }] : []),
]);
const active = (path: string) =>
  path === "/demonlist"
    ? route.path === "/demonlist" || route.path.startsWith("/levels/")
    : route.path === path || route.path.startsWith(path + "/");
</script>
<template>
  <div class="app" :class="'theme-' + theme">
    <a href="#main-content" class="skip-link">Перейти к содержимому</a>
    <header class="site-header" @keydown.esc="menuOpen = false">
      <div class="header-inner">
        <NuxtLink to="/" class="brand" aria-label="СПб Demonlist — главная">
          <img
            class="brand-logo"
            src="/spb-crest.webp"
            width="64"
            height="64"
            alt=""
            aria-hidden="true"
          />
          <span><strong>СПб Demonlist</strong></span>
        </NuxtLink>
        <nav
          id="site-navigation"
          :class="{ open: menuOpen }"
          aria-label="Основная навигация"
        >
          <NuxtLink
            v-for="item in navigation"
            :key="item.to"
            :to="item.to"
            :class="{ selected: active(item.to) }"
            :aria-current="active(item.to) ? 'page' : undefined"
            >{{ item.text }}</NuxtLink
          >
          <NuxtLink
            v-if="
              user?.headAdmin || user?.seniorAdmin || user?.permissions.length
            "
            to="/admin"
            :class="{ selected: active('/admin') }"
            >Админка</NuxtLink
          >
        </nav>
        <div class="header-actions">
          <button
            class="theme-toggle"
            :aria-label="
              theme === 'light'
                ? 'Включить тёмную тему'
                : 'Включить светлую тему'
            "
            :title="theme === 'light' ? 'Тёмная тема' : 'Светлая тема'"
            @click="toggleTheme"
          >
            <AppIcon :name="theme === 'light' ? 'moon' : 'sun'" :size="21" />
          </button>
          <NuxtLink
            :to="user ? '/account' : '/login'"
            :aria-label="user ? 'Мой профиль' : 'Войти'"
            class="account-link"
            :class="{ 'is-signed-in': user }"
            ><UserAvatar
              v-if="user"
              :name="user.nickname || user.login"
              :url="user.avatar"
            /><span v-if="!user">Войти</span></NuxtLink
          >
          <button
            class="menu-toggle"
            :aria-expanded="menuOpen"
            aria-controls="site-navigation"
            :aria-label="menuOpen ? 'Закрыть меню' : 'Открыть меню'"
            @click="menuOpen = !menuOpen"
          >
            <AppIcon :name="menuOpen ? 'close' : 'menu'" />
          </button>
        </div>
      </div>
    </header>
    <main id="main-content" tabindex="-1"><NuxtPage /></main>
    <ClientOnly><EntityEditorDialog /></ClientOnly>
    <footer>
      <div class="footer-brand">
        СПб Demonlist<span>Санкт-Петербург и Ленинградская область</span>
      </div>
      <div class="footer-links">
        <NuxtLink to="/administration">Администрация</NuxtLink
        ><NuxtLink to="/rules">Правила рейтинга</NuxtLink
        ><a href="https://demonlist.org" target="_blank" rel="noopener"
          >Global Demonlist <AppIcon name="external" :size="13" /></a
        ><a
          href="https://coreboard.pythonanywhere.com/main/levels"
          target="_blank"
          rel="noopener"
          >Coreboard <AppIcon name="external" :size="13"
        /></a>
      </div>
    </footer>
  </div>
</template>
<style scoped lang="scss">
@font-face {
  font-family: "Golos Text";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url("/fonts/golos-400.ttf") format("truetype");
}
@font-face {
  font-family: "Golos Text";
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url("/fonts/golos-600.ttf") format("truetype");
}
@font-face {
  font-family: "Golos Text";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url("/fonts/golos-700.ttf") format("truetype");
}
@font-face {
  font-family: "Unbounded";
  font-style: normal;
  font-weight: 600;
  font-display: swap;
  src: url("/fonts/unbounded-600.ttf") format("truetype");
}
:global(:root) {
  --bg: #f4f6f7;
  --surface: #fff;
  --surface-raised: #ebeff3;
  --text: #122536;
  --muted: #516577;
  --accent: #175f88;
  --accent-soft: #deedf5;
  --on-accent: #fff;
  --warm: #89500f;
  --warm-soft: #f9ecd4;
  --line: #d6dfe5;
  --radius: 10px;
  --success: #067354;
  --danger: #a73244;
  --danger-soft: #ffe9ed;
  --shadow: none;
  --art-text: #fff;
  --art-bg: #14283c;
  --silver: #456583;
  --bronze: #945339;
  --hero-opacity: 0.8;
  --hero-filter: none;
  color-scheme: light;
  background: var(--bg);
  scroll-behavior: smooth;
}
:global(html[data-theme="dark"]) {
  --bg: #0b141f;
  --surface: #111f2e;
  --surface-raised: #192c3e;
  --text: #f2f6fa;
  --muted: #a3b6c8;
  --accent: #9dcced;
  --accent-soft: #203c54;
  --on-accent: #0c1a28;
  --warm: #f2c487;
  --warm-soft: #3c3125;
  --line: #26394b;
  --success: #6ee0ae;
  --danger: #ff9ba7;
  --danger-soft: #48212c;
  --silver: #bdcfe0;
  --bronze: #daa37e;
  --hero-opacity: 0.7;
  --hero-filter: brightness(0.5);
  color-scheme: dark;
}
:global(.entity-id) {
  white-space: nowrap;
  overflow-wrap: normal;
  word-break: normal;
}
:global(body) {
  margin: 0;
}
:global(*) {
  box-sizing: border-box;
}
.app {
  min-height: 100vh;
  color: var(--text);
  background: var(--bg);
  font:
    16px/1.52 "Golos Text",
    sans-serif;
  font-variant-numeric: tabular-nums;
}
:where(.app) :deep(:where(a)) {
  color: inherit;
  text-decoration: none;
}
:where(.app) :deep(:where(a:hover)) {
  color: var(--accent);
}
:where(.app) :deep(:where(button, input, select, textarea)) {
  font: inherit;
  max-width: 100%;
}
:where(.app) :deep(:where(button, .button)) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  cursor: pointer;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: var(--surface-raised);
  color: var(--text);
  padding: 12px 18px;
  font-weight: 600;
  transition:
    background 0.15s,
    border-color 0.15s;
}
:where(.app) :deep(:where(button:hover, .button:hover)) {
  background: var(--accent-soft);
  border-color: var(--accent);
}
:where(.app) :deep(:where(button.primary, .button.primary)) {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--on-accent);
}
:where(.app) :deep(:where(button:disabled)) {
  opacity: 0.45;
  cursor: not-allowed;
}
:where(.app) :deep(:where(input, select, textarea)) {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 7px;
  background: var(--surface);
  color: var(--text);
}
:where(.app) :deep(:where(input[type="checkbox"], input[type="radio"])) {
  width: 18px;
  height: 18px;
  accent-color: var(--accent);
}
:where(.app) :deep(:where(input::placeholder, textarea::placeholder)) {
  color: var(--muted);
  opacity: 0.8;
}
:where(.app) :deep(:where(label)) {
  display: grid;
  gap: 8px;
  font-size: 14px;
  color: var(--muted);
}
:where(.app) :deep(:where(:focus-visible)) {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}
:where(.app) :deep(:where(h1, h2, h3, p)) {
  margin-top: 0;
}
:where(.app) :deep(:where(h1)) {
  font-family: "Golos Text", sans-serif;
  font-size: clamp(32px, 3.65vw, 48px);
  font-weight: 600;
  letter-spacing: -0.04em;
  line-height: 1.1;
  margin-bottom: 18px;
  overflow-wrap: anywhere;
}
:where(.app) :deep(:where(h2)) {
  font-size: 24px;
  letter-spacing: -0.025em;
  line-height: 1.3;
  font-weight: 600;
  margin-bottom: 20px;
}
:where(.app) :deep(:where(h3)) {
  font-size: 18px;
  font-weight: 600;
}
:where(.app) :deep(:where(p)) {
  max-width: 80ch;
}
:where(.app) :deep(:where(.page-heading)) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  margin-bottom: 32px;
}
:where(.app) :deep(:where(.page-intro, .muted)) {
  color: var(--muted);
}
:where(.app) :deep(:where(.panel)) {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
}
:where(.app) :deep(:where(.filters)) {
  display: flex;
  align-items: end;
  flex-wrap: wrap;
  gap: 16px;
  margin: 24px 0;
}
:where(.app) :deep(:where(.table-wrap)) {
  overflow-x: auto;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
}
:where(.app) :deep(:where(table)) {
  width: 100%;
  border-collapse: collapse;
  text-align: left;
  font-size: 14px;
}
:where(.app) :deep(:where(th)) {
  font-size: 13px;
  font-weight: 600;
  color: var(--muted);
  background: var(--surface-raised);
  white-space: nowrap;
  padding: 13px 18px;
}
:where(.app) :deep(:where(td)) {
  padding: 16px 18px;
  border-top: 1px solid var(--line);
}
:where(.app) :deep(:where(tbody tr:hover)) {
  background: var(--surface-raised);
}
:where(.app) :deep(:where(td a)) {
  font-weight: 600;
}
:where(.app) :deep(:where(.error)) {
  color: var(--danger);
  background: var(--danger-soft);
  padding: 13px 16px;
  border-radius: 7px;
}
:where(.app) :deep(:where(.empty-state)) {
  padding: 48px 24px;
  text-align: center;
  color: var(--muted);
}
:where(.app) :deep(:where(code)) {
  background: var(--surface-raised);
  padding: 3px 6px;
  border-radius: 4px;
}
.skip-link {
  position: fixed;
  top: -80px;
  left: 24px;
  z-index: 100;
  background: var(--accent);
  color: var(--on-accent);
  padding: 14px;
}
.skip-link:focus {
  top: 8px;
}
.site-header {
  position: relative;
  z-index: 30;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
.header-inner {
  max-width: 1392px;
  min-height: 80px;
  margin: auto;
  padding: 12px clamp(24px, 4vw, 56px);
  display: flex;
  align-items: center;
  gap: 24px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}
.brand-logo {
  display: block;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  object-fit: contain;
}
.brand > span {
  display: grid;
  gap: 3px;
}
.brand strong {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.04em;
  white-space: nowrap;
}
.brand small {
  font-size: 10px;
  color: var(--muted);
}
nav {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  flex: 1;
}
nav a {
  padding: 10px clamp(6px, 0.65vw, 11px);
  border-radius: 7px;
  font-size: 15px;
  color: var(--muted);
  white-space: nowrap;
}
nav a.selected {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 600;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 15px;
}
.theme-toggle {
  padding: 10px !important;
  border: 0 !important;
  background: transparent !important;
  border-radius: 50% !important;
}
.account-link {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 9px;
  min-width: 93px;
  padding: 10px 20px;
  border-radius: 7px;
  background: var(--surface-raised);
  color: var(--text);
  border: 1px solid var(--line);
  font-size: 14px;
  max-width: 170px;
}
.account-link:hover {
  color: var(--bg) !important;
  background: var(--accent);
}
.account-link > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.account-link :deep(img) {
  width: 40px;
  height: 40px;
}
.account-link.is-signed-in {
  width: 56px;
  height: 56px;
  min-width: 56px;
  max-width: none;
  padding: 8px;
  aspect-ratio: 1;
}
.menu-toggle {
  display: none !important;
}
main {
  min-height: calc(100vh - 230px);
  max-width: 1392px;
  margin: auto;
  padding: 32px clamp(24px, 4vw, 56px) 68px;
}
main:focus {
  outline: none;
}
footer {
  max-width: 1392px;
  margin: auto;
  padding: 28px clamp(24px, 4vw, 56px) 36px;
  border-top: 1px solid var(--line);
  display: flex;
  justify-content: space-between;
  gap: 28px;
  color: var(--muted);
  font-size: 12px;
}
.footer-brand {
  color: var(--text);
  font-weight: 600;
}
.footer-brand span {
  display: block;
  color: var(--muted);
  font-size: 11px;
  font-weight: 400;
  margin-top: 5px;
}
.footer-links {
  display: flex;
  gap: 24px;
  align-items: center;
  flex-wrap: wrap;
}

@media (min-width: 1101px) and (max-width: 1300px) {
  .header-inner {
    gap: 14px;
    padding-inline: 24px;
  }
  .header-actions {
    gap: 6px;
  }
  .brand-logo {
    width: 39px;
    height: 39px;
  }
  .brand strong {
    font-size: 17px;
  }
  nav a {
    padding: 9px 6px;
    font-size: 14px;
  }
  .account-link {
    padding: 9px 13px;
    min-width: 70px;
  }
}
@media (max-width: 1100px) {
  .header-inner {
    justify-content: space-between;
  }
  .site-header {
    position: sticky;
    top: 0;
  }
  .header-inner {
    min-height: 76px;
    padding: 12px 20px;
    justify-content: space-between;
  }
  .brand strong {
    font-size: 17px;
  }
  .brand-logo {
    width: 44px;
    height: 44px;
  }
  .menu-toggle {
    display: inline-flex !important;
    padding: 8px !important;
    background: transparent !important;
  }
  .header-actions {
    gap: 5px;
  }
  .theme-toggle {
    padding: 8px !important;
  }
  .account-link {
    padding: 8px 13px;
    font-size: 12px;
    min-width: 66px;
  }
  nav {
    display: none;
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    background: var(--surface);
    padding: 15px 20px 22px;
    border-bottom: 1px solid var(--line);
    box-shadow: var(--shadow);
    max-height: calc(100dvh - 76px);
    overflow: auto;
  }
  nav.open {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 7px;
  }
  nav a {
    font-size: 15px;
    padding: 13px 8px;
    white-space: normal;
  }
  main {
    padding: 22px clamp(16px, 3vw, 32px) 48px;
  }
  .footer-links {
    gap: 18px;
  }
  footer {
    padding: 24px 20px;
    flex-direction: column;
    gap: 22px;
  }
  :where(.app) :deep(:where(h1)) {
    font-size: 34px;
  }
  :where(.app) :deep(:where(.page-heading)) {
    flex-wrap: wrap;
  }
  :where(.app) :deep(:where(th, td)) {
    padding: 14px;
  }
}
@media (max-width: 400px) {
  .brand-logo {
    width: 36px;
    height: 36px;
  }
  .brand {
    gap: 6px;
  }
  .brand strong {
    font-size: 14px;
  }
  .header-inner {
    padding-inline: 12px;
  }
  .header-actions {
    gap: 2px;
  }
  main {
    padding-inline: 16px;
  }
  .account-link {
    max-width: 100px;
    padding: 8px 11px;
  }
  :where(.app) :deep(:where(h1)) {
    font-size: 29px;
  }
}
@media (max-width: 360px) {
  .header-inner {
    gap: 5px;
  }
  .account-link.is-signed-in {
    min-width: 0;
    max-width: none;
    padding: 8px;
  }
  .account-link.is-signed-in > span {
    display: none;
  }
}
@media (max-width: 600px) {
  .header-inner {
    min-height: 66px;
    padding: 10px 16px;
    gap: 6px;
  }
  .header-inner .brand-logo {
    width: 37px;
    height: 37px;
  }
  .header-inner .brand {
    gap: 7px;
  }
  .brand strong {
    font-size: 16px;
  }
  main {
    padding-top: 16px;
  }
}
@media (max-width: 360px) {
  .header-inner {
    padding-inline: 12px;
    gap: 4px;
  }
  .header-inner .brand-logo {
    width: 32px;
    height: 32px;
  }
  .header-inner .brand strong {
    font-size: 14px;
  }
  .header-actions .account-link {
    min-width: 0;
    padding: 8px 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(html) {
    scroll-behavior: auto;
  }
  :where(.app) :deep(:where(*)) {
    animation: none !important;
    transition: none !important;
  }
}
</style>
