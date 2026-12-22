<script setup lang="ts">
import { hasLevelPage, rankEntries } from "#shared/utils/rating";
import { formatPosition, formatScore } from "#shared/utils/presentation";
const { data, error } = await useCatalog();
const search = useState("player-search", () => ""),
  district = useState("player-district", () => ""),
  region = useState("player-region", () => "");
const districts = computed(
  () =>
    data.value?.districts.filter(
      (d) => !region.value || d.region === region.value,
    ) ?? [],
);
watch(region, () => {
  district.value = "";
});
const filteredPlayers = computed(
  () =>
    data.value?.players.filter(
      (p) =>
        !p.hidden &&
        !p.deletedAt &&
        p.rank !== null &&
        p.name.toLowerCase().includes(search.value.trim().toLowerCase()) &&
        (!district.value || p.districtId === Number(district.value)) &&
        (!region.value || districts.value.some((d) => d.id === p.districtId)),
    ) ?? [],
);
const hasFilters = computed(
  () => !!(search.value.trim() || district.value || region.value),
);
const players = computed(() =>
  hasFilters.value ? rankEntries(filteredPlayers.value) : filteredPlayers.value,
);
const linkedLevels = computed(
  () =>
    new Set(
      data.value?.levels
        .filter((l) => !l.equivalentToId && hasLevelPage(l))
        .map((level) => level.id) ?? [],
    ),
);
const linkedDistricts = computed(
  () =>
    new Set(
      data.value?.districts
        .filter(
          (district) =>
            district.completionCount + district.legacyCompletionCount > 0,
        )
        .map((district) => district.id) ?? [],
    ),
);
const districtNames = computed(
  () =>
    new Map(
      data.value?.districts.map((item) => [
        item.id,
        item.name + (item.region === "lo" ? " (ЛО)" : ""),
      ]) ?? [],
    ),
);
const resetFilters = () => {
  search.value = "";
  region.value = "";
  district.value = "";
};
useHead({ title: "Рейтинг игроков · СПб Demonlist" });
</script>
<template>
  <section class="standings">
    <RankingTitle :players="data?.players ?? []" />
    <div class="parameters players-tools">
      <RankingTabs />
      <div class="filters">
        <label class="search-field">
          <AppIcon name="search" :size="18" />
          <input
            v-model="search"
            type="search"
            placeholder="Никнейм игрока"
            aria-label="Поиск игрока"
          />
        </label>
        <label class="switch-filter"
          ><span class="sr-only">Территория</span>
          <ChoiceMenu
            v-model="region"
            label="Территория"
            :options="[
              { value: '', label: 'СПб и область' },
              { value: 'spb', label: 'Санкт-Петербург', icon: 'bridge' },
              { value: 'lo', label: 'Ленинградская область', icon: 'map' },
            ]"
          />
        </label>
        <label class="switch-filter"
          ><span class="sr-only">Район</span>
          <ChoiceMenu
            v-model="district"
            label="Район"
            search="Поиск района"
            :options="[
              { value: '', label: 'Все районы' },
              ...districts.map((d) => ({
                label: d.name,
                value: String(d.id),
                hint: d.region === 'spb' ? 'СПб' : 'ЛО',
              })),
            ]"
          />
        </label>
      </div>
    </div>
    <div v-if="hasFilters" class="subset">
      <span aria-live="polite"
        >Найдено {{ players.length }}. Места пересчитаны среди выбранных
        игроков.</span
      >
      <button class="bare text-link" @click="resetFilters">
        Сбросить фильтры
      </button>
    </div>
    <div class="leaderboard residents">
      <p v-if="error" class="error load-error">
        Не удалось загрузить рейтинг. Обновите страницу.
      </p>
      <div v-else-if="players.length" class="table-wrap" tabindex="0">
        <table
          :aria-label="
            hasFilters ? 'Рейтинг игроков с учётом фильтров' : 'Рейтинг игроков'
          "
        >
          <thead>
            <tr>
              <th scope="col" class="place-col">Место</th>
              <th scope="col">
                Игроки <span class="total">{{ players.length }}</span>
              </th>
              <th scope="col">Район</th>
              <th scope="col">Лучший результат</th>
              <th scope="col" class="score-col">Балл</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in players"
              :key="p.id"
              :class="{
                podium: p.rank !== null && p.rank <= 3,
                'inactive-player': p.inactive,
              }"
            >
              <td>
                <span class="rank" :class="'rank-' + p.rank">{{ p.rank }}</span>
              </td>
              <td>
                <div class="entity-name">
                  <NuxtLink class="player-link" :to="'/players/' + p.id"
                    ><UserAvatar :name="p.name" :url="p.avatar" /><span>{{
                      p.name
                    }}</span></NuxtLink
                  >
                  <span v-if="p.role" class="role-label">{{
                    p.role === "head-admin"
                      ? "Главный администратор"
                      : "Администратор"
                  }}</span>
                  <EntityEditButton
                    resource="players"
                    :entity-id="p.id"
                    :label="`Редактировать игрока ${p.name}`"
                    compact
                  />
                </div>
              </td>
              <td>
                <NuxtLink
                  v-if="p.districtId && linkedDistricts.has(p.districtId)"
                  class="district-link"
                  :to="'/districts/' + p.districtId"
                  >{{ districtNames.get(p.districtId) }}</NuxtLink
                ><span v-else class="unassigned">{{
                  districtNames.get(p.districtId ?? 0) || "Не назначен"
                }}</span>
              </td>
              <td>
                <div v-if="p.top[0]?.levelId" class="best-result">
                  <NuxtLink
                    v-if="linkedLevels.has(p.top[0].levelId)"
                    :to="'/levels/' + p.top[0].levelId"
                    >{{ p.top[0].name }}</NuxtLink
                  ><span v-else>{{ p.top[0].name }}</span
                  ><span
                    class="percent"
                    :class="{ progress: p.top[0].kind === 'progress' }"
                    >{{ formatPosition(p.top[0].percent) }}%</span
                  >
                </div>
                <span v-else class="unassigned">Нет результата</span>
              </td>
              <td class="score">{{ formatScore(p.score) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <AppIcon name="users" />
        <h2>
          {{
            search || district || region
              ? "Игроки не найдены"
              : "Рейтинг пока пуст"
          }}
        </h2>
        <p>
          {{
            search || district || region
              ? "Попробуйте другой никнейм или измените фильтры."
              : "Игроки появятся здесь после добавления."
          }}
        </p>
        <button
          v-if="search || district || region"
          type="button"
          @click="resetFilters"
        >
          Сбросить фильтры
        </button>
      </div>
    </div>
    <p class="ranking-footnote">
      В рейтинг входят прохождения и подходящие прогрессы.
      <NuxtLink class="text-link" to="/forecast"
        >Рассчитать свой балл <AppIcon name="arrow" :size="16"
      /></NuxtLink>
    </p>
  </section>
</template>
