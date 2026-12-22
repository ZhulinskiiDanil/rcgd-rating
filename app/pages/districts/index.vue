<script setup lang="ts">
import { rankEntries } from "#shared/utils/rating";
import { formatScore } from "#shared/utils/presentation";
const { data, error } = await useCatalog();
const region = useState("district-region", () => "");
const route = useRoute();
const showMap = computed(() => route.query.view === "map");

const filteredDistricts = computed(
  () =>
    data.value?.districts.filter(
      (d) => !region.value || d.region === region.value,
    ) ?? [],
);
const districts = computed(() =>
  region.value
    ? [
        ...rankEntries(
          filteredDistricts.value.filter(
            (district) => district.completionCount > 0,
          ),
        ),
        ...filteredDistricts.value.filter(
          (district) => !district.completionCount,
        ),
      ]
    : filteredDistricts.value,
);
useHead({ title: "Рейтинг районов · СПб Demonlist" });
</script>
<template>
  <section class="standings">
    <RankingTitle />
    <div class="parameters district-tools">
      <RankingTabs />
      <div class="filters">
        <label v-if="!showMap" class="switch-filter"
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
        <div class="segmented mode" aria-label="Отображение районов">
          <button :aria-pressed="!showMap" @click="navigateTo('/districts')">
            <AppIcon name="list" :size="17" />Рейтинг
          </button>
          <button
            :aria-pressed="showMap"
            @click="navigateTo('/districts?view=map')"
          >
            <AppIcon name="map" :size="17" />Карта
          </button>
        </div>
      </div>
    </div>
    <div v-if="region && !showMap" class="subset">
      <span
        >Места пересчитаны среди районов
        {{
          region === "spb" ? "Санкт-Петербурга" : "Ленинградской области"
        }}.</span
      >
      <button class="bare text-link" @click="region = ''">Все районы</button>
    </div>
    <DistrictMap v-if="data && showMap" :districts="data.districts" />
    <div v-else class="leaderboard areas">
      <p v-if="error" class="error load-error">
        Не удалось загрузить рейтинг. Обновите страницу.
      </p>
      <div v-else-if="districts.length" class="table-wrap" tabindex="0">
        <table
          :aria-label="
            region ? 'Рейтинг районов с учётом фильтра' : 'Рейтинг районов'
          "
        >
          <thead>
            <tr>
              <th scope="col">Место</th>
              <th scope="col">
                Районы <span class="total">{{ districts.length }}</span>
              </th>
              <th scope="col">Территория</th>
              <th scope="col" class="number-col">Игроков</th>
              <th scope="col" class="number-col">Прохождений</th>
              <th scope="col" class="number-col">Балл</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in districts" :key="d.id">
              <td>
                <span
                  v-if="d.rank !== null"
                  class="rank"
                  :class="'rank-' + d.rank"
                  >{{ d.rank }}</span
                >
              </td>
              <td>
                <div class="entity-name">
                  <NuxtLink
                    v-if="d.completionCount + d.legacyCompletionCount > 0"
                    class="district-link"
                    :to="'/districts/' + d.id"
                    >{{ d.name
                    }}<AppIcon name="diagonal" :size="15" /></NuxtLink
                  ><span v-else class="district-name">{{ d.name }}</span
                  ><EntityEditButton
                    resource="districts"
                    :entity-id="d.id"
                    :label="`Редактировать район ${d.name}`"
                    compact
                  />
                  <EntityEditButton
                    resource="extras"
                    :defaults="{ districtId: d.id }"
                    :label="`Добавить прохождение в район ${d.name}`"
                    compact
                  />
                </div>
              </td>
              <td>
                <span
                  class="region-label"
                  :class="{ oblast: d.region === 'lo' }"
                  >{{
                    d.region === "spb"
                      ? "Санкт-Петербург"
                      : "Ленинградская область"
                  }}</span
                >
              </td>
              <td class="number-col muted">{{ d.playerCount }}</td>
              <td class="number-col muted">
                {{ d.completionCount + d.legacyCompletionCount }}
                <DistrictCompletionCounts :district="d" />
              </td>
              <td class="number-col score">
                <span v-if="d.completionCount">{{ formatScore(d.score) }}</span
                ><span v-else class="empty-rating">{{
                  d.legacyCompletionCount
                    ? "Нет прохождений в топ-150"
                    : "Нет прохождений"
                }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-state">
        <AppIcon name="map" />
        <h2>
          {{
            region ? "В этой территории районов пока нет" : "Районов пока нет"
          }}
        </h2>
        <p>
          {{
            region
              ? "Выберите другую территорию или откройте общий рейтинг."
              : "Добавленные районы появятся в рейтинге."
          }}
        </p>
        <button v-if="region" type="button" @click="region = ''">
          Все районы
        </button>
      </div>
    </div>
    <p v-if="!showMap" class="ranking-footnote">
      Меньше балл — выше место. Прохождения, добавленные отдельно, учитываются
      по тем же правилам. Фильтр пересчитывает места среди выбранных районов.
    </p>
  </section>
</template>
