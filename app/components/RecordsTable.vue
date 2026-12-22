<script setup lang="ts">
import type {
  District,
  Level,
  Player,
  RecordEntry,
} from "#shared/types/domain";
import { effectivePercent, hasLevelPage } from "#shared/utils/rating";
import { formatPosition } from "#shared/utils/presentation";
import { recordVideoUrl } from "#shared/utils/record-video";
import { formatCompletionDate } from "#shared/utils/victors";
type PublicRecord = Omit<RecordEntry, "note"> & { fromSheet?: boolean };
const props = defineProps<{
  records: PublicRecord[];
  singleLevel?: boolean;
  players: (Player & { avatar?: string | null })[];
  levels: Level[];
  districts?: District[];
  highlightCompletions?: boolean;
  firstRecordIds?: number[];
}>();
const percent = (r: PublicRecord) => effectivePercent({ ...r, note: "" });
const playerMap = computed(() => new Map(props.players.map((p) => [p.id, p])));
const levelMap = computed(() => new Map(props.levels.map((l) => [l.id, l])));
const video = recordVideoUrl;
const linkedLevels = computed(
  () => new Set(props.levels.filter(hasLevelPage).map((level) => level.id)),
);
const firstIds = computed(() => new Set(props.firstRecordIds ?? []));
const districtRegions = computed(
  () =>
    new Map(
      props.districts?.map((district) => [district.id, district.region]) ?? [],
    ),
);
function regionalMark(record: PublicRecord) {
  if (percent(record) !== 100) return "";
  const districtId = playerMap.value.get(record.playerId)?.districtId;
  const region = districtId ? districtRegions.value.get(districtId) : null;
  return region === "spb" && record.isFirstSpb
    ? "Первый в СПб"
    : region === "lo" && record.isFirstLo
      ? "Первый в ЛО"
      : "";
}
</script>
<template>
  <div v-if="records.length" class="table-wrap records-wrap">
    <table class="records-table">
      <thead>
        <tr>
          <th>{{ singleLevel ? "Игрок" : "Игрок и уровень" }}</th>
          <th>Результат</th>
          <th>Дата</th>
          <th><span class="video-heading">Видео</span></th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="r in records"
          :key="r.id"
          :class="{
            'completed-record': highlightCompletions && percent(r) === 100,
            'first-record': highlightCompletions && firstIds.has(r.id),
          }"
        >
          <td>
            <div class="record-person">
              <UserAvatar
                :name="playerMap.get(r.playerId)?.name || 'Игрок'"
                :url="playerMap.get(r.playerId)?.avatar"
              />
              <div>
                <NuxtLink :to="`/players/${r.playerId}`" class="player-name">{{
                  playerMap.get(r.playerId)?.name || "Игрок"
                }}</NuxtLink>
                <small
                  v-if="
                    (r.isVerifier ||
                      levelMap.get(r.levelId)?.verificationPlayerId ===
                        r.playerId) &&
                    percent(r) === 100
                  "
                  class="verifier-mark"
                  ><AppIcon name="check" :size="13" />Верифер</small
                >
                <NuxtLink
                  v-if="!singleLevel && linkedLevels.has(r.levelId)"
                  :to="`/levels/${r.levelId}`"
                  class="level-name"
                  >{{ levelMap.get(r.levelId)?.name || "Уровень" }}</NuxtLink
                >
                <span v-else-if="!singleLevel" class="level-name">{{
                  levelMap.get(r.levelId)?.name || "Уровень"
                }}</span>
                <small v-if="r.isFirstRk" class="rk-victor">Первый в РК</small>
                <small
                  v-if="!r.isFirstRk && regionalMark(r)"
                  class="rk-victor"
                  >{{ regionalMark(r) }}</small
                >
              </div>
            </div>
          </td>
          <td>
            <div class="result" :class="{ complete: percent(r) === 100 }">
              <span
                ><AppIcon v-if="percent(r) === 100" name="check" />{{
                  formatPosition(percent(r))
                }}%</span
              >
              <div class="progress-track" aria-hidden="true">
                <span :style="{ width: percent(r) + '%' }" />
              </div>
              <small
                v-if="highlightCompletions && firstIds.has(r.id)"
                class="first-note"
                >Первое прохождение в регионе</small
              >
            </div>
          </td>
          <td class="record-date">
            <time v-if="r.achievedAt" :datetime="r.achievedAt">{{
              formatCompletionDate(r.achievedAt)
            }}</time
            ><span v-else>Не указана</span>
          </td>
          <td class="video-cell">
            <div class="record-actions">
              <a
                v-if="video(r)"
                :href="video(r)"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="`Смотреть рекорд ${playerMap.get(r.playerId)?.name || ''} на ${levelMap.get(r.levelId)?.name || 'уровне'}`"
                title="Смотреть видео"
                ><AppIcon name="play" /></a
              ><span v-else class="no-video">—</span>
              <EntityEditButton
                resource="records"
                :entity-id="r.id"
                :label="`Редактировать рекорд ${playerMap.get(r.playerId)?.name || ''}`"
                compact
              />
              <EntityDeleteButton
                compact
                resource="records"
                :entity-id="r.id"
              />
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div v-else class="empty-records">
    <AppIcon name="trophy" />
    <h3>Рекордов пока нет</h3>
    <p>
      Прохождения и прогрессы появятся здесь после добавления или импорта из
      глобала.
    </p>
  </div>
</template>
<style scoped lang="scss">
.records-wrap {
  min-width: 0;
}
.records-table {
  th,
  td {
    padding: 14px 11px;
  }
  th:first-child,
  td:first-child {
    padding-left: 0;
  }
  th:last-child,
  td:last-child {
    text-align: right;
    padding-right: 1px;
  }
  th:last-child {
    width: 1%;
  }
  td:first-child {
    width: 43%;
  }
  td:nth-child(2) {
    min-width: 110px;
  }
}
.record-person,
.record-actions,
.result > span,
.verifier-mark {
  display: flex;
  align-items: center;
}
.record-person {
  gap: 13px;
  img {
    width: 43px;
    height: 43px;
  }
  > div {
    min-width: 0;
    overflow-wrap: anywhere;
    line-height: 1.3;
  }
  .player-name {
    font-size: 18px;
    font-weight: 655;
    letter-spacing: -0.035em;
  }
}
.level-name,
.rk-victor,
.verifier-mark {
  font-size: 13px;
  margin-top: 3px;
  font-weight: 505;
}
.level-name,
.rk-victor {
  display: block;
}
.level-name {
  color: var(--muted);
}
.rk-victor,
.first-note {
  color: var(--warm);
}
.verifier-mark {
  color: var(--success);
  gap: 5px;
}
.result {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  > span {
    font: 600 16px var(--numeric);
    gap: 4px;
    svg {
      width: 17px;
      height: 17px;
    }
  }
  &.complete > span {
    color: var(--success);
  }
}
.first-note {
  font-size: 12px;
}
.progress-track {
  height: 4px;
  border-radius: 6px;
  overflow: hidden;
  background: var(--surface-raised);
  width: min(90px, 100%);
  span {
    display: block;
    height: 100%;
    background: var(--water);
    border-radius: inherit;
  }
}
.complete .progress-track {
  display: none;
}
.record-date {
  font-size: 14px;
  color: var(--muted);
}
.record-actions {
  gap: 7px;
  justify-content: flex-end;
  > a,
  .no-video {
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    flex-shrink: 0;
  }
  > a {
    background: var(--surface);
    border-radius: 50%;
    box-shadow: var(--lift);
    transition: all 0.28s var(--ease);
    &:hover {
      transform: translateY(-2px);
      background: var(--ink);
      color: var(--on-ink);
    }
  }
  svg {
    width: 18px;
  }
  .no-video {
    color: var(--muted);
  }
}
.empty-records {
  text-align: center;
  padding: 36px 0;
  color: var(--muted);
  h3 {
    margin-block: 12px 6px;
    color: var(--text);
  }
  p {
    max-width: 38ch;
    margin: auto;
  }
}
@container (max-width: 720px) {
  .record-actions {
    flex-wrap: wrap;
  }
}
@media (max-width: 710px) {
  .records-table,
  tbody,
  tr,
  td {
    display: block;
  }
  .records-table thead {
    display: none;
  }
  .records-table tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    gap: 3px 12px;
    padding: 15px 0;
    align-items: center;
    grid-template-areas: "name number" "date links";
  }
  .records-table tr + tr {
    border-top: 1px solid var(--line);
  }
  .records-table td,
  .records-table td:first-child,
  .records-table td:nth-child(2) {
    width: auto;
    border: 0;
    padding: 0;
    min-width: 0;
  }
  td:first-child {
    grid-area: name;
  }
  td:nth-child(2) {
    grid-area: number;
    justify-self: end;
  }
  td:nth-child(3) {
    grid-area: date;
  }
  .records-table .record-date {
    padding-left: 47px;
    font-size: 13px;
  }
  td:last-child {
    grid-area: links;
  }
  .record-person {
    gap: 9px;
    img {
      width: 38px;
      height: 38px;
    }
    .player-name {
      font-size: 16px;
    }
  }
  .record-actions {
    gap: 3px;
    flex-wrap: wrap;
    max-width: 138px;
  }
  .result {
    align-items: end;
    max-width: 102px;
    text-align: right;
  }
}
</style>
