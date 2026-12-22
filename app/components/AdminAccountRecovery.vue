<script setup lang="ts">
const props = defineProps<{
  accounts: { id: number; login: string; displayName: string }[];
}>();
const { data: session } = await useAccount();
const accountId = ref<number | "">("");
const busy = ref(false);
const accounts = computed(() =>
  props.accounts.filter((account) => account.id !== session.value?.user?.id),
);
</script>

<template>
  <section class="admin-account-recovery">
    <label>
      Аккаунт для восстановления
      <ChoiceMenu
        label="Аккаунт для восстановления"
        v-model="accountId"
        :disabled="busy || !accounts.length"
        search="Ник или логин"
        :options="[
          { label: 'Выберите аккаунт', value: '' },
          ...accounts.map((a) => ({
            value: a.id,
            label: a.displayName || a.login,
            hint: a.login,
            avatar: null,
          })),
        ]"
      />
    </label>
    <AccountPasswordReset
      v-if="
        accountId !== '' && accounts.some((account) => account.id === accountId)
      "
      :key="accountId"
      :account-id="accountId"
      @busy="busy = $event"
    />
    <p v-if="!accounts.length" class="muted">
      Нет аккаунтов для восстановления.
    </p>
  </section>
</template>

<style scoped lang="scss">
.admin-account-recovery {
  max-width: 680px;
  > label {
    max-width: 420px;
  }
  select {
    width: 100%;
  }
}
</style>
