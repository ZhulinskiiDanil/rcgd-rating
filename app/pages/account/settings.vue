<script setup lang="ts">
const { data: session, refresh } = await useAccount();
const user = computed(() => session.value?.user);
if (!user.value) await navigateTo("/login");
const nickname = ref(user.value?.nickname || ""),
  login = ref(user.value?.login || "");
const currentPassword = ref(""),
  password = ref(""),
  confirmation = ref("");
const busy = ref(false),
  avatarBusy = ref(false),
  error = ref(""),
  message = ref("");
useHead({ title: "Настройки профиля — СПб Demonlist" });
async function saveNickname() {
  busy.value = true;
  error.value = "";
  message.value = "";
  try {
    await $fetch("/api/account/profile", {
      method: "PATCH",
      body: { nickname: nickname.value },
    });
    await refreshNuxtData();
    message.value = "Ник сохранён.";
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось сохранить ник.";
  } finally {
    busy.value = false;
  }
}
async function savePassword() {
  error.value = "";
  message.value = "";
  if (password.value !== confirmation.value) {
    error.value = "Пароли не совпадают.";
    return;
  }
  busy.value = true;
  try {
    const completingReset = !!user.value?.passwordResetRequired;
    const result = await $fetch("/api/account/password", {
      method: "POST",
      body: {
        login: login.value,
        currentPassword: currentPassword.value || undefined,
        password: password.value,
      },
    });
    currentPassword.value = "";
    password.value = "";
    confirmation.value = "";
    await refresh();
    message.value = "Логин и пароль сохранены.";
    if (completingReset && result.url !== "/account/settings")
      await navigateTo(result.url);
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось сохранить пароль.";
    if (cause.statusCode === 403 || cause.status === 403) await refresh();
  } finally {
    busy.value = false;
  }
}
async function uploadAvatar(event: Event) {
  const input = event.target as HTMLInputElement,
    file = input.files?.[0];
  if (!file) return;
  error.value = "";
  message.value = "";
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 5 * 1024 * 1024
  ) {
    error.value = "Выберите PNG, JPEG или WebP до 5 МБ.";
    input.value = "";
    return;
  }
  avatarBusy.value = true;
  try {
    await $fetch("/api/account/avatar", {
      method: "POST",
      body: file,
      headers: { "Content-Type": file.type },
    });
    await refreshNuxtData();
    message.value = "Аватарка сохранена.";
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось загрузить аватарку.";
  } finally {
    avatarBusy.value = false;
    input.value = "";
  }
}
async function resetAvatar() {
  avatarBusy.value = true;
  error.value = "";
  message.value = "";
  try {
    await $fetch("/api/account/avatar", { method: "DELETE" });
    await refreshNuxtData();
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось сбросить аватарку.";
  } finally {
    avatarBusy.value = false;
  }
}
async function logout() {
  busy.value = true;
  try {
    await $fetch("/api/auth/logout", { method: "POST" });
    clearNuxtData();
    useState("entity-editor").value = null;
    await refresh();
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel("spb-account");
      channel.postMessage("changed");
      channel.close();
    }
    await navigateTo("/");
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось выйти.";
  } finally {
    busy.value = false;
  }
}
const { playful } = useDesign();
</script>
<template>
  <section
    v-if="user"
    class="settings"
    :class="{ playful, reset: user.passwordResetRequired }"
  >
    <div class="page-heading">
      <h1>Настройки профиля</h1>
      <NuxtLink
        class="text-link"
        v-if="user.playerId"
        :to="`/players/${user.playerId}`"
        >К моим достижениям<AppIcon name="arrow" :size="16"
      /></NuxtLink>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <p v-if="message" class="status" role="status">{{ message }}</p>
    <p v-if="user.passwordResetRequired" class="status" role="status">
      Вы вошли с временным паролем. Замените его на свой, чтобы продолжить.
    </p>
    <div class="columns">
      <div v-if="!user.passwordResetRequired" class="personal">
        <section class="panel profile-settings">
          <div class="avatar-settings">
            <UserAvatar
              :name="user.nickname"
              :url="user.avatar"
              class="avatar"
              size="large"
            />
            <div>
              <h2>{{ user.nickname }}</h2>
              <p v-if="user.headAdmin" class="role">
                <AppIcon name="shield" :size="16" />Главный администратор
              </p>
              <p v-else-if="user.seniorAdmin" class="role">
                Старший администратор
              </p>
              <p v-else-if="user.permissions.length" class="role">
                Администратор
              </p>
              <p v-if="user.avatarLocked" class="muted">
                Администрация запретила изменение аватара.
              </p>
              <template v-else>
                <div class="avatar-commands">
                  <label class="bare text-link upload"
                    >{{ avatarBusy ? "Загружаем…" : "Загрузить аватар" }}
                    <input
                      class="sr-only"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      :disabled="avatarBusy"
                      @change="uploadAvatar"
                    />
                  </label>
                  <button
                    v-if="user.avatar"
                    type="button"
                    class="bare"
                    :disabled="avatarBusy"
                    @click="resetAvatar"
                  >
                    Сбросить аватар
                  </button>
                </div>
                <small>PNG, JPEG или WebP до 5 МБ</small>
              </template>
            </div>
          </div>
          <form @submit.prevent="saveNickname">
            <label
              >Ник в профиле<input
                v-model="nickname"
                required
                maxlength="64"
                autocomplete="nickname" /></label
            ><button class="primary" :disabled="busy">Сохранить ник</button>
          </form>
        </section>
        <div class="settings-actions">
          <NuxtLink
            v-if="user.headAdmin || user.seniorAdmin || user.permissions.length"
            class="button glass"
            to="/admin"
            ><AppIcon name="sliders" :size="18" /> Открыть админку</NuxtLink
          ><button class="bare logout" :disabled="busy" @click="logout">
            Выйти
          </button>
        </div>
      </div>
      <section class="panel password-settings">
        <h2>
          {{
            user.passwordResetRequired
              ? "Замените временный пароль"
              : user.hasPassword
                ? "Логин и пароль"
                : "Задайте логин и пароль"
          }}
        </h2>
        <form
          v-if="user.hasPassword || user.canResetPassword"
          @submit.prevent="savePassword"
        >
          <label
            >Логин<input
              v-model="login"
              required
              maxlength="64"
              autocomplete="username"
          /></label>
          <label v-if="!user.canResetPassword || user.passwordResetRequired"
            >{{
              user.passwordResetRequired
                ? "Временный пароль"
                : "Действующий пароль"
            }}<input
              v-model="currentPassword"
              type="password"
              required
              maxlength="128"
              autocomplete="current-password"
          /></label>
          <label
            >Новый пароль<input
              v-model="password"
              type="password"
              minlength="8"
              maxlength="128"
              required
              autocomplete="new-password"
          /></label>
          <label
            >Повторите новый пароль<input
              v-model="confirmation"
              type="password"
              minlength="8"
              maxlength="128"
              required
              autocomplete="new-password"
          /></label>
          <small
            >Не менее 8 символов. После смены пароля другие устройства выйдут из
            аккаунта.</small
          >
          <button class="primary" :disabled="busy">
            {{ busy ? "Сохраняем…" : "Сохранить пароль" }}
          </button>
        </form>
        <p v-else>
          Для задания пароля
          <NuxtLink to="/login">подтвердите прежний вход</NuxtLink>.
        </p>
      </section>
    </div>
    <button
      v-if="user.passwordResetRequired"
      class="logout bare"
      :disabled="busy"
      @click="logout"
    >
      Выйти
    </button>
  </section>
</template>
<style scoped lang="scss">
.settings {
  max-width: 1060px;
  margin: auto;
}
.page-heading {
  align-items: center;
}
h1 {
  font-size: clamp(34px, 4.6vw, 64px);
}
h2 {
  font-size: clamp(24px, 2.4vw, 32px);
  line-height: 1.16;
}
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: start;
  gap: clamp(22px, 3vw, 44px);
}
.avatar-settings {
  display: flex;
  align-items: center;
  gap: 22px;
  margin-bottom: 26px;
}
.avatar {
  box-shadow: var(--lift);
}
.role,
.status {
  color: var(--success);
  display: flex;
  align-items: center;
  gap: 6px;
}
.role {
  font-size: 14px;
  margin-top: 5px;
  font-weight: 550;
}
.status,
.error {
  margin: 0 0 22px;
  position: sticky;
  z-index: 3;
  top: 10px;
  box-shadow: var(--lift);
}
.status {
  background: var(--surface);
  padding: 14px 18px;
  font-weight: 550;
  border-radius: var(--radius-sm);
}
.avatar-commands {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
  margin: 14px 0 4px;
}
.avatar-commands button,
.upload {
  font-size: 14px;
  min-height: 25px;
  line-height: 1.3;
}
.upload:focus-within {
  outline: 3px solid var(--accent);
  outline-offset: 3px;
}
.profile-settings form {
  padding-top: 22px;
  border-top: 1px solid var(--line);
}
.avatar-commands button,
small,
.logout {
  color: var(--muted);
}
small {
  display: block;
  font-size: 13px;
  font-weight: 420;
  letter-spacing: -0.01em;
}
.password-settings h2 {
  margin-bottom: 22px;
}
form {
  display: grid;
  gap: 16px;
}
form button {
  min-height: 46px;
}
.settings-actions {
  margin-top: 24px;
  padding: 0 6px;
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
}
.logout {
  padding: 10px;
  min-height: 44px;
}
.logout:hover,
.avatar-commands button:hover {
  color: var(--danger);
}
.password-settings a {
  color: var(--accent);
}
.playful {
  h1 {
    font-family: var(--display);
    font-weight: var(--display-weight);
    font-size: clamp(27px, 3.8vw, 52px);
    line-height: 1.2;
  }
  .avatar {
    transform: rotate(-5deg);
    border: 4px solid var(--surface);
  }
  .profile-settings {
    background: linear-gradient(
      167deg,
      color-mix(in srgb, var(--accent-soft) 64%, var(--surface)),
      var(--surface) 52%
    );
    margin-top: 24px;
  }
}
.reset {
  max-width: 580px;
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
  h1 {
    font-size: clamp(32px, 3.6vw, 44px);
  }
  .logout {
    margin-top: 14px;
  }
}
@media (min-width: 781px) and (max-width: 1080px) {
  .avatar {
    width: 78px;
    height: 78px;
  }
  .avatar-settings {
    gap: 14px;
    align-items: flex-start;
  }
}
@media (max-width: 780px) {
  .settings {
    max-width: 540px;
  }
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
  .playful .profile-settings {
    margin-top: 0;
  }
  .settings-actions {
    margin-top: 14px;
  }
  .avatar-settings {
    align-items: flex-start;
    gap: 14px;
    margin-bottom: 20px;
  }
  .avatar {
    width: 74px;
    height: 74px;
  }
  .avatar-commands {
    margin-top: 10px;
  }
  .page-heading {
    flex-direction: column;
    align-items: start;
  }
}
@media (max-width: 410px) {
  .avatar {
    width: 60px;
    height: 60px;
    border-radius: 15px;
  }
  .settings-actions {
    padding: 0;
  }
  .settings-actions .button {
    font-size: 14px;
  }
  .avatar-commands {
    gap: 2px;
  }
  .role svg {
    display: none;
  }
}
</style>
