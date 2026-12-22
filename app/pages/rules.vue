<script setup lang="ts">
import { formatPosition, formatScore } from "#shared/utils/presentation";
import { progressPosition, geometricMean } from "#shared/utils/rating";
const section = ref("players");
const barHeight = (n: number | "" | undefined) =>
  n && n >= 1 && n <= 150 ? (151 - n) / 150 : n === "" ? 1 / 150 : 0;
const rulesContent = ref<HTMLElement>();
let frame = 0;
let sections: HTMLElement[] = [];

function updateSection() {
  frame = 0;
  const last = sections.at(-1);
  if (!last) return;
  const atEnd =
    window.scrollY + window.innerHeight >=
    document.documentElement.scrollHeight - 1;
  if (atEnd) {
    // Tall windows can clamp several different anchors to the same scroll position.
    const target = sections.find(
      (el) => el.id === window.location.hash.slice(1),
    );
    section.value =
      target && target.getBoundingClientRect().top >= -1 ? target.id : last.id;
    return;
  }
  const readingLine = Math.min(160, window.innerHeight * 0.22);
  section.value =
    sections.findLast((el) => el.getBoundingClientRect().top <= readingLine)
      ?.id ?? "players";
}

function scheduleSection() {
  if (!frame) frame = requestAnimationFrame(updateSection);
}
onMounted(() => {
  sections = Array.from(
    rulesContent.value!.querySelectorAll<HTMLElement>(".rule-section"),
  );
  window.addEventListener("scroll", scheduleSection, { passive: true });
  window.addEventListener("resize", scheduleSection);
  window.addEventListener("hashchange", scheduleSection);
  scheduleSection();
});
onBeforeUnmount(() => {
  window.removeEventListener("scroll", scheduleSection);
  window.removeEventListener("resize", scheduleSection);
  window.removeEventListener("hashchange", scheduleSection);
  cancelAnimationFrame(frame);
});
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
          В зачёт идут шесть лучших результатов. Система основана на GD Stats by
          Lev.
        </p>
      </div>
      <NuxtLink to="/forecast" class="ts-button"
        >Будущий рейтинг <AppIcon name="arrow" :size="18"
      /></NuxtLink>
    </header>
    <div class="rules-layout">
      <nav class="rules-nav" aria-label="Разделы правил">
        <a
          href="#players"
          :aria-current="section === 'players' ? 'location' : undefined"
          ><AppIcon name="users" />Игроки</a
        ><a
          href="#progress"
          :aria-current="section === 'progress' ? 'location' : undefined"
          ><AppIcon name="trophy" />Прогрессы</a
        ><a
          href="#districts"
          :aria-current="section === 'districts' ? 'location' : undefined"
          ><AppIcon name="map" />Районы</a
        ><a
          href="#sources"
          :aria-current="section === 'sources' ? 'location' : undefined"
          ><AppIcon name="globe" />Источники</a
        ><a
          href="#legacy"
          :aria-current="section === 'legacy' ? 'location' : undefined"
          ><AppIcon name="archive" />Legacy и история</a
        >
      </nav>
      <div ref="rulesContent" class="rules-content">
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
          <div class="rule-callout">
            <AppIcon name="check" />
            <p>
              <strong>Меньше балл — выше место.</strong> Одинаковый балл даёт
              одинаковое место. Пустой слот равен 150. Результат хуже 150 не
              заменяет пустой слот.
            </p>
          </div>
          <div class="example-panel panel">
            <h3>Расчёт по шести результатам</h3>
            <div class="hardest-controls">
              <label v-for="(_, i) in hardestInputs" :key="i"
                ><span class="meter" aria-hidden="true"
                  ><i
                    :style="{
                      transform:
                        'scaleY(' +
                        barHeight(hardestInputs[i]).toFixed(5) +
                        ')',
                    }"
                /></span>
                <span><span class="sr-only">Результат </span>{{ i + 1 }}</span
                ><input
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
              Чем выше столбец, тем лучше позиция результата. Пустое поле
              считается за позицию 150. Для прогресса введите условную позицию
              из формулы ниже.
            </p>
          </div>
          <h3>Приравненные уровни</h3>
          <p>
            Администрация может приравнять уровень вне списка к уровню из
            топа-150. Если его приравняли к The Golden, за 100% игрок получает
            текущий вес The Golden. В профиле остаётся название пройденного
            уровня. Такой рекорд не меняет общий лист и рейтинг районов. Если
            The Golden покинет топ-150, рекорд перестанет влиять на балл.
          </p>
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
              <dd>Конец уровня, последняя возможность погибнуть</dd>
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
                ><RangeSlider
                  v-model="exampleProgress"
                  :min="1"
                  :max="99"
                  aria-label="Прогресс прохождения"
                  :aria-valuetext="exampleProgress + '%'"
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
.rules-page {
  max-width: 1120px;
  margin: auto;
}
.page-heading {
  align-items: center;
  margin-bottom: clamp(38px, 5vw, 71px);
}
h1 {
  font-size: clamp(44px, 5vw, 74px);
}
.page-intro {
  max-width: 49ch;
}
.ts-button {
  flex-shrink: 0;
  min-height: 50px;
  padding-inline: 20px;
  gap: 14px;
}
.rules-layout {
  display: grid;
  grid-template-columns: 235px minmax(0, 1fr);
  align-items: start;
  gap: clamp(36px, 6.8vw, 108px);
}
.rules-nav {
  position: sticky;
  top: 24px;
  padding: 8px;
  display: grid;
  gap: 3px;
  border-radius: calc(var(--control) + 8px);
  background: var(--surface);
  box-shadow: var(--shadow), var(--glint);
  a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 13px 15px;
    border-radius: var(--control);
    font-size: 15px;
    color: var(--muted);
    font-weight: 550;
    transition:
      background 0.28s,
      color 0.24s;
  }
  a:hover {
    color: var(--text);
    background: var(--surface-raised);
  }
  a[aria-current] {
    background: var(--ink);
    color: var(--on-ink);
    box-shadow: var(--lift);
  }
}
.rules-content {
  min-width: 0;
}
.rule-section {
  h2 {
    margin-bottom: 20px;
  }
  & + & {
    margin-top: clamp(46px, 6vw, 82px);
    padding-top: clamp(30px, 4.4vw, 60px);
    border-top: 1px solid var(--line);
  }
  > p {
    margin: 14px 0 0;
    font-size: clamp(16px, 1.22vw, 18px);
    line-height: 1.65;
    letter-spacing: -0.017em;
    max-width: 69ch;
  }
  > p a {
    color: var(--accent);
    font-weight: 585;
  }
  > h3 {
    margin-top: 36px;
  }
}
.formula {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border-radius: var(--radius-sm);
  padding: 22px;
  background: var(--accent-soft);
  color: var(--text);
  margin: 23px 0;
  code {
    font: 565 clamp(17px, 1.4vw, 21px)/1.62 var(--numeric);
    letter-spacing: -0.02em;
    background: none;
    padding: 0;
    overflow-wrap: normal;
  }
}
.rule-callout {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 20px 0;
  svg {
    color: var(--success);
    margin-top: 2px;
  }
  p {
    font-size: 16px;
    line-height: 1.52;
  }
}
.formula-legend {
  display: grid;
  gap: 10px;
  margin-block: 21px;
}
.formula-legend div {
  display: flex;
  align-items: baseline;
  gap: 15px;
}
dt {
  color: var(--accent);
  font: 665 18px var(--numeric);
  min-width: 20px;
}
.example-panel {
  margin-top: 29px;
  p {
    font-size: 15px;
    color: var(--muted);
    margin: 18px 0 0;
  }
  h3 {
    margin: 0;
  }
  .hardest-equation {
    text-align: center;
    font: 520 17px/1.53 var(--numeric);
    color: var(--text);
    background: var(--surface-raised);
    border-radius: var(--radius-sm);
    padding: 14px;
    letter-spacing: -0.019em;
    overflow-wrap: anywhere;
  }
  .hardest-equation strong {
    font-size: 22px;
    color: var(--accent);
    white-space: nowrap;
    letter-spacing: -0.03em;
  }
  input:where([type="number"]) {
    background: var(--surface);
  }
}
.hardest-controls {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  align-items: end;
  gap: 10px;
  margin: 24px 0 0;
  label {
    text-align: center;
    color: var(--muted);
    font: 555 14px var(--numeric);
  }
  input {
    padding: 8px;
    text-align: center;
    color: var(--text);
    font: 545 16px var(--numeric);
  }
  input::-webkit-inner-spin-button {
    display: none;
  }
}
.meter {
  display: block;
  position: relative;
  width: min(34px, 60%);
  height: 91px;
  justify-self: center;
  i {
    position: absolute;
    inset: 0;
    transform-origin: bottom;
    transition: transform 0.47s var(--spring);
    border-radius: 20px;
    background: linear-gradient(112deg, var(--sky), var(--signal) 68%);
    box-shadow:
      inset 2px 3px 4px #fff5,
      inset -2px -3px 4px #6c381319,
      0 6px 12px -4px rgb(var(--umber) / 0.1);
  }
}
.example-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  > span {
    font-size: 14px;
    color: var(--muted);
  }
}
.example-controls {
  margin-top: 24px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: end;
  gap: 19px;
  .progress-control {
    grid-area: 2/1/3/3;
  }
}
.progress-control > span:first-child,
.range-endpoints {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.progress-control strong {
  font: 660 18px var(--numeric);
  color: var(--accent);
}
.range-endpoints {
  font-size: 13px;
  color: var(--muted);
}
.progress-control {
  gap: 1px;
}
.example-result {
  padding: 12px 14px;
  background: var(--surface-raised);
  border-radius: var(--radius-sm);
  span {
    display: block;
    color: var(--muted);
    font-size: 14px;
  }
  strong {
    font: 670 clamp(25px, 2.1vw, 36px)/1.2 var(--numeric);
    letter-spacing: -0.047em;
    color: var(--accent);
  }
}
.source-links {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-block: 22px;
  a {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    background: var(--surface);
    padding: 21px;
    border-radius: var(--radius-sm);
    box-shadow: var(--lift);
    transition: transform 0.36s var(--spring);
    &:hover {
      transform: translateY(-3px);
      color: var(--accent);
    }
  }
  strong {
    display: block;
    font-size: 18px;
    letter-spacing: -0.036em;
    font-weight: 650;
  }
  small {
    display: block;
    color: var(--muted);
    font-size: 14px;
    line-height: 1.38;
    margin-top: 3px;
  }
}
:root[data-design="sails"] {
  h1 {
    font: var(--display-weight) clamp(36px, 3.8vw, 53px)/1.14 var(--display);
    letter-spacing: -0.038em;
    transform: rotate(-1.3deg);
  }
  .formula {
    rotate: -0.6deg;
  }
  .rules-nav a[aria-current] {
    rotate: -1.6deg;
  }
}
@media (min-width: 1051px) {
  :root[data-design="sails"] .rules-layout {
    grid-template-columns: minmax(0, 1fr) 235px;
  }
  :root[data-design="sails"] .rules-nav {
    grid-column: 2;
    grid-row: 1;
  }
}
@media (max-width: 980px) {
  .rules-layout {
    display: block;
  }
  .rules-nav {
    position: relative;
    top: 0;
    display: flex;
    overflow-x: auto;
    gap: 5px;
    margin-bottom: 34px;
    scrollbar-width: thin;
    padding: 5px;
    a {
      white-space: nowrap;
      font-size: 14px;
      padding: 11px 14px;
      gap: 7px;
    }
  }
}
@media (max-width: 700px) {
  .page-heading {
    margin-bottom: 24px;
  }
  h1,
  :root[data-design="sails"] h1 {
    font-size: clamp(30px, 7vw, 44px);
  }
  .rules-nav {
    margin-bottom: 26px;
  }
  .rules-nav a {
    padding: 12px;
    font-size: 14px;
  }
  .rules-nav svg {
    display: none;
  }
  .source-links {
    grid-template-columns: 1fr;
  }
  .formula {
    padding: 14px;
    code {
      font-size: 16px;
    }
  }
  .ts-button {
    min-height: 44px;
    font-size: 14px;
  }
  .example-panel {
    padding: 18px;
    margin-inline: -3px;
  }
  .example-controls {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 10px;
    label:first-child {
      grid-column: 1/-1;
    }
    .progress-control {
      grid-area: 3/1/4/3;
    }
    .example-result {
      grid-column: 1/-1;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
  }
  .hardest-controls {
    gap: 5px;
    margin-top: 20px;
    label {
      font-size: 12px;
    }
  }
  .hardest-controls input {
    padding: 9px 0;
    font-size: 14px;
    border-radius: 10px;
  }
  .example-panel .hardest-equation {
    font-size: 14px;
    padding: 12px;
  }
}
@media (max-width: 360px) {
  .hardest-controls {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 9px;
  }
  .meter {
    height: 60px;
  }
}
</style>
