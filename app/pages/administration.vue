<script setup lang="ts">
const { data, error, refresh } = await useFetch("/api/administration");
const profileLink = resolveComponent("NuxtLink");
const contactLink = (contact: string) =>
  /^https?:\/\/\S+$/i.test(contact.trim()) ? contact.trim() : undefined;
useHead({ title: "Администрация · СПб Demonlist" });
const { playful } = useDesign();
</script>
<template>
  <section class="directory" :class="{ playful }">
    <header class="page-heading"><h1>Администрация</h1></header>
    <p v-if="error" class="error">
      Не удалось загрузить список. <button @click="refresh()">Повторить</button>
    </p>
    <p v-else-if="!data?.length" class="empty-state">Контактов пока нет.</p>
    <div v-else class="staff">
      <article
        v-for="member in data"
        :key="member.id"
        class="member"
        :class="{ chief: member.headAdmin }"
      >
        <component
          :is="member.playerId ? profileLink : 'div'"
          :to="member.playerId ? `/players/${member.playerId}` : undefined"
          class="member-profile"
          ><UserAvatar
            class="staff-avatar"
            :name="member.name"
            :url="member.avatar"
          />
          <div>
            <strong>{{ member.name }}</strong>
            <span
              class="role-label"
              :class="{
                'head-admin': member.headAdmin,
                'senior-admin': !member.headAdmin && member.seniorAdmin,
              }"
              >{{
                member.headAdmin
                  ? "Главный администратор"
                  : member.seniorAdmin
                    ? "Старший администратор"
                    : "Администратор"
              }}</span
            >
          </div>
        </component>
        <p v-if="member.adminContact" class="member-contact">
          <a
            v-if="contactLink(member.adminContact)"
            :href="contactLink(member.adminContact)"
            target="_blank"
            rel="noopener noreferrer"
            >{{ member.adminContact }}<AppIcon name="diagonal" :size="15" /></a
          ><span v-else>{{ member.adminContact }}</span>
        </p>
      </article>
    </div>
  </section>
</template>
<style scoped lang="scss">
.directory {
  max-width: 1040px;
  margin: auto;
}
.staff {
  padding: 3px clamp(14px, 3vw, 40px);
  background: var(--surface);
  border-radius: var(--radius);
  box-shadow: var(--glint), var(--shadow);
}
.member {
  padding: 25px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.member + .member {
  border-top: 1px solid var(--line);
}
.member-profile {
  display: flex;
  gap: 18px;
  align-items: center;
  min-width: 0;
  overflow-wrap: anywhere;
}
.staff-avatar {
  width: 58px;
  height: 58px;
  transition: transform 0.32s var(--spring);
}
strong {
  display: block;
  font-size: clamp(21px, 2vw, 26px);
  font-weight: 680;
  letter-spacing: -0.045em;
  line-height: 1.18;
}
.role-label {
  display: block;
  font-size: 15px;
  color: var(--muted);
  margin-top: 5px;
}
.head-admin {
  color: var(--accent);
  font-weight: 560;
}
.senior-admin {
  color: var(--water);
}
.member-contact {
  max-width: 47%;
  color: var(--muted);
  font-size: 15px;
  overflow-wrap: anywhere;
}
a:hover strong,
.member-contact a {
  color: var(--accent);
}
a:hover .staff-avatar {
  transform: scale(1.05) rotate(-5deg);
}
.member-contact a:hover {
  color: var(--text);
}
.member-contact svg {
  vertical-align: middle;
  margin-left: 4px;
}
.playful {
  h1 {
    font-family: var(--display);
    font-weight: var(--display-weight);
    font-size: clamp(26px, 4.7vw, 65px);
    line-height: 1.2;
    margin-bottom: 8px;
    transform: rotate(-1.5deg);
  }
  .staff {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
    gap: 24px;
    box-shadow: none;
    background: none;
    padding: 0;
  }
  .member {
    padding: clamp(20px, 3vw, 32px);
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
    background: var(--surface);
    border: 0;
    box-shadow: var(--shadow), var(--glint);
    border-radius: var(--radius);
  }
  .member:nth-child(even) {
    transform: translateY(15px);
  }
  .member-profile {
    max-width: 100%;
  }
  .member-contact {
    max-width: 100%;
    margin-left: 76px;
  }
  .chief {
    background: linear-gradient(110deg, var(--surface) 52%, var(--accent-soft));
  }
  .staff-avatar {
    border-radius: 20px;
    transform: rotate(-5deg);
  }
}
@media (max-width: 750px) {
  .member {
    flex-direction: column;
    gap: 10px;
    align-items: flex-start;
    padding: 18px 0;
  }
  .member-profile {
    gap: 12px;
    max-width: 100%;
  }
  .staff-avatar {
    width: 46px;
    height: 46px;
  }
  .member-contact,
  .playful .member-contact {
    max-width: 100%;
    margin-left: 58px;
    font-size: 14px;
  }
  .role-label {
    font-size: 14px;
  }
  .playful .staff {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .playful .member:nth-child(even) {
    transform: none;
  }
}
@media (max-width: 420px) {
  h1 {
    font-size: 8.6vw;
  }
  .playful h1 {
    font-size: 7.65vw;
  }
}
</style>
