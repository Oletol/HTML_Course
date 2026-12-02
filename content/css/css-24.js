/* ==================================================================
   Шаг css-24 · Собственные флажки и переключатели
   Модуль «CSS: раскладка и интерфейс», второй шаг блока
   «Формы и интерфейс». Продолжает оба файла шага css-23
   (starter: previous для HTML и CSS).

   Что делает студент:
   – добавляет в форму строку согласия с флажком и строку
     с переключателем – флажком с ролью switch;
   – убирает рисунок браузера записью appearance: none
     и собирает элемент управления заново: рамка, скругление,
     размер в em от кегля подписи;
   – рисует отметку псевдоэлементом ::before: галочку обрезкой
     clip-path, точку переключателя скруглением, появление –
     свойством scale в состоянии :checked;
   – возвращает кольцо фокуса, которое ушло вместе с рисунком,
     и описывает выключенное состояние;
   – собирает переключатель: дорожка шире, чем выше, ползунок
     переставляется выравниванием сетки;
   – выделяет строку выбранного варианта селектором :has().

   Проверки измеряют отрисованную форму при 1280 пикселях:
   вычисленное appearance, размеры рамки и строки, отметку
   у отмеченного и неотмеченного переключателя, пропорции
   дорожки и оформление подписи выбранного варианта.

   Разметка приходит из шага css-23; строку согласия и строку
   с переключателем студент дописывает перед кнопкой отправки.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, htmlLine, lastLine, addToHead, STYLE_LINK, rgbOf } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';
import { flexRules } from './css-14.js';
import { wrapRules } from './css-15.js';
import { gridRules, faqSel } from './css-16.js';
import { areaRules, wideSel } from './css-17.js';
import { positionRules } from './css-18.js';
import { mediaRules } from './css-19.js';
import { containerRules, formSel } from './css-20.js';
import { fluidRules } from './css-21.js';
import { imageRules } from './css-22.js';
import { fieldRules } from './css-23.js';

/* ---------- Форма на отрисованной странице ---------- */

const formIn = m => m.q('#signup form') || m.q('main form') || m.q('form');

const num = (cs, prop) => parseFloat(cs?.[prop]) || 0;

const inForm = (m, sel) => {
  const f = formIn(m);
  if (!f) return [];
  try { return [...f.querySelectorAll(sel)]; } catch { return []; }
};

const BOXES = 'input[type="checkbox"], input[type="radio"]';

/* ---------- Видимость отметки ---------- */

/* Отметка нарисована: у слоя есть содержимое, размер и краска,
   и он не сжат в точку свойством scale */
function markOn(cs) {
  if (!cs) return false;
  if ((cs.content || 'none') === 'none') return false;
  if ((cs.visibility || '') === 'hidden') return false;
  if (num(cs, 'opacity') < 0.1 && (cs.opacity || '') !== '') return false;

  const w = num(cs, 'inlineSize') || num(cs, 'width');
  const h = num(cs, 'blockSize') || num(cs, 'height');
  if (w < 0.5 || h < 0.5) return false;

  /* Свойство scale: «none» – не задано, «0» – отметка спрятана */
  const scale = (cs.scale || 'none').trim();
  if (scale !== 'none' && scale.split(/\s+/).some(v => Math.abs(parseFloat(v)) < 0.01)) return false;

  const bg = rgbOf(cs.backgroundColor);
  return (bg && bg.a > 0.1) || (cs.backgroundImage || 'none') !== 'none' || num(cs, 'borderTopWidth') > 0;
}

/* Элемент окрашен иначе: отличается фон или цвет рамки */
function paintedApart(a, b) {
  if (!a || !b) return false;
  return a.backgroundColor !== b.backgroundColor ||
    a.borderTopColor !== b.borderTopColor ||
    (a.backgroundImage || 'none') !== (b.backgroundImage || 'none');
}

/* ---------- Чтение таблицы стилей ---------- */

const rulesWhere = (c, test) => c.css.rules.filter(r => r.selectors.some(test));

const declMap = r => Object.fromEntries(r.decls.map(d => [d.prop.toLowerCase(), d.value.trim()]));

const zeroed = v => /^(none|hidden|0|0px|0rem|0em)$/i.test(String(v ?? '').trim());

function ringOn(d) {
  if ('outline' in d) return !zeroed(d.outline) && !/\b(none|hidden)\b/i.test(d.outline);
  return ['outline-style', 'outline-width', 'outline-color'].some(p => p in d && !zeroed(d[p]));
}

/* ---------- Разметка строк с элементами управления ---------- */

const CONSENT = 'consent';

function controlMarkup(pad, parts) {
  const rows = [];
  if (parts.consent) {
    rows.push(
      `${pad}<p>`,
      `${pad}  <label>`,
      `${pad}    <input type="checkbox" name="consent" value="yes" required>`,
      `${pad}    Согласен на обработку персональных данных`,
      `${pad}  </label>`,
      `${pad}</p>`);
  }
  if (parts.switch) {
    rows.push(
      `${pad}<p>`,
      `${pad}  <label>`,
      `${pad}    <input type="checkbox" name="remind" value="yes" role="switch" checked>`,
      `${pad}    Напомнить о занятии письмом`,
      `${pad}  </label>`,
      `${pad}</p>`);
  }
  return rows.join('\n');
}

/* Строки дописываются перед кнопкой отправки: порядок полей
   в форме совпадает с порядком действий посетителя */
function addControls(html) {
  const parts = {
    consent: !new RegExp(`name\\s*=\\s*["']${CONSENT}["']`, 'i').test(html),
    switch: !/role\s*=\s*["']switch["']/i.test(html)
  };
  if (!parts.consent && !parts.switch) return html;

  const m = /([ \t]*)<button\b[^>]*type\s*=\s*["']submit["'][^>]*>/i.exec(html) ||
    /([ \t]*)<button\b[^>]*>/i.exec(html);
  if (!m) return html;

  const pad = m[1] || '          ';
  const at = m.index + (m[1] ? m[1].length : 0);
  return `${html.slice(0, at)}${controlMarkup(pad, parts).trimStart()}\n${pad}${html.slice(at)}`;
}

/* ---------- Правильный вариант ---------- */

function controlRules(form) {
  return [
    '@layer base {',
    '  :root {',
    '    /* Размер элемента управления задан в em: он растёт вместе',
    '       с кеглем подписи, а не остаётся числом пикселей */',
    '    --control-size: 1.25em;',
    '    --control-mark: 0.6em;',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Группа переключателей: рамка и подпись группы из тех же',
    '     токенов, что у поля, варианты – в столбец */',
    `  ${form} fieldset {`,
    '    display: grid;',
    '    gap: var(--space-3xs);',
    '    margin: 0;',
    '    padding-block: var(--space-2xs) var(--space-xs);',
    '    padding-inline: var(--space-s);',
    '    border: 1px solid var(--field-border);',
    '    border-radius: var(--radius-s);',
    '  }',
    '',
    `  ${form} legend {`,
    '    padding-inline: var(--space-2xs);',
    '  }',
    '',
    '  /* Строка с флажком устроена иначе, чем строка с полем:',
    '     подпись стоит справа от элемента управления, а не над',
    '     ним. Селектор :has() отличает такую строку по тому,',
    '     что лежит внутри, и класс для этого не нужен. */',
    `  ${form} p:has(input[type="checkbox"]) {`,
    '    display: flex;',
    '  }',
    '',
    '  /* Элемент управления стоит внутри label, поэтому областью',
    '     нажатия работает вся строка, включая подпись */',
    `  ${form} label:has(input:is([type="checkbox"], [type="radio"])) {`,
    '    display: flex;',
    '    align-items: center;',
    '    gap: var(--space-2xs);',
    '    min-block-size: var(--field-size);',
    '    cursor: pointer;',
    '  }',
    '',
    '  /* Запись appearance: none убирает рисунок браузера целиком –',
    '     рамку, отметку, кольцо фокуса и действие accent-color.',
    '     Элемент при этом остаётся элементом управления: фокус,',
    '     подпись и роль в дереве доступности на месте, и всё',
    '     убранное нужно собрать заново.',
    '     Он перестаёт быть замещаемым элементом, и у него',
    '     появляется ::before, которым рисуют отметку.',
    '     Запись display: grid с выравниванием ставит отметку',
    '     в середину рамки без расчёта отступов. */',
    `  ${form} input:is([type="checkbox"], [type="radio"]) {`,
    '    appearance: none;',
    '    flex: none;',
    '    display: grid;',
    '    place-content: center;',
    '    inline-size: var(--control-size);',
    '    block-size: var(--control-size);',
    '    margin: 0;',
    '    padding: 2px;',
    '    border: 2px solid var(--field-border);',
    '    border-radius: var(--radius-s);',
    '    background-color: var(--field-bg);',
    '  }',
    '',
    '  /* Переключатель круглый, флажок со скруглением из шкалы:',
    '     форма рамки сообщает, можно ли выбрать несколько */',
    `  ${form} input[type="radio"] {`,
    '    border-radius: 50%;',
    '  }',
    '',
    '  /* Отметка: пустое содержимое, доля размера рамки и краска.',
    '     В неотмеченном состоянии она сжата в точку свойством',
    '     scale, а не удалена: так её появление останется ровным,',
    '     когда в следующем блоке к нему добавится переход. */',
    `  ${form} input:is([type="checkbox"], [type="radio"])::before {`,
    '    content: "";',
    '    inline-size: var(--control-mark);',
    '    block-size: var(--control-mark);',
    '    background-color: var(--color-bg);',
    '    scale: 0;',
    '  }',
    '',
    '  /* Галочка собрана обрезкой: прямоугольник превращается',
    '     в ломаную линию, и отметка не зависит ни от шрифта,',
    '     ни от внешнего файла */',
    `  ${form} input[type="checkbox"]:not([role="switch"])::before {`,
    '    clip-path: polygon(14% 44%, 0 60%, 40% 100%, 100% 18%, 86% 4%, 38% 70%);',
    '  }',
    '',
    `  ${form} input[type="radio"]::before {`,
    '    border-radius: 50%;',
    '  }',
    '',
    '  /* Отмеченное состояние: рамка и фон берут акцентный цвет,',
    '     отметка разворачивается. Различие несёт не только цвет,',
    '     но и форма – отметка внутри рамки. */',
    `  ${form} input:is([type="checkbox"], [type="radio"]):checked {`,
    '    border-color: var(--color-accent);',
    '    background-color: var(--color-accent);',
    '  }',
    '',
    `  ${form} input:is([type="checkbox"], [type="radio"]):checked::before {`,
    '    scale: 1;',
    '  }',
    '',
    '  /* Неопределённое состояние флажка: ни отмечен, ни снят.',
    '     Его задаёт сценарий, но оформить его – задача стилей. */',
    `  ${form} input[type="checkbox"]:indeterminate {`,
    '    border-color: var(--color-accent);',
    '  }',
    '',
    '  /* Кольцо фокуса ушло вместе с рисунком браузера',
    '     и задано заново – иначе элемент управления',
    '     перестаёт быть видимым для клавиатуры */',
    `  ${form} input:is([type="checkbox"], [type="radio"]):focus-visible {`,
    '    outline: var(--ring-width) solid var(--color-accent);',
    '    outline-offset: var(--ring-offset);',
    '  }',
    '',
    `  ${form} input:is([type="checkbox"], [type="radio"]):disabled {`,
    '    border-color: color-mix(in oklab, var(--field-border) 45%, transparent);',
    '    cursor: not-allowed;',
    '  }',
    '',
    '  /* Переключатель – тот же флажок, но дорожка шире, чем',
    '     выше, а отметка работает ползунком. Он виден и в снятом',
    '     состоянии, поэтому scale возвращает единицу, а',
    '     выравнивание сетки ставит его к началу дорожки. */',
    `  ${form} input[type="checkbox"][role="switch"] {`,
    '    inline-size: calc(var(--control-size) * 2);',
    '    border-radius: var(--control-size);',
    '    place-content: center start;',
    '  }',
    '',
    `  ${form} input[type="checkbox"][role="switch"]::before {`,
    '    inline-size: calc(var(--control-size) - 8px);',
    '    block-size: calc(var(--control-size) - 8px);',
    '    border-radius: 50%;',
    '    clip-path: none;',
    '    background-color: var(--field-border);',
    '    scale: 1;',
    '  }',
    '',
    '  /* Включённое состояние переставляет ползунок к концу',
    '     дорожки тем же выравниванием */',
    `  ${form} input[type="checkbox"][role="switch"]:checked {`,
    '    place-content: center end;',
    '  }',
    '',
    `  ${form} input[type="checkbox"][role="switch"]:checked::before {`,
    '    background-color: var(--color-bg);',
    '  }',
    '',
    '  /* Выбранный вариант выделен по строке целиком: :has()',
    '     поднимает состояние элемента управления к подписи,',
    '     и класс для этого не нужен */',
    `  ${form} label:has(input:checked) {`,
    '    font-weight: 700;',
    '  }',
    '',
    '  /* В режиме принудительных цветов систему перебивать нельзя:',
    '     собственная отрисовка отключается, и браузер возвращает',
    '     свою – с цветами, которые выбрал пользователь */',
    '  @media (forced-colors: active) {',
    `    ${form} input:is([type="checkbox"], [type="radio"]) {`,
    '      appearance: auto;',
    '    }',
    '  }',
    '}'
  ].join('\n');
}

export { controlRules };

export default {
  title: 'Собственные флажки и переключатели',
  files: ['html', 'css'],

  theory: `
<h2>Собственные флажки и переключатели</h2>
<p class="lead">Флажок и переключатель – единственные элементы формы, которые браузер рисует целиком сам, и до этого шага мы только красили его рисунок свойством <code>accent-color</code>. Заменить рисунок своим можно, и делают это часто: системная отрисовка не вписывается ни в одну палитру и выглядит по-разному в каждой системе. Но вместе с рисунком уходит всё, что он нёс, – отметка, кольцо фокуса, различимость состояний, – и каждую из этих частей приходится собирать заново. Задача шага в том, чтобы собрать их полностью, а не наполовину.</p>

<h3>Что отдаёт браузер</h3>
<p>Элемент управления браузера держит сразу несколько вещей, и они разного рода.</p>
<ul class="parts">
  <li><code class="parts__tag">поведение</code>Фокус с клавиатуры, переключение пробелом, переход по стрелкам внутри группы переключателей, связь с подписью, отправка значения в форме.</li>
  <li><code class="parts__tag">роль</code>Запись в дереве доступности: элемент управления, его состояние, его подпись. Отсюда программа чтения с экрана узнаёт, что перед ней флажок и что он отмечен.</li>
  <li><code class="parts__tag">рисунок</code>Рамка, отметка, кольцо фокуса, вид в нажатом и выключенном состоянии, поведение в режиме принудительных цветов.</li>
</ul>
<p>Запись <code>appearance: none</code> убирает только третье. Поведение и роль остаются за элементом – он не превращается в декоративный блок, – и именно поэтому собственное оформление строят на самом элементе, а не на подставном <code>div</code>.</p>

<h3>Рамка</h3>
<p>После <code>appearance: none</code> у элемента нет ничего: ни размера, ни рамки, ни фона. Размер задают в <code>em</code>, чтобы он менялся вместе с кеглем подписи, а не расходился с ней при увеличении шрифта.</p>
<pre><code>input[type="checkbox"] {
  appearance: none;
  display: grid;
  place-content: center;
  inline-size: 1.25em;
  block-size: 1.25em;
  border: 2px solid var(--field-border);
  border-radius: var(--radius-s);
}</code></pre>
<p>Рамка толщиной 2 пикселя – не украшение: по ней видно границу элемента управления, и ей нужен контраст 3:1 к фону. Запись <code>display: grid</code> с выравниванием <code>place-content: center</code> ставит отметку в середину рамки без расчёта отступов. Форма рамки сообщает способ выбора: круглая – выбрать можно один вариант, со скруглением из шкалы – несколько.</p>

<h3>Отметка</h3>
<p>Элемент управления после <code>appearance: none</code> перестаёт быть замещаемым, и у него появляется <code>::before</code> – слой, которым и рисуют отметку.</p>
<pre><code>input[type="checkbox"]::before {
  content: "";
  inline-size: 0.6em;
  block-size: 0.6em;
  background-color: var(--color-bg);
  scale: 0;
}

input[type="checkbox"]:checked::before {
  scale: 1;
}</code></pre>
<p>В неотмеченном состоянии отметку не удаляют, а сжимают свойством <code>scale</code>: слой остаётся на месте, и его появление будет ровным, когда в следующем блоке к нему добавится переход. Запись через <code>display: none</code> такой возможности не оставляет.</p>
<p>Галочку рисуют обрезкой: свойство <code>clip-path</code> оставляет от прямоугольника ломаную линию. Это не зависит ни от шрифта, ни от внешнего файла, и работает при любом размере.</p>
<pre><code>clip-path: polygon(14% 44%, 0 60%, 40% 100%,
                   100% 18%, 86% 4%, 38% 70%);</code></pre>
<p>У переключателя отметка круглая – скругление 50%, – а у флажка в неопределённом состоянии её заменяет черта. Неопределённое состояние <code>:indeterminate</code> задаёт сценарий, но оформлять его – задача таблицы стилей.</p>

<h3>Состояния</h3>
<p>Отметка – не единственное, что меняется. Полный набор состояний элемента управления разбирают в следующем блоке, но два из них нельзя отложить: без них собственный флажок хуже системного.</p>
<p><strong>Фокус.</strong> Кольцо ушло вместе с рисунком браузера, и его задают заново – тем же способом, что полю: <code>outline</code> с отступом по селектору <code>:focus-visible</code>. Это обязательная часть работы, а не улучшение: элемент управления без кольца фокуса невидим для клавиатуры.</p>
<p><strong>Различие по форме.</strong> Отмеченное состояние нельзя показывать одним цветом. При дальтонизме и в режиме принудительных цветов разница в оттенке пропадает, и остаётся только форма – отметка внутри рамки. Поэтому меняют и фон, и содержимое, а не фон один.</p>

<h3>Переключатель</h3>
<p>Переключатель – тот же флажок, у которого дорожка шире, чем выше, а отметка работает ползунком. Отдельного типа поля для него нет: берут <code>input type="checkbox"</code> и добавляют <code>role="switch"</code>.</p>
<pre><code>&lt;label&gt;
  &lt;input type="checkbox" name="remind" role="switch" checked&gt;
  Напомнить о занятии письмом
&lt;/label&gt;</code></pre>
<p>Роль меняет то, что скажет программа чтения с экрана: не «отмечен», а «включено». Разница существенная: флажок отвечает на вопрос «входит ли это в список», переключатель – «работает ли это сейчас». Поэтому переключателю не нужна кнопка подтверждения: он действует сразу, а флажок ждёт отправки формы.</p>
<pre><code>input[role="switch"] {
  inline-size: calc(var(--control-size) * 2);
  border-radius: var(--control-size);
  place-content: center start;
}

input[role="switch"]:checked {
  place-content: center end;
}</code></pre>
<p>Ползунок переставляется выравниванием сетки, без расчёта смещений: он прижат к началу дорожки или к её концу. Плавность этого перехода – задача следующего блока: выравнивание не анимируется, и там ползунок сдвигают свойством <code>translate</code>.</p>

<h3>Строка с подписью</h3>
<p>Строка с флажком устроена иначе, чем строка с полем: подпись стоит справа от элемента управления, а не над ним. Отличить такую строку позволяет <code>:has()</code> – по тому, что лежит внутри, и класс для этого не нужен.</p>
<pre><code>form p:has(input[type="checkbox"]) {
  display: flex;
}

form label:has(input[type="checkbox"]) {
  display: flex;
  align-items: center;
  gap: var(--space-2xs);
  min-block-size: var(--field-size);
}</code></pre>
<p>Элемент управления лежит внутри <code>label</code>, поэтому областью нажатия работает вся строка вместе с подписью – при размере рамки около 20 пикселей это единственный способ дать строке требуемые 44. Тот же селектор позволяет выделить строку выбранного варианта: <code>label:has(input:checked)</code> поднимает состояние поля к подписи, и это единственный способ оформить родителя по состоянию потомка.</p>

<h3>Чего не делать</h3>
<p>Распространённый приём – спрятать настоящий элемент управления и нарисовать вместо него другой элемент. Он даёт тот же вид и ломает всё остальное.</p>
<table class="rubric">
  <caption>Приёмы и их последствия</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что ломается</th></tr>
  </thead>
  <tbody>
    <tr><td><code>display: none</code></td><td>элемент теряет фокус и выпадает из обхода</td></tr>
    <tr><td><code>visibility: hidden</code></td><td>то же: элемента нет ни для мыши, ни для клавиатуры</td></tr>
    <tr><td><code>opacity: 0</code> без размера</td><td>фокус остаётся, но его не видно</td></tr>
    <tr><td><code>div</code> с <code>role</code></td><td>поведение и отправку значения приходится писать самому</td></tr>
  </tbody>
</table>
<p>Если настоящий элемент всё же нужно убрать с глаз – например, отметка рисуется соседним элементом, – его прячут доступным скрытием, тем же <code>.visually-hidden</code>, что и в модуле HTML: элемент остаётся в потоке и в дереве доступности. Но запись <code>appearance: none</code> решает задачу проще и ничего не прячет.</p>

<h3>Доступность</h3>
<p>К собственному элементу управления применимы три требования. Контраст рамки и отметки – не ниже 3:1 к соседнему цвету: это границы элемента управления, а не текст. Кольцо фокуса – заметное и с отступом, иначе оно сливается с рамкой. Область нажатия – от 44 пикселей, и даёт её строка с подписью, а не сама рамка.</p>
<p>Отдельный случай – режим принудительных цветов: пользователь заменяет палитру страницы своей, обычно по причинам зрения. Собственная отрисовка в этом режиме мешает, поэтому её отключают, возвращая рисунок браузера с системными цветами.</p>
<pre><code>@media (forced-colors: active) {
  input[type="checkbox"] {
    appearance: auto;
  }
}</code></pre>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>appearance: none</code></td><td>отказ от рисунка браузера</td></tr>
    <tr><td><code>::before</code> с <code>content: ""</code></td><td>слой, которым нарисована отметка</td></tr>
    <tr><td><code>clip-path</code></td><td>форму галочки обрезкой прямоугольника</td></tr>
    <tr><td><code>scale</code></td><td>спрятанную и развёрнутую отметку</td></tr>
    <tr><td><code>:checked</code>, <code>:indeterminate</code></td><td>состояние элемента управления</td></tr>
    <tr><td><code>role="switch"</code></td><td>роль переключателя в дереве доступности</td></tr>
    <tr><td><code>place-content</code></td><td>положение отметки и ползунка в рамке</td></tr>
    <tr><td><code>:has(input:checked)</code></td><td>оформление строки выбранного варианта</td></tr>
    <tr><td><code>forced-colors</code></td><td>возврат отрисовки браузеру в режиме системных цветов</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Отказ от рисунка – записью <code>appearance: none</code> на самом элементе управления, а не скрытием его и подменой другим элементом. Размер – в <code>em</code> от кегля подписи. Отметку – слоем <code>::before</code> внутри рамки, появление – свойством <code>scale</code>, а не удалением слоя. Отмеченное состояние – и фоном, и формой отметки, не одним цветом. Кольцо фокуса – обязательно и заново. Область нажатия – строкой с подписью через <code>min-block-size</code>. Переключатель – дорожкой шире, чем выше, с ролью <code>switch</code>, ползунок переставляется выравниванием. Строку выбранного варианта – селектором <code>:has()</code>, без класса в разметке.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>настоящий элемент управления спрятан записью <code>display: none</code> и потерял фокус;</li>
    <li>задано <code>appearance: none</code>, а кольцо фокуса заново не задано;</li>
    <li>отмеченное состояние отличается только цветом фона, без отметки;</li>
    <li>размер рамки задан в пикселях и расходится с подписью при увеличении шрифта;</li>
    <li>отметка удалена записью <code>display: none</code>, и её появлению нечего сгладить;</li>
    <li>рамка тоньше или бледнее предела контраста 3:1 и не читается на фоне;</li>
    <li>область нажатия равна размеру рамки, около 20 пикселей вместо 44;</li>
    <li>вместо элемента управления стоит <code>div</code> с <code>role</code>, и поведение написано вручную;</li>
    <li>у переключателя нет <code>role="switch"</code>, и он объявлен отмеченным, а не включённым;</li>
    <li>собственная отрисовка оставлена в режиме принудительных цветов.</li>
  </ul>
</div>
`,

  task: [
    'Добавьте в форму строку согласия с флажком и строку с переключателем, уберите рисунок браузера и соберите элементы управления заново: рамка, отметка, кольцо фокуса, дорожка переключателя и выделение выбранной строки.',
    'Во вкладке `index.html` перед кнопкой отправки добавьте две строки. Первая – обязательный флажок согласия на обработку персональных данных, вторая – переключатель: флажок с атрибутом `role="switch"` и `checked`. В обеих строках поле стоит внутри `label`, подпись – рядом с ним. Во вкладке `style.css` в слое `base` объявите токены размера элемента управления и отметки в `em`. В слое `components` отличите строку с флажком от строки с полем селектором `:has()`, задайте `label` с флажком строчную раскладку, интервал и высоту от токена области нажатия. Флажкам и переключателям задайте `appearance: none`, размер от токена, рамку толщиной `2px`, скругление – круглое у переключателя выбора. Отметку нарисуйте слоем `::before` с пустым содержимым: галочку – обрезкой `clip-path`, точку – скруглением, появление – свойством `scale` в состоянии `:checked`. Задайте заново кольцо фокуса по `:focus-visible`. Переключателю задайте дорожку шириной в два размера рамки, скругление в половину высоты и положение ползунка выравниванием `place-content` – к началу в снятом состоянии, к концу во включённом. Строку выбранного варианта выделите селектором `label:has(input:checked)`. Проверки измеряют форму при 1280 пикселях.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'nativeOff',
      label: 'В форме есть флажок согласия и переключатель, рисунок браузера убран, рамка задана заново, кольцо фокуса восстановлено, а строка с подписью не меньше области нажатия',
      test: async c => {
        const m = await c.measure(1280);
        const boxes = inForm(m, BOXES);
        if (boxes.length < 4) return false;

        /* Обе дописанные строки на месте */
        if (!inForm(m, 'input[type="checkbox"]:not([role="switch"])').length) return false;
        if (!inForm(m, 'input[type="checkbox"][role="switch"]').length) return false;

        for (const el of boxes) {
          const cs = m.cs(el);
          const r = el.getBoundingClientRect();
          if (!cs) return false;

          /* Рисунок браузера убран, но элемент управления на месте */
          if ((cs.appearance || '').trim() !== 'none') return false;
          if (cs.display === 'none' || cs.visibility === 'hidden') return false;
          if (num(cs, 'opacity') < 0.5) return false;
          if (r.width < 13 || r.height < 13) return false;

          /* Своя рамка: границу элемента управления видно */
          if (num(cs, 'borderTopWidth') < 1) return false;
          if (/^(none|hidden)$/i.test(cs.borderTopStyle || '')) return false;

          /* Область нажатия даёт строка с подписью, а не рамка */
          const label = el.closest('label');
          if (!label || label.getBoundingClientRect().height < 43.5) return false;
        }

        /* Кольцо фокуса ушло вместе с рисунком и задано заново */
        return rulesWhere(c, s => /:focus-visible/i.test(s)).some(r => {
          const own = r.selectors.filter(s => /:focus-visible/i.test(s));
          const hits = own.some(s => {
            const base = String(s).replace(/:focus-visible/gi, '');
            return boxes.some(el => { try { return el.matches(base); } catch { return false; } });
          });
          return hits && ringOn(declMap(r));
        });
      },
      where: c => cssLine(c, /appearance/) ?? htmlLine(c, /type\s*=\s*["']submit["']/i) ?? lastLine(c),
      hints: [
        'Элемент управления браузера держит три разные вещи: поведение, роль в дереве доступности и рисунок. Запись `appearance: none` убирает только третье – но вместе с рамкой уходят отметка и кольцо фокуса, и элемент остаётся невидимым.',
        'Допишите перед кнопкой отправки две строки: обязательный флажок согласия и переключатель с `role="switch"` и `checked`, каждый внутри `label`. Задайте флажкам и переключателям `appearance: none`, размер в `em` от кегля подписи, рамку `2px` и скругление. Прятать поле записями `display: none` или `opacity: 0` нельзя – оно потеряет фокус. Строке с подписью задайте `display: flex`, интервал и `min-block-size` от токена области нажатия: рамка около 20 пикселей, а нажимать нужно по 44. Кольцо фокуса задайте заново по `:focus-visible`.',
        'Образец: `#signup form input:is([type="checkbox"], [type="radio"]) { appearance: none; inline-size: var(--control-size); block-size: var(--control-size); border: 2px solid var(--field-border); border-radius: var(--radius-s); }` и `#signup form label:has(input:is([type="checkbox"], [type="radio"])) { display: flex; align-items: center; gap: var(--space-2xs); min-block-size: var(--field-size); }`'
      ]
    },
    {
      id: 'checkedMark',
      label: 'Отметка нарисована слоем `::before`: в отмеченном состоянии она видна, в снятом – нет, и состояния отличаются не только цветом',
      test: async c => {
        const m = await c.measure(1280);

        const checked = inForm(m, 'input[type="radio"]:checked')[0] ||
          inForm(m, 'input[type="checkbox"]:checked:not([role="switch"])')[0];
        const clear = inForm(m, 'input[type="radio"]:not(:checked)')[0] ||
          inForm(m, 'input[type="checkbox"]:not(:checked)')[0];
        if (!checked || !clear) return false;

        const on = m.cs(checked);
        const off = m.cs(clear);

        /* Фон или цвет рамки отмеченного элемента управления другой */
        if (!paintedApart(on, off)) return false;

        /* Отметка внутри рамки: различие несёт и форма, не только цвет */
        const painted = (cs, own) => markOn(cs) || (own.backgroundImage || 'none') !== 'none';
        return painted(m.cs(checked, '::before'), on) && !painted(m.cs(clear, '::before'), off);
      },
      where: c => cssLine(c, /:checked/) ?? cssLine(c, /::before/) ?? lastLine(c),
      hints: [
        'Отмеченное состояние, показанное одним цветом фона, пропадает при дальтонизме и в режиме принудительных цветов. Остаётся только форма – отметка внутри рамки, – и её нужно нарисовать.',
        'После `appearance: none` элемент управления перестаёт быть замещаемым, и у него появляется `::before`. Задайте этому слою пустое содержимое `content: ""`, размер в долях размера рамки и краску, а в снятом состоянии сожмите его свойством `scale: 0`: удалять слой не нужно, иначе его появлению нечего будет сгладить в следующем блоке. В состоянии `:checked` верните `scale: 1` и смените фон рамки. Галочку соберите обрезкой `clip-path`, точку переключателя выбора – скруглением `50%`.',
        'Образец: `input[type="checkbox"]::before { content: ""; inline-size: var(--control-mark); block-size: var(--control-mark); background-color: var(--color-bg); scale: 0; }` и `input[type="checkbox"]:checked::before { scale: 1; }`'
      ]
    },
    {
      id: 'switchControl',
      label: 'Переключатель собран дорожкой: она шире, чем выше, скруглена по высоте, ползунок виден в обоих состояниях и переставляется при включении',
      test: async c => {
        const m = await c.measure(1280);
        const sw = inForm(m, 'input[type="checkbox"][role="switch"]')[0];
        if (!sw) return false;

        const cs = m.cs(sw);
        const r = sw.getBoundingClientRect();
        if (!cs || !r.width || !r.height) return false;

        /* Дорожка: шире, чем выше, и скруглена по своей высоте */
        if (r.width < r.height * 1.5) return false;
        if (num(cs, 'borderTopLeftRadius') < r.height * 0.3) return false;

        /* Ползунок виден и во включённом, и в снятом состоянии */
        if (!markOn(m.cs(sw, '::before'))) return false;

        /* Положение ползунка меняется при включении */
        return c.css.rules.some(r2 => r2.selectors.some(s =>
          /\[role\s*=\s*["']?switch["']?\]/i.test(s) && /:checked/i.test(s)));
      },
      where: c => cssLine(c, /role\s*=\s*["']?switch/) ?? htmlLine(c, /role\s*=\s*["']switch["']/i) ?? lastLine(c),
      hints: [
        'Переключатель отвечает на другой вопрос, чем флажок: не «входит ли это в список», а «работает ли это сейчас». Отдельного типа поля для него нет, и отличает его роль в дереве доступности и форма дорожки.',
        'Переключателю задайте ширину в два размера рамки, скругление в половину высоты и положение ползунка выравниванием `place-content: center start`, а во включённом состоянии – `center end`: ползунок прижат к началу дорожки или к её концу, и считать смещения не нужно. Его отметка видна всегда, поэтому `scale` возвращает единицу, а обрезку галочки снимает `clip-path: none`.',
        'Образец: `input[role="switch"] { inline-size: calc(var(--control-size) * 2); border-radius: var(--control-size); place-content: center start; }` и `input[role="switch"]:checked { place-content: center end; }`'
      ]
    },
    {
      id: 'rowState',
      label: 'Строка выбранного варианта выделена селектором `:has()` и отличается от строки невыбранного',
      test: async c => {
        const m = await c.measure(1280);
        const on = inForm(m, 'input[type="radio"]:checked')[0];
        const off = inForm(m, 'input[type="radio"]:not(:checked)')[0];
        if (!on || !off) return false;

        const la = on.closest('label');
        const lb = off.closest('label');
        if (!la || !lb || la === lb) return false;

        const a = m.cs(la);
        const b = m.cs(lb);
        if (!a || !b) return false;

        const apart = a.fontWeight !== b.fontWeight || a.color !== b.color ||
          a.backgroundColor !== b.backgroundColor ||
          (a.textDecorationLine || '') !== (b.textDecorationLine || '');
        if (!apart) return false;

        return rulesWhere(c, s => /:has\(/i.test(s) && /:checked/i.test(s)).length > 0;
      },
      where: c => cssLine(c, /:has\(/) ?? lastLine(c),
      hints: [
        'Состояние поля известно только самому полю, а выделить нужно строку – родителя. Обычный селектор вверх не смотрит, и класс в разметке тут не поможет: разметка не знает, что выбрал посетитель.',
        'Выделите строку селектором `label:has(input:checked)`: он выбирает подпись по состоянию вложенного поля. Достаточно одного заметного отличия – насыщенности начертания, цвета или фона строки.',
        'Образец: `#signup form label:has(input:checked) { font-weight: 700; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    html = addControls(html);

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules(),
        containerRules(faqSel(c), formSel(c)), fluidRules(), imageRules(),
        fieldRules(formSel(c)));
    }
    return { html, css: stackCss(css, controlRules(formSel(c))) };
  },

  quiz: [
    {
      q: 'Что убирает запись `appearance: none` у флажка?',
      options: [
        'Рисунок браузера целиком',
        'Только рамку вокруг отметки',
        'Роль элемента в дереве доступности',
        'Возможность переключить его с клавиатуры'
      ],
      correct: 0,
      explain: 'Вместе с рамкой уходят отметка, кольцо фокуса и действие `accent-color`. Поведение и роль остаются за элементом, поэтому подменять его другим элементом не нужно.'
    },
    {
      q: 'Почему у поля после `appearance: none` появляется `::before`?',
      options: [
        'Оно перестаёт быть замещаемым элементом',
        'Пустое содержимое `content` создаёт новый слой',
        'Запись `display: grid` добавляет полю потомка',
        'Браузер заменяет рисунок псевдоэлементом сам'
      ],
      correct: 0,
      explain: 'У замещаемых элементов содержимое рисует браузер, и псевдоэлементы к ним не добавляются. Без рисунка поле становится обычным блоком.'
    },
    {
      q: 'Почему настоящий флажок не прячут записью `display: none`?',
      options: [
        'Он перестаёт получать фокус',
        'Его значение не отправляется с формой',
        'Подпись в `label` теряет с ним связь',
        'Браузер перестаёт учитывать атрибут `checked`'
      ],
      correct: 0,
      explain: 'Элемент выпадает из обхода с клавиатуры целиком. Если его всё же нужно убрать с глаз, применяют доступное скрытие, а не удаление из потока.'
    },
    {
      q: 'Что сообщает атрибут `role="switch"`?',
      options: [
        'Что состояние включено или выключено',
        'Что поле принимает только одно значение',
        'Что форму можно отправить без подтверждения',
        'Что элемент управления нарисован собственными стилями'
      ],
      correct: 0,
      explain: 'Программа чтения с экрана читает «включено», а не «отмечено». Флажок отвечает на вопрос «входит ли это в список», переключатель – «работает ли это сейчас».'
    },
    {
      q: 'Что делает селектор `label:has(input:checked)`?',
      options: [
        'Выбирает подпись выбранного варианта',
        'Выбирает отмеченное поле внутри подписи',
        'Отмечает поле при нажатии по подписи',
        'Связывает подпись с полем вместо атрибута `for`'
      ],
      correct: 0,
      explain: 'Это единственный способ оформить родителя по состоянию потомка: обычный селектор вверх по дереву не смотрит.'
    }
  ],

  passScore: 0.8
};
