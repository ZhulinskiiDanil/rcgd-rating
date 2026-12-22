<script setup lang="ts">
const { data: providers } = await useFetch("/api/auth/providers");
const { refresh } = await useAccount();
const register = ref(false),
  login = ref(""),
  nickname = ref(""),
  password = ref(""),
  showPassword = ref(false),
  busy = ref(false);
const error = ref(
  useRoute().query.error
    ? "Не удалось подтвердить старый аккаунт. Попробуйте снова или обратитесь к администрации."
    : "",
);
useHead({ title: "Вход — СПб Demonlist" });
async function submit() {
  busy.value = true;
  error.value = "";
  try {
    const result = await $fetch(
      register.value ? "/api/auth/register" : "/api/auth/login",
      {
        method: "POST",
        body: {
          login: login.value,
          nickname: nickname.value || undefined,
          password: password.value,
        },
      },
    );
    clearNuxtData();
    await refresh();
    if (typeof BroadcastChannel === "function") {
      const channel = new BroadcastChannel("spb-account");
      channel.postMessage("changed");
      channel.close();
    }
    await navigateTo(result.url);
  } catch (cause: any) {
    error.value = cause.data?.message || "Не удалось войти.";
  } finally {
    busy.value = false;
  }
}
const { playful } = useDesign();
const typing = ref(false);
function switchMode() {
  register.value = !register.value;
  showPassword.value = false;
  error.value = "";
}
</script>
<template>
  <section class="login-layout" :class="{ playful, typing, register }">
    <div class="backdrop" aria-hidden="true">
      <div class="sun" />
      <img
        class="coast"
        :src="playful ? '/scenes/east.webp' : '/scenes/west.webp'"
        alt=""
      />
      <img class="cloud" src="/scenes/cloud.webp" alt="" />
      <img v-if="playful" class="ship" src="/scenes/sails.webp" alt="" />
    </div>
    <div class="login-card panel">
      <div class="lookout" aria-hidden="true">
        <img
          :src="playful ? '/scenes/sugar.webp' : '/scenes/cube.webp'"
          alt=""
        />
        <img src="/scenes/star.webp" alt="" />
      </div>
      <h1>{{ register ? "Создать аккаунт" : "Войти в профиль" }}</h1>
      <form @submit.prevent="submit">
        <label
          >Логин<input
            v-model="login"
            autocomplete="username"
            autocapitalize="off"
            spellcheck="false"
            :pattern="register ? '[a-zA-Z0-9_.\\x2D]{3,32}' : undefined"
            :maxlength="register ? 32 : 64"
            required
            :aria-describedby="register ? 'login-help' : undefined"
          />
          <small v-if="register" id="login-help"
            >От 3 до 32 символов. Подойдут латинские буквы, цифры, точка, дефис
            и подчёркивание.</small
          >
        </label>
        <label v-if="register"
          >Ник в профиле<input
            v-model="nickname"
            autocomplete="nickname"
            maxlength="64"
            placeholder="Можно оставить пустым"
        /></label>
        <div class="password">
          <label for="user-password">Пароль</label>
          <span class="password-field">
            <input
              id="user-password"
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              @focus="typing = true"
              @blur="typing = false"
              :autocomplete="register ? 'new-password' : 'current-password'"
              :minlength="register ? 8 : 1"
              maxlength="128"
              required
              :aria-describedby="register ? 'pwd-help' : undefined"
            />
            <button
              type="button"
              class="bare"
              :aria-pressed="showPassword"
              @click="showPassword = !showPassword"
            >
              {{ showPassword ? "Скрыть" : "Показать" }}
            </button>
          </span>
          <small v-if="register" id="pwd-help">Минимум 8 символов.</small>
        </div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="ts-button" :disabled="busy">
          {{ busy ? "Подождите…" : register ? "Создать аккаунт" : "Войти" }}
          <AppIcon v-if="!busy" name="arrow" :size="18" />
        </button>
      </form>
      <button class="bare mode-switch" :disabled="busy" @click="switchMode">
        {{ register ? "Уже есть аккаунт? Войти" : "Создать аккаунт" }}
      </button>
      <details
        v-if="!register && (providers?.discord || providers?.google)"
        class="recovery"
      >
        <summary>Раньше входили через сервис?</summary>
        <p>
          Подтвердите прежний аккаунт и задайте пароль. Достижения сохранятся.
        </p>
        <a v-if="providers?.discord" href="/auth/discord" class="button"
          >Подтвердить через Discord</a
        >
        <a v-if="providers?.google" href="/auth/google" class="button"
          >Подтвердить через Google</a
        >
      </details>
    </div>
    <NuxtLink to="/demonlist" class="step-back"
      ><AppIcon name="back" :size="17" />Смотреть лист без входа</NuxtLink
    >
  </section>
</template>
<style scoped lang="scss">
.login-layout {
  --form: 460px;
  max-width: 1100px;
  position: relative;
  display: grid;
  grid-template-columns: 1fr var(--form);
  grid-template-rows: auto min-content;
  align-content: center;
  isolation: isolate;
  min-height: min(690px, 76svh);
  margin: 0 auto;
}
.login-card {
  grid-column: 2;
  position: relative;
  padding: clamp(24px, 3vw, 42px);
  border-radius: calc(var(--radius) + 6px);
  box-shadow: var(--floating), var(--glint);
}
h1 {
  font-size: clamp(28px, 3vw, 40px);
  margin-bottom: 28px;
  line-height: 1.13;
}
form,
label,
.password,
.password-field {
  display: grid;
  min-width: 0;
}
form {
  gap: 18px;
}
label,
.password {
  gap: 6px;
}
input {
  height: 50px;
}
.password-field {
  position: relative;
  align-items: center;
}
.password-field input {
  padding-right: 104px;
}
.password-field button {
  position: absolute;
  right: 5px;
  height: 40px;
  padding: 0 12px;
  color: var(--accent);
  font-size: 14px;
}
small {
  color: var(--muted);
  font-size: 13px;
  font-weight: 420;
  letter-spacing: -0.01em;
}
.ts-button {
  min-height: 50px;
  font-size: 16px;
  margin-top: 6px;
}
.mode-switch {
  color: var(--accent);
  margin: 8px auto -10px;
  width: 100%;
  height: 44px;
}
.mode-switch:hover,
.password-field button:hover {
  color: var(--text);
}
.recovery {
  margin-top: 22px;
  border-top: 1px solid var(--line);
  font-size: 15px;
}
summary {
  cursor: pointer;
  padding: 18px 0 0;
  font-weight: 550;
}
.recovery p {
  margin: 12px 0;
  color: var(--muted);
}
.recovery a {
  display: flex;
  margin-top: 8px;
}
.step-back {
  grid-column: 2;
  justify-self: center;
  padding: 11px 6px;
  margin: 12px 0 0;
}
.lookout {
  position: absolute;
  top: -58px;
  right: 5%;
  width: 112px;
  height: 90px;
  pointer-events: none;
  transition:
    transform 0.65s var(--spring),
    opacity 0.26s;
  transform-origin: bottom center;
}
.lookout img {
  position: absolute;
  bottom: 0;
  left: 8px;
  width: 89px;
  filter: drop-shadow(0 10px 6px rgb(var(--umber) / 0.1));
  animation: air 4s ease-in-out infinite alternate;
}
.lookout img:last-child {
  width: 27%;
  bottom: 18%;
  left: 79%;
  animation-delay: -2.1s;
}
@keyframes air {
  to {
    translate: 0 -6px;
    rotate: 4deg;
  }
}
.typing .lookout {
  transform: translateY(-28px) scale(0.7) rotate(12deg);
  opacity: 0;
}
.backdrop {
  position: absolute;
  inset: 0 var(--form) 0 0;
  z-index: -1;
  pointer-events: none;
}
.backdrop img {
  position: absolute;
  display: block;
}
.sun {
  position: absolute;
  top: 6%;
  left: 0;
  width: 98%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(at 60% 8%, var(--sky), transparent 66%);
  opacity: 0.85;
}
.coast {
  width: 120%;
  max-width: none;
  bottom: 14%;
  right: -6%;
  filter: drop-shadow(0 21px 24px rgb(var(--umber) / 0.13));
  mask-image: linear-gradient(to bottom, #000 64%, transparent 99%);
}
.cloud {
  width: 27%;
  top: 7%;
  left: 59%;
  animation: air 5s ease-in-out infinite alternate;
}
.playful {
  grid-template-columns: var(--form) 1fr;
  .login-card,
  .step-back {
    grid-column: 1;
  }
  h1 {
    font-family: var(--display);
    font-weight: var(--display-weight);
    font-size: clamp(23px, 2.4vw, 32px);
    line-height: 1.23;
  }
  .backdrop {
    inset: 0 0 0 var(--form);
  }
  .coast {
    width: 106%;
    bottom: 20%;
    right: -16%;
    rotate: -5deg;
  }
  .ship {
    width: 61%;
    bottom: 4%;
    left: -6%;
    filter: drop-shadow(0 20px 20px rgb(var(--umber) / 0.14));
    animation: air 3s ease-in-out infinite alternate;
  }
  .cloud {
    left: 10%;
  }
}
@media (max-width: 1030px) {
  .login-layout {
    --form: 415px;
  }
  .coast,
  .playful .coast {
    top: 48%;
    bottom: auto;
    transform: translateY(-50%);
  }
  .playful .ship {
    bottom: 15%;
  }
  .cloud {
    top: 15%;
  }
}
@media (max-width: 830px) {
  .login-layout,
  .login-layout.playful {
    grid-template-columns: minmax(0, 460px);
    justify-content: center;
    min-height: 0;
    margin-top: 55px;
  }
  .login-card,
  .step-back {
    grid-column: 1;
  }
  .backdrop {
    display: none;
  }
  .lookout {
    width: 89px;
    top: -58px;
    height: 76px;
  }
  .lookout img {
    width: 82%;
  }
  .step-back {
    font-size: 14px;
  }
}
@media (max-width: 430px) {
  .login-layout {
    margin-top: 40px;
  }
  .login-card {
    padding: 30px 21px 20px;
  }
  .lookout {
    width: 76px;
    top: -56px;
    height: 70px;
  }
  h1 {
    margin-bottom: 22px;
    font-size: clamp(25px, 7.3vw, 31px);
  }
  .playful h1 {
    font-size: clamp(20px, 5.75vw, 24px);
  }
  form {
    gap: 14px;
  }
}
</style>
