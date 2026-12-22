<script setup lang="ts">
import { formatPosition, formatScore } from "#shared/utils/presentation";
import { progressPosition, geometricMean } from "#shared/utils/rating";
const examplePlace = ref(12),
  exampleProgress = ref(75),
  exampleList = ref(50),
  exampleEnd = ref(98);
const hardestInputs = ref<(number | "")[]>([1, 10, 25, 50, 100, 150]);
const hardestPositions = computed(() =>
  hardestInputs.value
    .map((value) => (value === "" ? 150 : Number(value)))
    .sort((a, b) => a - b),
);
const hardestResult = computed(() =>
  hardestPositions.value.every(
    (value) => Number.isFinite(value) && value >= 1 && value <= 150,
  )
    ? geometricMean(hardestPositions.value)
    : null,
);
const exampleResult = computed(() => {
  const position = Number(examplePlace.value);
  if (!Number.isFinite(position) || position < 1 || position > 150) return null;
  return progressPosition(
    position,
    Number(exampleProgress.value),
    Number(exampleList.value),
    Number(exampleEnd.value),
  );
});
useHead({ title: "Как считается рейтинг · СПб Demonlist" });
</script>
<template>
  <article class="rules-page">
    <header class="page-heading">
      <div>
        <h1>Как считается рейтинг</h1>
        <p class="page-intro">
          Рейтинг сделан на основе GD Stats by Lev. Шесть сильнейших результатов
          — одна формула для всего региона.
        </p>
      </div>
    </header>
    <div class="rules-layout">
      <nav class="rules-nav" aria-label="Разделы правил">
        <a href="#players"><AppIcon name="users" />Игроки</a
        ><a href="#progress"><AppIcon name="trophy" />Прогрессы</a
        ><a href="#districts"><AppIcon name="map" />Районы</a
        ><a href="#sources"><AppIcon name="globe" />Источники</a
        ><a href="#legacy"><AppIcon name="archive" />Legacy и история</a>
      </nav>
      <div class="rules-content">
        <section id="players" class="rule-section">
          <h2>Рейтинг игроков</h2>
          <p>
            Каждое прохождение получает позицию уровня в СПб-листе. Чем сложнее
            уровень, тем меньше его номер и тем сильнее результат. Из достижений
            игрока выбираются шесть лучших.
          </p>
          <div class="formula">
            <code>Балл = ⁶√(h₁ × h₂ × h₃ × h₄ × h₅ × h₆)</code>
          </div>
          <p>
            Балл — среднее геометрическое шести лучших результатов. Перемножаем
            их позиции и извлекаем корень шестой степени. Если новый результат
            сильнее шестого, он занимает его место. Для каждого уровня берётся
            лучший результат. Прохождение заменяет прогресс.
          </p>
          <p>
            Администрация может приравнять уровень вне списка к уровню из
            топа-150. Если его приравняли к The Golden, за 100% игрок получает
            текущий вес The Golden. В профиле остаётся название пройденного
            уровня. Такой рекорд не меняет общий лист и рейтинг районов. Если
            The Golden покинет топ-150, рекорд перестанет влиять на балл.
          </p>
          <div class="rule-callout">
            <AppIcon name="check" />
            <p>
              <strong>Меньше балл — выше место.</strong> Одинаковый балл даёт
              одинаковое место. Пустой слот равен 150. Результат хуже 150 не
              заменяет пустой слот.
            </p>
          </div>
          <div class="example-panel panel">
            <h3>Попробуйте шесть хардестов</h3>
            <div class="hardest-controls">
              <label v-for="(_, i) in hardestInputs" :key="i"
                >Результат {{ i + 1
                }}<input
                  v-model.number="hardestInputs[i]"
                  type="number"
                  min="1"
                  max="150"
                  step="0.01"
                  placeholder="150"
              /></label>
            </div>
            <p class="hardest-equation" aria-live="polite">
              <template v-if="hardestResult !== null"
                >⁶√({{
                  hardestPositions.map((h) => formatPosition(h)).join(" × ")
                }}) =
                <strong>{{ formatScore(hardestResult) }}</strong></template
              ><template v-else>Укажите позиции от 1 до 150.</template>
            </p>
            <p>
              Пустое поле — позиция 150. Для прогресса введите его условную
              позицию из формулы ниже.
            </p>
          </div>
        </section>
        <section id="progress" class="rule-section">
          <h2>Как учитываются прогрессы</h2>
          <p>
            Прогресс получает условную позицию и может занять любое из шести
            мест в наборе игрока. Для расчёта берётся место h, на которое
            уровень встал бы среди всех пройденных в Петербурге и области. До
            первого прохождения уровень не появляется в основном листе.
          </p>
          <div class="formula">
            <code>f = h × 2 × (T / c)<sup>ln(2) / ln(T / t)</sup></code>
          </div>
          <dl class="formula-legend">
            <div>
              <dt>h</dt>
              <dd>Место уровня в СПб-листе, если бы он был пройден</dd>
            </div>
            <div>
              <dt>c</dt>
              <dd>Процент прогресса игрока</dd>
            </div>
            <div>
              <dt>t</dt>
              <dd>Минимальный лист-процент</dd>
            </div>
            <div>
              <dt>T</dt>
              <dd>Конец уровня: последняя возможность умереть</dd>
            </div>
          </dl>
          <p>
            Лист-процент и процент конца уровня берутся из топа-150 Coreboard.
            Сам уровень также должен находиться в текущем глобальном топе-150
            Demonlist. Прогресс ниже t не учитывается, а c выше T ограничивается
            значением T.
          </p>
          <div class="example-panel panel">
            <div class="example-heading">
              <h3>Попробуйте формулу</h3>
              <span>Пороги можно изменить</span>
            </div>
            <div class="example-controls">
              <label
                >Место уровня h<input
                  v-model.number="examplePlace"
                  type="number"
                  min="1"
                  max="150"
                  step="1" /></label
              ><label class="progress-control"
                ><span
                  >Прогресс c <strong>{{ exampleProgress }}%</strong></span
                ><input
                  v-model.number="exampleProgress"
                  type="range"
                  min="1"
                  max="99"
                  step="1"
                /><span class="range-endpoints"
                  ><span>1%</span><span>99%</span></span
                ></label
              >
              <label
                >Лист-процент t<input
                  v-model.number="exampleList"
                  type="number"
                  min="0.01"
                  max="99.99"
                  step="0.01" /></label
              ><label
                >Конец уровня T<input
                  v-model.number="exampleEnd"
                  type="number"
                  min="0.01"
                  max="100"
                  step="0.01"
              /></label>
              <div class="example-result" aria-live="polite">
                <span>Условная позиция</span
                ><strong>{{
                  exampleResult === null ? "—" : formatPosition(exampleResult)
                }}</strong>
              </div>
            </div>
            <p v-if="exampleResult === null">
              Введите место от 1 до 150 и пороги 0 &lt; t &lt; T ≤ 100. Прогресс
              ниже t и условная позиция хуже 150 не входят в шестёрку.
            </p>
            <p v-else>
              Эта позиция сравнивается с остальными результатами игрока. Чем
              ближе прогресс к концу уровня, тем сильнее результат.
            </p>
          </div>
        </section>
        <section id="districts" class="rule-section">
          <h2>Рейтинг районов</h2>
          <p>
            В зачёт идут шесть самых сложных уникальных прохождений игроков
            района и достижения, отдельно добавленные администрацией. Повторные
            прохождения одного уровня считаются один раз. Прогрессы не
            учитываются.
          </p>
          <p>
            Для района тоже берём среднее геометрическое по шести позициям.
            Пустое место равно 150. Достижения за пределами местного топа-150
            остаются в карточке района, но не улучшают балл.
          </p>
          <p>
            У игрока один район. При его смене все прохождения переходят в зачёт
            нового района.
          </p>
        </section>
        <section id="sources" class="rule-section">
          <h2>Источники и обновления</h2>
          <div class="source-links">
            <a
              href="https://demonlist.org/api-docs"
              target="_blank"
              rel="noopener noreferrer"
              ><span
                ><strong>Global Demonlist</strong
                ><small>Глобальные позиции и принятые рекорды</small></span
              ><AppIcon name="external" /></a
            ><a
              href="https://coreboard.pythonanywhere.com/main/levels"
              target="_blank"
              rel="noopener noreferrer"
              ><span
                ><strong>Coreboard</strong
                ><small>Лист-проценты и эндинги топа-150</small></span
              ><AppIcon name="external"
            /></a>
          </div>
          <p>
            Принятые рекорды привязанных глобальных профилей импортируются
            автоматически. Администрация также может принимать результаты
            самостоятельно.
          </p>
          <p>
            Если рекорд исчез из глобала, он сохраняется в расчёте с отметкой до
            решения администрации. При сбое источника остаются последние успешно
            загруженные данные.
          </p>
        </section>
        <section id="legacy" class="rule-section">
          <h2>Legacy и история</h2>
          <p>
            Если выше уровня с ручной позицией добавляют новый уровень, его
            место сдвигается на одну строку. Когда приравненный уровень получает
            собственное место в Global Demonlist, приравнивание снимается.
            Подтверждённое прохождение учитывается на новой позиции по общим
            правилам.
          </p>
          <p>
            <NuxtLink to="/demonlist?list=legacy">Legacy list</NuxtLink> хранит
            уровни, покинувшие местный топ-150. Дата вылета — момент, когда сайт
            обнаружил изменение, а не восстановленная историческая дата.
          </p>
          <p>
            В <NuxtLink to="/changelog">истории изменений</NuxtLink> сохраняются
            постановки и перестановки уровней, переходы между Main list (1–75),
            Extended list (76–150) и Legacy list, а также изменения мест игроков
            и районов. У каждой постановки своя запись. В ней же указаны уровни,
            которые из-за неё перешли в Extended или Legacy. Когда у игрока не
            остаётся зачётных результатов, он выбывает из топа. Профиль и
            история сохраняются. Изменения места одного игрока за пять минут
            объединяются. В истории остаются начальная позиция, итоговое место и
            последний балл. Изменение только балла не создаёт событие. Новые
            рекорды на Legacy-уровнях больше не принимаются.
          </p>
        </section>
      </div>
    </div>
  </article>
</template>
<style scoped lang="scss">
.hardest-controls {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  label {
    min-width: 0;
  }
}
.hardest-equation {
  overflow-wrap: anywhere;
  font-size: 18px;
}
@media (max-width: 520px) {
  .hardest-controls {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.page-heading h1 {
  margin-bottom: 13px;
}
.rules-layout {
  display: grid;
  grid-template-columns: 205px minmax(0, 790px);
  gap: 50px;
  margin-top: 40px;
}
.rules-nav {
  display: flex;
  flex-direction: column;
  gap: 5px;
  align-self: start;
  position: sticky;
  top: 100px;
  border-left: 1px solid var(--line);
  a {
    display: flex;
    align-items: center;
    gap: 10px;
    color: var(--muted);
    font-size: 14px;
    padding: 11px 17px;
    text-decoration: none;
    &:hover {
      color: var(--accent);
    }
    svg {
      width: 15px;
      height: 15px;
    }
  }
}
.rules-content {
  min-width: 0;
}
.rule-section {
  padding-bottom: 36px;
  margin-bottom: 34px;
  border-bottom: 1px solid var(--line);
  scroll-margin-top: 100px;
  &:last-child {
    border: none;
    margin-bottom: 0;
    padding-bottom: 0;
  }
  h2 {
    font-size: 26px;
    margin: 0 0 20px;
  }
  > p {
    font-size: 16px;
    color: var(--muted);
    line-height: 1.9;
    margin: 16px 0;
  }
}
.rule-callout {
  display: flex;
  align-items: flex-start;
  gap: 13px;
  padding: 18px 20px;
  margin-top: 24px;
  background: var(--accent-soft);
  border-left: 2px solid var(--accent);
  > svg {
    color: var(--accent);
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    margin-top: 2px;
  }
  p {
    font-size: 14px;
    color: var(--muted);
    line-height: 1.8;
    margin: 0;
  }
  strong {
    color: var(--text);
    font-weight: 500;
  }
}
.formula {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 26px;
  margin: 26px 0;
  overflow-x: auto;
  code {
    background: none;
    padding: 0;
    border-radius: 0;
    font-family: "Golos Text", sans-serif;
    font-size: clamp(17px, 2vw, 24px);
    white-space: nowrap;
    color: var(--accent);
  }
  sup {
    font-size: 14px;
    padding-left: 4px;
  }
}
.formula-legend {
  margin: 20px 0 24px;
  display: grid;
  gap: 13px;
  div {
    display: flex;
    align-items: baseline;
    gap: 18px;
    font-size: 14px;
  }
  dt {
    color: var(--accent);
    font-weight: 600;
    width: 10px;
    flex-shrink: 0;
  }
  dd {
    margin: 0;
    color: var(--muted);
    line-height: 1.65;
  }
}
.example-panel {
  padding: 24px;
  margin-top: 25px;
  > p {
    margin: 20px 0 0;
    font-size: 14px;
    color: var(--muted);
    line-height: 1.7;
  }
}
.example-heading {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
  h3 {
    font-size: 14px;
    font-weight: 500;
    margin: 0;
  }
  > span {
    font-size: 14px;
    color: var(--muted);
  }
}
.example-controls {
  display: grid;
  grid-template-columns: 110px minmax(100px, 1fr) 130px;
  gap: 26px;
  align-items: start;
  label {
    display: flex;
    flex-direction: column;
    gap: 9px;
    color: var(--muted);
    font-size: 14px;
  }
  input[type="number"] {
    width: 100%;
    font-size: 16px;
    padding: 9px 12px;
  }
}
.progress-control {
  > span:first-child {
    display: flex;
    align-items: center;
    justify-content: space-between;
    strong {
      font-size: 15px;
      color: var(--text);
      font-weight: 500;
    }
  }
  input[type="range"] {
    width: 100%;
    accent-color: var(--accent);
    padding: 0;
    height: 22px;
    cursor: pointer;
    background: transparent;
  }
  .range-endpoints {
    display: flex;
    justify-content: space-between;
    font-size: 14px;
    margin-top: -5px;
  }
}
.example-result {
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-left: 1px solid var(--line);
  padding-left: 24px;
  span {
    font-size: 14px;
    color: var(--muted);
  }
  strong {
    color: var(--accent);
    font-size: 26px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
}
.source-links {
  margin: 24px 0;
  border-top: 1px solid var(--line);
  a {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 15px;
    padding: 18px 0;
    border-bottom: 1px solid var(--line);
    text-decoration: none;
    span {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    strong {
      font-size: 15px;
      font-weight: 500;
      color: var(--text);
    }
    small {
      font-size: 14px;
      color: var(--muted);
    }
    svg {
      width: 15px;
      height: 15px;
    }
    &:hover strong {
      color: var(--accent);
    }
  }
}
@media (max-width: 900px) {
  .rules-layout {
    grid-template-columns: 1fr;
    gap: 25px;
  }
  .rules-nav {
    position: static;
    flex-direction: row;
    flex-wrap: wrap;
    border-left: 0;
    border-bottom: 1px solid var(--line);
    padding-bottom: 20px;
    gap: 10px;
    a {
      padding: 7px 10px 7px 0;
    }
  }
}
@media (max-width: 550px) {
  .rule-section h2 {
    font-size: 22px;
  }
  .example-panel {
    padding: 20px;
  }
  .example-controls {
    grid-template-columns: 90px 1fr;
    gap: 20px;
  }
  .example-result {
    grid-column: 1 / -1;
    border-left: 0;
    padding-left: 0;
    border-top: 1px solid var(--line);
    padding-top: 18px;
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
  .formula {
    padding: 20px 16px;
  }
}
</style>
