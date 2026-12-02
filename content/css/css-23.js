/* ==================================================================
   Шаг css-23 · Оформление полей
   Модуль «CSS: раскладка и интерфейс», первый шаг блока
   «Формы и интерфейс». Продолжает оба файла шага css-22
   (starter: previous для HTML и CSS).

   Что делает студент:
   – заводит токены поля (фон, рамка, подсказка, ошибка,
     наименьшая область нажатия) и тёмный вариант к ним;
   – оформляет текстовые поля, список и текстовую область:
     собственная рамка, фон, поля, скругление, ширина от
     колонки формы, высота не меньше области нажатия;
   – задаёт цвет собственных элементов управления браузера
     свойством accent-color и цвет указателя ввода caret-color;
   – описывает состояния: наведение, фокус с клавиатуры
     кольцом outline, выключенное поле, ошибка после ввода
     селектором :user-invalid;
   – добавляет в разметку подсказку placeholder и оформляет её.

   Проверки измеряют отрисованную форму при 1280 пикселях
   (рамка, фон, поля, скругление, высота, общая ширина полей,
   вычисленный accent-color) и читают таблицу стилей там, где
   состояние на странице не воспроизвести: кольцо фокуса
   и правило ошибки.

   Разметка формы приходит из модуля HTML: раздел #signup,
   в нём form, строки-абзацы «подпись + поле», fieldset
   с переключателями, textarea и кнопка отправки.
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

/* ---------- Поля формы на отрисованной странице ---------- */

/* Поля, у которых есть рамка и фон: флажки и переключатели
   браузер рисует сам, и к ним это правило не относится */
const FIELDS = 'input:not([type="radio"]):not([type="checkbox"]), select, textarea';

const formIn = m => m.q('#signup form') || m.q('main form') || m.q('form');

const fieldsIn = m => {
  const f = formIn(m);
  return f ? [...f.querySelectorAll(FIELDS)] : [];
};

const num = (cs, prop) => parseFloat(cs?.[prop]) || 0;

const borders = cs => ['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']
  .map(p => num(cs, p));

/* ---------- Чтение таблицы стилей ---------- */

/* Правила, у которых хотя бы один селектор проходит проверку */
const rulesWhere = (c, test) => c.css.rules.filter(r => r.selectors.some(test));

/* Объявления правила в виде { свойство: значение } */
const declMap = r => Object.fromEntries(r.decls.map(d => [d.prop.toLowerCase(), d.value.trim()]));

const zeroed = v => /^(none|hidden|0|0px|0rem|0em)$/i.test(String(v ?? '').trim());

/* Кольцо фокуса задано и не отменено */
function ringOn(d) {
  if ('outline' in d) return !zeroed(d.outline) && !/\b(none|hidden)\b/i.test(d.outline);
  return ['outline-style', 'outline-width', 'outline-color'].some(p => p in d && !zeroed(d[p]));
}

/* Селектор без части про фокус – чтобы сверить его с полем */
const withoutFocus = sel => String(sel).replace(/:focus-visible/gi, '').replace(/:focus\b/gi, '');

const matchesAny = (list, sel) => list.some(el => {
  try { return el.matches(sel); } catch { return false; }
});

/* ---------- Подсказка в разметке ---------- */

const PLACEHOLDER = '+7 900 123-45-67';

/* Подсказка о формате записи – полю телефона, запасной вариант –
   первому текстовому полю формы */
function addPlaceholder(html) {
  if (/\bplaceholder\s*=/i.test(html)) return html;
  const put = tag => tag.replace(/\s*\/?>$/, ` placeholder="${PLACEHOLDER}">`);
  const tel = /<input\b[^>]*type\s*=\s*["']tel["'][^>]*>/i;
  if (tel.test(html)) return html.replace(tel, put);
  const text = /<input\b[^>]*type\s*=\s*["']text["'][^>]*>/i;
  if (text.test(html)) return html.replace(text, put);
  return html;
}

/* ---------- Правильный вариант ---------- */

function fieldRules(form) {
  return [
    '@layer base {',
    '  :root {',
    '    /* Токены поля: фон, рамка и цвет подсказки живут отдельно',
    '       от цветов текста страницы, потому что меняются своей',
    '       парой значений и в светлой, и в тёмной теме */',
    '    --field-bg: #FFFFFF;',
    '    --field-border: #6B7080;',
    '    --field-invalid: #8A1C1C;',
    '    --field-placeholder: #5B6072;',
    '',
    '    /* Наименьшая область нажатия: 2,75rem – это 44 пикселя',
    '       при базовом кегле, предел для пальца на экране */',
    '    --field-size: 2.75rem;',
    '',
    '    /* Кольцо фокуса одной записью на весь проект */',
    '    --ring-width: 2px;',
    '    --ring-offset: 2px;',
    '  }',
    '',
    '  @media (prefers-color-scheme: dark) {',
    '    :root {',
    '      --field-bg: #0E1018;',
    '      --field-border: #8A90A6;',
    '      --field-invalid: #FFB4A9;',
    '      --field-placeholder: #A2A8BF;',
    '    }',
    '  }',
    '',
    '  /* Флажки, переключатели, ползунки и индикаторы браузер',
    '     рисует сам. Свойство accent-color задаёт им цвет проекта,',
    '     оставляя браузеру отрисовку и все её состояния, а',
    '     caret-color – цвет указателя ввода в поле. Оба',
    '     наследуются, поэтому объявлены один раз на корне. */',
    '  :root {',
    '    accent-color: var(--color-accent);',
    '    caret-color: var(--color-accent);',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Текстовое поле, список и текстовая область: своя рамка,',
    '     фон, поля и скругление. Начертание и кегль поле уже',
    '     наследует от страницы – это делает правило сброса',
    '     `:where(input, button, textarea, select) { font: inherit }`.',
    '     Ширину задаёт колонка формы, а не атрибут size. */',
    `  ${form} :is(input:not([type="radio"], [type="checkbox"]), select, textarea) {`,
    '    inline-size: 100%;',
    '    min-block-size: var(--field-size);',
    '    padding-block: var(--space-2xs);',
    '    padding-inline: var(--space-xs);',
    '    border: 1px solid var(--field-border);',
    '    border-radius: var(--radius-s);',
    '    color: var(--color-text);',
    '    background-color: var(--field-bg);',
    '  }',
    '',
    '  /* Текстовая область тянется только по блочной оси:',
    '     растягивание по строке ломает колонку формы */',
    `  ${form} textarea {`,
    '    resize: vertical;',
    '    min-block-size: 6rem;',
    '  }',
    '',
    '  /* Подсказка внутри поля – это текст, а не украшение:',
    '     цвет задан с запасом по контрасту. Значение opacity',
    '     возвращает единицу: часть браузеров приглушает',
    '     подсказку сверх заданного цвета. */',
    `  ${form} ::placeholder {`,
    '    color: var(--field-placeholder);',
    '    opacity: 1;',
    '  }',
    '',
    '  /* Наведение подтверждает, что элемент отвечает на действие */',
    `  ${form} :is(input, select, textarea):hover:not(:disabled) {`,
    '    border-color: var(--color-text);',
    '  }',
    '',
    '  /* Фокус с клавиатуры: кольцо снаружи рамки. Свойство',
    '     outline не входит в поток и соседей не сдвигает,',
    '     а outline-offset отодвигает кольцо от края поля.',
    '     Селектор :focus-visible срабатывает там, где браузер',
    '     считает подсветку нужной, – при работе с клавиатуры. */',
    `  ${form} :is(input, select, textarea, button):focus-visible {`,
    '    outline: var(--ring-width) solid var(--color-accent);',
    '    outline-offset: var(--ring-offset);',
    '  }',
    '',
    '  /* Ошибка показана после работы с полем: :user-invalid',
    '     срабатывает, когда пользователь ввёл значение или ушёл',
    '     из поля, а :invalid – сразу, и пустое обязательное поле',
    '     краснеет до первого знака. Различие несёт не только',
    '     цвет: рамка становится толще. */',
    `  ${form} :user-invalid {`,
    '    border-color: var(--field-invalid);',
    '    border-width: 2px;',
    '  }',
    '',
    '  /* Выключенное поле: приглушены и текст, и фон, и указатель */',
    `  ${form} :disabled {`,
    '    color: color-mix(in oklab, var(--color-text) 55%, transparent);',
    '    background-color: color-mix(in oklab, var(--color-text) 8%, transparent);',
    '    cursor: not-allowed;',
    '  }',
    '',
    '  /* Поле только для чтения ввод принимает выделением,',
    '     но не правкой: фон отличается слабее, чем у выключенного */',
    `  ${form} :is(input, textarea):read-only:not(:disabled) {`,
    '    background-color: color-mix(in oklab, var(--color-text) 4%, transparent);',
    '  }',
    '',
    '  /* Кнопка отправки работает по той же шкале, что поля:',
    '     высота области нажатия, скругление и интервалы общие */',
    `  ${form} button {`,
    '    min-block-size: var(--field-size);',
    '    padding-inline: var(--space-m);',
    '    border: 1px solid transparent;',
    '    border-radius: var(--radius-s);',
    '    color: var(--color-bg);',
    '    background-color: var(--color-accent);',
    '    cursor: pointer;',
    '  }',
    '',
    `  ${form} button:hover {`,
    '    background-color: color-mix(in oklab, var(--color-accent) 85%, var(--color-text));',
    '  }',
    '}'
  ].join('\n');
}

export { fieldRules };

export default {
  title: 'Оформление полей',
  files: ['html', 'css'],

  theory: `
<h2>Оформление полей</h2>
<p class="lead">Поле ввода – единственное место на странице, где посетитель не читает, а действует, и единственное, где браузер рисует элемент за автора. Этот рисунок разный в каждой системе, но он несёт смысл: по нему видно, что элемент принимает ввод, что он в фокусе, что значение не подходит. Оформить поле – значит решить, что из этого заменить своим, а что оставить браузеру, потому что заменить легко, а восполнить потерянное приходится вручную.</p>

<h3>Поле – не обычный блок</h3>
<p>Элементы управления отличаются от остальных сразу в нескольких отношениях. Начертание и кегль они по умолчанию не наследуют – берут системный шрифт, поэтому в сбросе стоит правило <code>font: inherit</code>. Ширину они получают не от родителя, а от собственного содержимого: у текстового поля её задаёт атрибут <code>size</code>, у текстовой области – <code>cols</code> и <code>rows</code>. Чтобы поле подчинялось раскладке, ширину задают таблицей стилей: <code>inline-size: 100%</code> в колонке формы.</p>
<p>Часть элементов управления браузер рисует сам и в разметке страницы не раскрывает: флажок, переключатель, ползунок, индикатор, кнопка выбора файла. У них нет ни рамки, ни фона в обычном смысле – есть рисунок, и задать ему рамку или цвет фона нельзя.</p>

<h3>Что задаёт оформление поля</h3>
<p>Текстовое поле, список <code>select</code> и текстовая область ведут себя как блоки и принимают обычный набор свойств: рамку, фон, поля, скругление, цвет текста. Значения берутся из тех же шкал, что и на остальной странице – радиус из шкалы скруглений, расстояния из шкалы интервалов, – и собираются в отдельные токены поля.</p>
<pre><code>:root {
  --field-bg: #FFFFFF;
  --field-border: #6B7080;
  --field-size: 2.75rem;
}</code></pre>
<p>Токен <code>--field-size</code> – наименьшая область нажатия. При базовом кегле 2,75rem дают 44 пикселя: это общепринятый предел, ниже которого палец попадает в цель не с первого раза. Задают его свойством <code>min-block-size</code>, а не <code>block-size</code>, – содержимое поля может оказаться выше.</p>

<h3>Цвет собственных элементов управления</h3>
<p>Там, где рисует браузер, оформление задаёт одно свойство – <code>accent-color</code>. Оно красит флажки, переключатели, ползунки и индикаторы в цвет проекта, оставляя браузеру и саму отрисовку, и все её состояния: нажатие, отключение, режим принудительных цветов. Это самый дешёвый способ связать форму с палитрой: одно объявление на корне вместо десятка правил.</p>
<pre><code>:root {
  accent-color: var(--color-accent);
  caret-color: var(--color-accent);
}</code></pre>
<p>Свойство <code>caret-color</code> задаёт цвет указателя ввода – мигающей черты в поле. Оба свойства наследуются, поэтому объявляются один раз.</p>
<p>Полностью заменить рисунок браузера позволяет <code>appearance: none</code>. Оно убирает не только рамку и отметку, но и кольцо фокуса, и действие <code>accent-color</code>: после него элемент управления нужно собрать заново. Этим занят следующий шаг, а пока отрисовка остаётся за браузером.</p>

<h3>Фокус</h3>
<p>Фокус – единственное состояние, без которого страницей нельзя пользоваться с клавиатуры: оно отвечает на вопрос «где я сейчас». Показывают его кольцом – свойством <code>outline</code>, которое не входит в поток и соседние блоки не сдвигает.</p>
<pre><code>input:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}</code></pre>
<p>Свойство <code>outline-offset</code> отодвигает кольцо от края поля, и оно читается даже поверх собственной рамки. Селектор <code>:focus-visible</code> отличается от <code>:focus</code> тем, что срабатывает не при любом получении фокуса, а когда браузер считает подсветку нужной, – при работе с клавиатуры. Нажатие указателем по полю фокус тоже даёт, но кольца не показывает.</p>
<p>Запись <code>outline: none</code> недопустима ни в каком виде, если взамен не задано другое заметное состояние. Это самая частая и самая дорогая ошибка оформления форм: страница выглядит аккуратнее, а пользоваться ею с клавиатуры становится нельзя.</p>

<h3>Ошибка после ввода</h3>
<p>Селекторы <code>:valid</code> и <code>:invalid</code> проверяют значение поля в любой момент, в том числе до того, как посетитель его коснулся. Обязательное поле пусто – значит, не проходит проверку, и форма краснеет целиком при открытии страницы.</p>
<table class="rubric">
  <caption>Селекторы состояния значения</caption>
  <thead>
    <tr><th scope="col">Селектор</th><th scope="col">Когда срабатывает</th></tr>
  </thead>
  <tbody>
    <tr><td><code>:invalid</code></td><td>сразу, даже у незаполненного поля</td></tr>
    <tr><td><code>:user-invalid</code></td><td>после ввода или уходе из поля</td></tr>
    <tr><td><code>:user-valid</code></td><td>после ввода подходящего значения</td></tr>
    <tr><td><code>:placeholder-shown</code></td><td>пока поле пусто и видна подсказка</td></tr>
  </tbody>
</table>
<p>Для оформления годятся записи с приставкой <code>user-</code>: они ждут действия посетителя. Различие при этом задают не одним цветом – цвет не видят при дальтонизме и в режиме принудительных цветов: вместе с цветом меняют толщину рамки, а текст ошибки браузер показывает сам по атрибутам <code>required</code>, <code>pattern</code> и <code>title</code> из разметки.</p>

<h3>Подсказка в поле</h3>
<p>Атрибут <code>placeholder</code> показывает пример записи, пока поле пусто, и оформляется псевдоэлементом <code>::placeholder</code>.</p>
<pre><code>::placeholder {
  color: var(--field-placeholder);
  opacity: 1;
}</code></pre>
<p>Подсказка – это текст, и к ней применимо требование контраста: бледно-серая подсказка на белом фоне не читается. Значение <code>opacity: 1</code> возвращает единицу там, где браузер приглушает подсказку сверх заданного цвета.</p>
<p>Подсказка не заменяет подпись. Она исчезает при первом знаке, и посетитель уже не видит, что именно он заполняет; программы чтения с экрана читают её не всегда. Подпись остаётся в <code>label</code>, а подсказка показывает формат – номер телефона, вид даты.</p>

<h3>Состояния и размер</h3>
<ul class="parts">
  <li><code class="parts__tag">:hover</code>Наведение подтверждает, что элемент отвечает на действие. Для поля достаточно смены цвета рамки.</li>
  <li><code class="parts__tag">:disabled</code>Выключенное поле не принимает ни ввод, ни фокус. Приглушают и текст, и фон – различие по одному цвету текста слабое.</li>
  <li><code class="parts__tag">:read-only</code>Поле только для чтения отличается слабее: значение из него можно выделить и скопировать.</li>
  <li><code class="parts__tag">resize</code>Значение <code>vertical</code> оставляет текстовой области рост только по блочной оси: растягивание по строке ломает колонку формы.</li>
  <li><code class="parts__tag">field-sizing</code>Значение <code>content</code> даёт полю расти по содержимому. Свойство новое, поддержка неполная, и постоянный размер остаётся запасным вариантом.</li>
</ul>

<h3>Доступность</h3>
<p>К полям применимы два требования контраста, и они разные. Текст в поле и подсказка подчиняются обычному порогу 4,5:1. Рамка поля, кольцо фокуса и отметка флажка – это не текст, а границы элемента управления, и для них порог ниже, 3:1, но считается он от соседнего цвета: рамка – от фона поля и от фона страницы, кольцо – от того, что лежит под ним. Поле без рамки, различимое только по оттенку фона, этого порога обычно не проходит.</p>
<p>Остальное идёт из разметки и уже сделано в модуле HTML: подпись связана с полем, обязательность отмечена атрибутом <code>required</code>, а не звёздочкой в тексте, у переключателей есть <code>fieldset</code> с <code>legend</code>. Оформление эту работу не отменяет и не заменяет.</p>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>accent-color</code></td><td>цвет элементов управления, которые рисует браузер</td></tr>
    <tr><td><code>caret-color</code></td><td>цвет указателя ввода в поле</td></tr>
    <tr><td><code>appearance</code></td><td>оставить рисунок браузера или убрать его</td></tr>
    <tr><td><code>:focus-visible</code></td><td>фокус, который нужно показать кольцом</td></tr>
    <tr><td><code>outline-offset</code></td><td>расстояние от кольца фокуса до края поля</td></tr>
    <tr><td><code>:user-invalid</code></td><td>ошибку после работы посетителя с полем</td></tr>
    <tr><td><code>::placeholder</code></td><td>оформление подсказки внутри поля</td></tr>
    <tr><td><code>min-block-size</code></td><td>наименьшую область нажатия поля</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Фон, рамку и цвет подсказки – токенами с парой значений на светлую и тёмную тему, а не литеральными цветами в правилах. Ширину поля – таблицей стилей от колонки формы, а не атрибутом <code>size</code>. Высоту – свойством <code>min-block-size</code> от токена области нажатия. Цвет флажков и ползунков – свойством <code>accent-color</code> на корне, пока рисует браузер. Фокус – кольцом по <code>:focus-visible</code> с отступом, и ни в одном правиле нет <code>outline: none</code>. Ошибку – селектором <code>:user-invalid</code>, различие в толщине рамки, а не только в цвете.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>кольцо фокуса убрано записью <code>outline: none</code>, и взамен ничего не задано;</li>
    <li>ошибка показана селектором <code>:invalid</code>, и пустая форма краснеет при открытии;</li>
    <li>подпись заменена подсказкой <code>placeholder</code>, и она исчезает при первом знаке;</li>
    <li>подсказка набрана бледно-серым и не проходит порог контраста;</li>
    <li>поле оставлено без рамки, и границы элемента управления не различимы;</li>
    <li>высота поля меньше области нажатия, и по нему трудно попасть пальцем;</li>
    <li>ширина задана атрибутом <code>size</code>, и поле не подчиняется колонке формы;</li>
    <li><code>appearance: none</code> задано флажку, а отметка и кольцо фокуса не восстановлены;</li>
    <li>рамка и фон заданы флажку или ползунку, которые рисует браузер, и правила не действуют;</li>
    <li>текстовая область растягивается по строке и ломает раскладку формы.</li>
  </ul>
</div>
`,

  task: [
    'Оформите поля формы записи: свои токены фона, рамки и подсказки, высота по области нажатия, цвет элементов управления браузера и состояния – наведение, фокус, ошибка после ввода.',
    'Во вкладке `index.html` добавьте полю телефона атрибут `placeholder` с примером записи номера. Во вкладке `style.css` в слое `base` объявите на `:root` токены поля – фон, цвет рамки, цвет подсказки, цвет ошибки и наименьшую область нажатия `2.75rem` – и пару значений к ним в тёмной теме. Там же задайте `accent-color` и `caret-color` цветом проекта: флажки и переключатели рисует браузер, и оформление им задаёт одно свойство. В слое `components` задайте текстовым полям, списку и текстовой области ширину от колонки формы, высоту от токена области нажатия, поля из шкалы интервалов, рамку и фон из токенов и скругление из шкалы. Оформите подсказку псевдоэлементом `::placeholder`, фокус с клавиатуры – кольцом `outline` с отступом `outline-offset` по селектору `:focus-visible`, ошибку – селектором `:user-invalid` со сменой цвета и толщины рамки. Записи `outline: none` и селектор `:invalid` не используйте. Проверки измеряют форму при 1280 пикселях и читают таблицу стилей.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'fieldBox',
      label: 'У полей своя рамка, фон, поля и скругление, высота не меньше области нажатия, и ширину задаёт колонка формы',
      test: async c => {
        const m = await c.measure(1280);
        const list = fieldsIn(m);
        if (list.length < 5) return false;

        const widths = [];
        for (const el of list) {
          const cs = m.cs(el);
          const r = el.getBoundingClientRect();
          if (!cs || !r.width || !r.height) return false;

          /* Область нажатия: 44 пикселя при базовом кегле */
          if (r.height < 43.5) return false;

          /* Собственная рамка со всех сторон */
          if (borders(cs).some(v => v < 1)) return false;
          if (/^(none|hidden)$/i.test(cs.borderTopStyle || '')) return false;

          /* Скругление из шкалы и поля из шкалы интервалов */
          if (num(cs, 'borderTopLeftRadius') < 1) return false;
          if (num(cs, 'paddingLeft') < 6 || num(cs, 'paddingTop') < 4) return false;

          /* Собственный фон, а не прозрачный */
          const bg = rgbOf(cs.backgroundColor);
          if (!bg || bg.a < 0.1) return false;

          widths.push(r.width);
        }

        /* Ширину задаёт колонка формы: у всех полей она одна */
        const min = Math.min(...widths);
        const max = Math.max(...widths);
        return min > 150 && max - min < 3;
      },
      where: c => cssLine(c, /min-block-size/) ?? cssLine(c, /\btextarea\b/) ?? lastLine(c),
      hints: [
        'Поле получает ширину не от родителя, а от собственного содержимого: у текстового поля её задаёт атрибут `size`, у текстовой области – `cols`. Пока ширина не задана таблицей стилей, колонка формы на поле не действует, и строки формы не выравниваются.',
        'Задайте полям, списку и текстовой области ширину `100%`, высоту свойством `min-block-size` от токена области нажатия `2.75rem`, поля по обеим осям из шкалы интервалов, рамку толщиной не меньше `1px` из токена, скругление из шкалы и собственный фон. Одним правилом со списком селекторов: флажки и переключатели в него не входят – их рисует браузер.',
        'Образец: `#signup form :is(input:not([type="radio"], [type="checkbox"]), select, textarea) { inline-size: 100%; min-block-size: var(--field-size); padding-block: var(--space-2xs); padding-inline: var(--space-xs); border: 1px solid var(--field-border); border-radius: var(--radius-s); background-color: var(--field-bg); }`'
      ]
    },
    {
      id: 'focusRing',
      label: 'Фокус с клавиатуры показан кольцом `outline` с отступом `outline-offset`, и нигде нет записи `outline: none`',
      test: async c => {
        const m = await c.measure(1280);
        const list = fieldsIn(m);
        if (!list.length) return false;

        /* Кольцо не отменено за пределами правил о фокусе */
        const killed = c.css.rules.some(r =>
          !r.selectors.some(s => /focus-visible/i.test(s)) &&
          r.decls.some(d => /^outline(-width|-style)?$/i.test(d.prop) && zeroed(d.value)));
        if (killed) return false;

        return rulesWhere(c, s => /:focus-visible/i.test(s)).some(r => {
          const own = r.selectors.filter(s => /:focus-visible/i.test(s));
          if (!own.some(s => matchesAny(list, withoutFocus(s)))) return false;
          const d = declMap(r);
          return ringOn(d) && 'outline-offset' in d;
        });
      },
      where: c => cssLine(c, /outline/) ?? lastLine(c),
      hints: [
        'Фокус отвечает на вопрос «где я сейчас» и остаётся единственным ориентиром для того, кто работает с клавиатуры. Запись `outline: none` убирает этот ориентир целиком, и форма становится непроходимой, хотя выглядит аккуратнее.',
        'Задайте кольцо по селектору `:focus-visible`: он срабатывает при работе с клавиатуры, а при нажатии указателем кольца не показывает. Толщину возьмите не меньше `2px`, цвет – акцентный, и добавьте `outline-offset`, чтобы кольцо отошло от рамки поля и читалось поверх неё. Проверьте, что ни в одном правиле не осталось `outline: none` или `outline: 0`.',
        'Образец: `#signup form :is(input, select, textarea, button):focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }`'
      ]
    },
    {
      id: 'accentNative',
      label: 'Цвет элементов управления браузера задан свойством `accent-color`, указатель ввода – свойством `caret-color`, и отрисовка оставлена браузеру',
      test: async c => {
        const m = await c.measure(1280);
        const form = formIn(m);
        if (!form) return false;

        const radio = form.querySelector('input[type="radio"], input[type="checkbox"]');
        const field = form.querySelector('input[type="text"], input, textarea');
        if (!radio || !field) return false;

        const rcs = m.cs(radio);
        const fcs = m.cs(field);
        if (!rcs || !fcs) return false;

        /* Цвет проекта задан и наследуется элементом управления */
        if (/^(auto|)$/i.test((rcs.accentColor || '').trim())) return false;
        if (/^(auto|)$/i.test((fcs.caretColor || '').trim())) return false;

        /* Отрисовка оставлена браузеру, и элемент виден на странице */
        if ((rcs.appearance || '').trim() === 'none') return false;
        const r = radio.getBoundingClientRect();
        return r.width > 4 && r.height > 4;
      },
      where: c => cssLine(c, /accent-color/) ?? cssLine(c, /:root/) ?? lastLine(c),
      hints: [
        'Флажок, переключатель, ползунок и индикатор браузер рисует сам и в разметке страницы не раскрывает. Рамка и фон на них не действуют, но цвет отрисовки задать можно – одним свойством вместо десятка правил.',
        'Объявите на `:root` свойство `accent-color` с акцентным цветом проекта и `caret-color` для указателя ввода: оба наследуются, поэтому хватает одного объявления. Значение `appearance: none` на этом шаге флажкам не задавайте – рисунок браузера нужно сохранить, его собственную отрисовку мы заменяем на следующем шаге.',
        'Образец: `:root { accent-color: var(--color-accent); caret-color: var(--color-accent); }`'
      ]
    },
    {
      id: 'inputFeedback',
      label: 'Подсказка в поле оформлена псевдоэлементом `::placeholder`, а ошибка показана селектором `:user-invalid`, не `:invalid`',
      test: async c => {
        const form = c.html.q('#signup form') || c.html.q('main form') || c.html.q('form');
        if (!form) return false;

        /* Пример записи в разметке: без него подсказку не увидеть */
        const hint = [...form.querySelectorAll('input, textarea')]
          .some(el => (el.getAttribute('placeholder') || '').trim().length > 1);
        if (!hint) return false;

        /* Цвет подсказки задан: это текст, и к нему применим контраст */
        const styled = rulesWhere(c, s => /::?placeholder\b/i.test(s))
          .some(r => r.decls.some(d => d.prop.toLowerCase() === 'color'));
        if (!styled) return false;

        /* Ошибка после работы с полем, а не сразу */
        const VISIBLE = /^(border|border-color|border-width|border-block|border-inline|background|background-color|outline|color|box-shadow)$/i;
        const user = rulesWhere(c, s => /:user-invalid/i.test(s))
          .some(r => r.decls.some(d => VISIBLE.test(d.prop)));
        if (!user) return false;

        return !c.css.rules.some(r => r.selectors.some(s => /:invalid\b/i.test(s)));
      },
      where: c => cssLine(c, /:invalid|:user-invalid|::placeholder/) ?? htmlLine(c, /type\s*=\s*["']tel["']/i) ?? lastLine(c),
      hints: [
        'Селектор `:invalid` проверяет значение в любой момент, в том числе до того, как посетитель коснулся поля. Обязательное поле пусто – значит, проверку не проходит, и форма краснеет целиком при открытии страницы.',
        'Добавьте полю телефона атрибут `placeholder` с примером номера и задайте подсказке цвет через `::placeholder` вместе с `opacity: 1`. Ошибку опишите селектором `:user-invalid` – он ждёт ввода или ухода из поля – и меняйте в нём не только цвет рамки, но и её толщину: по одному цвету различие видят не все. Селектор `:invalid` в таблице стилей не оставляйте.',
        'Образец: `placeholder="+7 900 123-45-67"` в разметке, `#signup form ::placeholder { color: var(--field-placeholder); opacity: 1; }` и `#signup form :user-invalid { border-color: var(--field-invalid); border-width: 2px; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    html = addPlaceholder(html);

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules(),
        containerRules(faqSel(c), formSel(c)), fluidRules(), imageRules());
    }
    return { html, css: stackCss(css, fieldRules(formSel(c))) };
  },

  quiz: [
    {
      q: 'Когда поле начинает подходить селектору `:user-invalid`?',
      options: [
        'После того как им воспользовались',
        'Сразу при загрузке страницы, как `:invalid`',
        'Только после отправки формы браузером',
        'При наведении указателя на поле с ошибкой'
      ],
      correct: 0,
      explain: 'Селектор `:invalid` срабатывает сразу, и пустое обязательное поле краснеет до первого знака. Записи с приставкой `user-` ждут ввода или ухода из поля.'
    },
    {
      q: 'Что задаёт свойство `accent-color`?',
      options: [
        'Цвет отрисовки флажков и ползунков',
        'Цвет рамки и фона текстового поля формы',
        'Замену рисунка браузера собственным оформлением',
        'Цвет указателя ввода внутри текстового поля'
      ],
      correct: 0,
      explain: 'Отрисовка остаётся за браузером вместе со всеми её состояниями. Цвет указателя ввода задаёт `caret-color`, замену рисунка – `appearance: none`.'
    },
    {
      q: 'Почему кольцо фокуса нельзя убрать записью `outline: none`?',
      options: [
        'Клавиатура теряет место ввода',
        'Поле перестаёт принимать ввод с клавиатуры',
        'Браузер отменяет встроенную проверку значения',
        'Рамка поля начинает сдвигать соседние блоки'
      ],
      correct: 0,
      explain: 'Фокус отвечает на вопрос «где я сейчас». Без кольца страницей нельзя пользоваться без указателя, хотя выглядит она аккуратнее.'
    },
    {
      q: 'Почему подсказка `placeholder` не заменяет подпись?',
      options: [
        'Она исчезает при первом знаке',
        'Её нельзя оформить таблицей стилей',
        'Она не проходит порог контраста по умолчанию',
        'Она не связывается с полем атрибутом `for`'
      ],
      correct: 0,
      explain: 'Посетитель уже не видит, что заполняет, а программы чтения с экрана читают подсказку не всегда. Подпись остаётся в `label`, подсказка показывает формат.'
    },
    {
      q: 'Зачем полю задают `min-block-size` около `2.75rem`?',
      options: [
        'Чтобы область нажатия была достаточной',
        'Чтобы подпись помещалась над полем целиком',
        'Чтобы поле не растягивалось по высоте содержимого',
        'Чтобы введённое значение не обрезалось по краю'
      ],
      correct: 0,
      explain: 'При базовом кегле это 44 пикселя – предел, ниже которого палец попадает в цель не с первого раза. Свойство `min-block-size` оставляет полю право быть выше.'
    }
  ],

  passScore: 0.8
};
