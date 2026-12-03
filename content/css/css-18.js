/* ==================================================================
   Шаг css-18 · Позиционирование
   Модуль «CSS: раскладка и интерфейс», последний шаг блока
   «Раскладка». Продолжает оба файла шага css-17
   (starter: previous для HTML и CSS).

   Что делает студент:
   – делает контейнер рисунка точкой отсчёта и кладёт подпись
     плашкой поверх изображения: абсолютное позиционирование
     убирает её из потока, и высоту контейнера задаёт рисунок;
   – оставляет строку заголовков таблицы у верхнего края окна
     липким позиционированием и поднимает её над содержимым
     таблицы порядком наложения;
   – добавляет ссылку к началу страницы, прижатую к окну:
     у фиксированного элемента содержащий блок – окно, поэтому
     прокрутка его не уносит.

   Проверки измеряют страницу и листают её сами: окно измерения
   прокручивается на нужную величину, замер снимается, и
   прокрутка возвращается в начало, чтобы следующая проверка
   считала координаты от начала страницы.

   Правильный вариант дописывает правила шага и, если нужно,
   добавляет в разметку ссылку к началу страницы и
   идентификатор основной части, на который она ссылается.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, htmlLine, lastLine, addToHead, STYLE_LINK } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';
import { flexRules } from './css-14.js';
import { wrapRules } from './css-15.js';
import { gridRules, faqSel } from './css-16.js';
import { areaRules, wideSel } from './css-17.js';

/* ---------- Измерение ---------- */

const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

const positionOf = (m, el) => (m.cs(el).position || '').trim();

/* Высота области содержимого элемента */
function contentHeight(m, el) {
  const cs = m.cs(el);
  return el.getBoundingClientRect().height -
    px(cs, 'border-top-width') - px(cs, 'border-bottom-width') -
    px(cs, 'padding-top') - px(cs, 'padding-bottom');
}

/* Границы области содержимого по инлайн-оси */
function contentEdges(m, el) {
  const r = el.getBoundingClientRect();
  const cs = m.cs(el);
  return {
    left: r.left + px(cs, 'border-left-width') + px(cs, 'padding-left'),
    right: r.right - px(cs, 'border-right-width') - px(cs, 'padding-right'),
    bottom: r.bottom - px(cs, 'border-bottom-width')
  };
}

/* Замер при прокрученной странице: прокрутку делает сама
   проверка и сразу возвращает её в начало, чтобы следующая
   проверка считала координаты от начала страницы */
function atScroll(m, y, read) {
  m.win.scrollTo(0, y);
  try { return read(); } finally { m.win.scrollTo(0, 0); }
}

/* Положение элемента в координатах документа */
const docTop = (m, el) => el.getBoundingClientRect().top + m.win.scrollY;

/* Рисунок с подписью и его части */
const figureOf = m => {
  /* Сначала рисунок основной части, затем любой на странице: в модуле HTML
     figure размечали до появления main, и в main он попал не у всех */
  const all = [...m.qa('main figure'), ...m.qa('figure')];
  return all.find(f => f.querySelector('figcaption')) || all[0] || null;
};
const captionOf = m => figureOf(m)?.querySelector('figcaption') || null;
const imageOf = m => figureOf(m)?.querySelector('img, video, picture, svg') || null;

/* Строка заголовков таблицы */
const headerCell = m => m.q('main table thead th') || m.q('main table th');

/* Элемент, прижатый к окну */
const fixedEl = m => m.qa('body a, body button, body div, body nav')
  .find(el => positionOf(m, el) === 'fixed' && el.getBoundingClientRect().height > 0) || null;

/* ---------- Разметка ---------- */

const TO_TOP = id => `<a class="to-top" href="#${id}">Наверх</a>`;

/* Вставить строку перед закрывающим тегом body */
function addToBody(html, line) {
  return html.replace(/\n?([ \t]*)<\/body\s*>/i, (whole, pad) => `\n${pad}  ${line}\n${pad}</body>`);
}

/* ---------- Правильный вариант ---------- */

function positionRules() {
  return [
    '@layer components {',
    '  /* Контейнер рисунка становится точкой отсчёта: смещения',
    '     абсолютно позиционированной подписи считаются от',
    '     ближайшего позиционированного предка, а не от окна */',
    '  figure {',
    '    position: relative;',
    '  }',
    '',
    '  /* Подпись – плашка поверх изображения. Абсолютное',
    '     позиционирование убирает её из потока, поэтому высоту',
    '     контейнера задаёт только рисунок. Смещения логические:',
    '     inset-inline растягивает плашку по строке,',
    '     inset-block-end прижимает её к концу блочной оси. */',
    '  figcaption {',
    '    position: absolute;',
    '    inset-inline: 0;',
    '    inset-block-end: 0;',
    '    padding-block: var(--space-2xs);',
    '    padding-inline: var(--space-s);',
    '    color: var(--color-footer-text);',
    '    background-color: color-mix(in oklab, var(--shadow-color) 72%, transparent);',
    '  }',
    '',
    '  /* Строка заголовков не уезжает с экрана, пока видна сама',
    '     таблица: до порога элемент ведёт себя как обычный,',
    '     после – держится у края окна. Порог обязателен:',
    '     без смещения прилипать некуда. Порядок наложения',
    '     поднимает её над строками, которые проезжают под ней. */',
    '  thead th {',
    '    position: sticky;',
    '    inset-block-start: 0;',
    '    z-index: 1;',
    '    padding-block: var(--space-2xs);',
    '    padding-inline: var(--space-xs);',
    '    background-color: var(--color-bg);',
    '    text-align: start;',
    '  }',
    '',
    '  /* Ссылка к началу страницы прижата к окну, а не к документу:',
    '     содержащий блок у фиксированного элемента – окно, поэтому',
    '     прокрутка её не уносит. Размер не меньше 44 пикселей:',
    '     по ней попадают пальцем. */',
    '  .to-top {',
    '    position: fixed;',
    '    inset-block-end: var(--space-s);',
    '    inset-inline-end: var(--space-s);',
    '    z-index: 10;',
    '    display: flex;',
    '    align-items: center;',
    '    min-inline-size: 44px;',
    '    min-block-size: 44px;',
    '    padding-inline: var(--space-s);',
    '    border-radius: var(--radius-l);',
    '    color: var(--color-bg);',
    '    background-color: var(--color-accent);',
    '    box-shadow: var(--shadow-m);',
    '    text-decoration: none;',
    '  }',
    '',
    '  /* Якорь не должен оказаться под липкой строкой: отступ',
    '     прокрутки оставляет над целью перехода свободное место */',
    '  :root {',
    '    scroll-padding-block-start: var(--space-l);',
    '  }',
    '}'
  ].join('\n');
}

export { positionRules };

export default {
  title: 'Позиционирование',
  files: ['html', 'css'],

  theory: `
<h2>Позиционирование</h2>
<p class="lead">Flexbox и Grid раскладывают содержимое: элементы делят место и не наезжают друг на друга. Позиционирование решает другую задачу – вынуть элемент из общего расчёта и поставить его туда, куда нужно: плашку поверх рисунка, панель у края окна, строку заголовков, которая держится при прокрутке. Это самый точный и самый опасный инструмент раскладки: позиционированный элемент перестаёт участвовать в общем расчёте, и следить за тем, чтобы он ничего не перекрыл, приходится самому.</p>

<h3>Пять значений</h3>
<table class="rubric">
  <caption>Значения <code>position</code></caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Что меняется</th></tr>
  </thead>
  <tbody>
    <tr><td><code>static</code></td><td>ничего: элемент в потоке, смещения не действуют</td></tr>
    <tr><td><code>relative</code></td><td>элемент смещается, но место в потоке сохраняет</td></tr>
    <tr><td><code>absolute</code></td><td>элемент выходит из потока и считается от предка</td></tr>
    <tr><td><code>fixed</code></td><td>элемент выходит из потока и считается от окна</td></tr>
    <tr><td><code>sticky</code></td><td>элемент в потоке до порога прокрутки, затем держится у края</td></tr>
  </tbody>
</table>
<p>Смещения задают свойства <code>top</code>, <code>right</code>, <code>bottom</code>, <code>left</code> и их логические пары: <code>inset-block-start</code>, <code>inset-block-end</code>, <code>inset-inline-start</code>, <code>inset-inline-end</code>. Сокращения <code>inset</code>, <code>inset-block</code> и <code>inset-inline</code> записывают их группами, и, как в блочной модели, логическая запись переворачивается вместе с направлением письма.</p>

<h3>Относительное смещение</h3>
<p>Значение <code>relative</code> сдвигает элемент относительно его собственного места. Место в потоке за ним остаётся, соседи не двигаются, и на их расчёт смещение не влияет.</p>
<pre><code>.badge {
  position: relative;
  inset-block-start: -0.2em;   /* чуть выше строки */
}</code></pre>
<p>Само смещение нужно нечасто. Главная работа <code>relative</code> в другом: позиционированный элемент становится точкой отсчёта для своих абсолютно позиционированных потомков. Поэтому <code>position: relative</code> без смещений – самое частое объявление во всём позиционировании.</p>

<h3>Содержащий блок</h3>
<p>Абсолютно позиционированный элемент считает смещения не от родителя, а от ближайшего позиционированного предка – любого, у которого <code>position</code> не <code>static</code>. Если такого предка нет, отсчёт идёт от начального содержащего блока, то есть практически от страницы, и элемент уезжает в её угол.</p>
<pre><code>figure {
  position: relative;        /* точка отсчёта */
}

figcaption {
  position: absolute;
  inset-inline: 0;           /* по всей ширине рисунка */
  inset-block-end: 0;        /* прижата к его низу */
}</code></pre>
<p>У фиксированного элемента содержащий блок – окно, и прокрутка его не уносит. Но есть исключение, которое стоит помнить заранее: если у предка задано <code>transform</code>, <code>filter</code>, <code>backdrop-filter</code>, <code>perspective</code>, <code>contain</code> или <code>will-change</code> с этими свойствами, он сам становится содержащим блоком и для <code>fixed</code> тоже. Отсюда редкие и трудные ошибки: панель, прижатая к окну, вдруг начинает прокручиваться вместе со страницей, потому что у одного из её предков появился фильтр.</p>
<p>Ещё одна особенность: элемент, вынутый из потока, не участвует в подсчёте размеров родителя. Как и вынесенный обтеканием блок, он не добавляет родителю высоты. Поэтому подпись-плашка поверх рисунка не делает контейнер выше – его высоту задаёт только само изображение.</p>

<h3>Растяжение и центрирование</h3>
<p>Если заданы оба смещения по оси, а размер по этой оси – <code>auto</code>, элемент растягивается между ними. На этом держатся два приёма.</p>
<pre><code>.overlay {
  position: absolute;
  inset: 0;                  /* на всю площадь предка */
}

.dialog {
  position: fixed;
  inset: 0;
  margin: auto;              /* по центру окна */
  inline-size: fit-content;
  block-size: fit-content;
}</code></pre>
<p>Второй способ центрирования – смещение на половину контейнера и сдвиг на половину себя: <code>inset-block-start: 50%</code> вместе с <code>translate: 0 -50%</code>. Он годится, когда размер элемента заранее неизвестен.</p>

<h3>Липкое позиционирование</h3>
<p>Значение <code>sticky</code> – гибрид: элемент остаётся в потоке и занимает своё место, но, доезжая до заданного порога, перестаёт уходить за край и держится на нём. Три условия нужно соблюсти, иначе прилипания не будет.</p>
<ul class="parts">
  <li><code class="parts__tag">порог</code>Хотя бы одно смещение задать обязательно: <code>inset-block-start: 0</code> означает «не уходить выше верхнего края». Без смещения элемент ведёт себя как обычный.</li>
  <li><code class="parts__tag">границы</code>Липкий элемент держится только в пределах своего содержащего блока: доехав до его конца, он уезжает вместе с ним. Поэтому строка заголовков таблицы держится, пока видна таблица, а заголовок раздела – пока виден раздел.</li>
  <li><code class="parts__tag">прокрутка</code>У предка не должно быть обрезки прокрутки: <code>overflow: hidden</code>, <code>clip</code>, <code>auto</code> или <code>scroll</code> у родителя делают его областью прокрутки, и элемент начинает липнуть к ней, а не к окну. Это самая частая причина «sticky не работает».</li>
</ul>
<p>Отдельная деталь – грид-элементы: содержащий блок у них равен их области сетки, поэтому липкий элемент внутри сетки прилипает только в её границах. Если область по высоте равна самому элементу, двигаться ему некуда.</p>

<h3>Порядок наложения</h3>
<p>Позиционированные элементы рисуются поверх непозиционированных, а между собой – в порядке разметки: кто ниже в документе, тот выше на экране. Свойство <code>z-index</code> меняет этот порядок, но действует только на позиционированные элементы, а также на флекс- и грид-элементы.</p>
<p>Главное понятие здесь – контекст наложения: область, внутри которой значения <code>z-index</code> сравниваются между собой. Снаружи она ведёт себя как один элемент, и дочерний <code>z-index: 999</code> не поднимет её выше соседа.</p>
<pre><code>.panel  { position: sticky; inset-block-start: 0; z-index: 1; }
.modal  { position: fixed; inset: 0; z-index: 100; }
.gallery { isolation: isolate; }   /* свой контекст наложения */</code></pre>
<p>Контекст наложения создают не только позиционированные элементы с <code>z-index</code>: его создают <code>opacity</code> меньше единицы, <code>transform</code>, <code>filter</code>, <code>mix-blend-mode</code>, <code>contain: paint</code>, <code>will-change</code> и свойство <code>isolation: isolate</code>, придуманное специально для этого. Отсюда практика: значения <code>z-index</code> держат короткими – 1, 10, 100 для трёх уровней интерфейса, – а область сравнения ограничивают явным контекстом. Гонка номеров, в которой каждый следующий элемент получает <code>9999</code>, – признак того, что контексты вышли из-под контроля.</p>

<h3>Позиционирование и доступность</h3>
<p>Вынутый из потока элемент ничего не знает о содержимом под собой, и за последствия отвечает автор.</p>
<ul class="parts">
  <li><code class="parts__tag">перекрытие</code>Фиксированная панель перекрывает содержимое. На телефоне, где высота окна мала, липкая шапка в несколько строк съедает экран, поэтому её высоту ограничивают, а иногда на узких экранах отключают вовсе.</li>
  <li><code class="parts__tag">якоря</code>Переход по якорю ставит цель к верхнему краю окна, где её закрывает липкая шапка. Лечится это свойствами <code>scroll-padding-block-start</code> у страницы или <code>scroll-margin-block-start</code> у самой цели.</li>
  <li><code class="parts__tag">фокус</code>То же касается фокуса: элемент, к которому перешли с клавиатуры, браузер прокручивает в окно, и он может оказаться под липкой панелью. Отступ прокрутки решает и этот случай.</li>
  <li><code class="parts__tag">порядок</code>Позиционирование не меняет порядок чтения: он идёт по разметке. Элемент, визуально стоящий в начале страницы, но записанный в её конце, для клавиатуры останется последним.</li>
</ul>

<h3>Чем не является позиционирование</h3>
<p>Позиционированием не собирают раскладку страницы. Абсолютно позиционированные блоки не знают друг о друге: они не раздвигаются, не переносятся и не считают высоту родителя, поэтому каркас на них рассыпается при первом же изменении содержимого. Раскладка – работа Flexbox и Grid, а позиционирование добавляет к готовой раскладке то, что должно лежать поверх неё или держаться у края окна.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>position: relative</code></td><td>точку отсчёта для потомков и смещение без выхода из потока</td></tr>
    <tr><td><code>position: absolute</code></td><td>положение относительно позиционированного предка</td></tr>
    <tr><td><code>position: fixed</code></td><td>положение относительно окна</td></tr>
    <tr><td><code>position: sticky</code></td><td>прилипание к краю при прокрутке</td></tr>
    <tr><td><code>inset</code>, <code>inset-block</code>, <code>inset-inline</code></td><td>смещения, в том числе логические</td></tr>
    <tr><td><code>z-index</code></td><td>порядок наложения внутри контекста</td></tr>
    <tr><td><code>isolation: isolate</code></td><td>отдельный контекст наложения</td></tr>
    <tr><td><code>scroll-padding-block-start</code></td><td>свободное место над целью перехода</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Точку отсчёта – контейнеру, объявлением <code>position: relative</code> без смещений. Смещения – логическими свойствами <code>inset-*</code>, а не <code>top</code> и <code>left</code>. Растяжение на всю площадь предка – записью <code>inset: 0</code>, а не размерами в процентах. Порог прилипания – обязательным смещением у липкого элемента. Порядок наложения – короткими значениями <code>z-index</code> внутри явного контекста, а не числами в четыре знака. Место над целью перехода – свойством <code>scroll-padding-block-start</code> у страницы. Каркас страницы – сетке, а позиционированию – только то, что лежит поверх него.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>у контейнера не задана точка отсчёта, и абсолютно позиционированный элемент уехал в угол страницы;</li>
    <li>у липкого элемента нет ни одного смещения, и прилипания не происходит;</li>
    <li>у предка липкого элемента задана обрезка прокрутки, и прилипание сломалось;</li>
    <li>липкий элемент стоит в сетке, и его область по высоте равна ему самому, так что двигаться ему некуда;</li>
    <li>у предка фиксированной панели появился <code>transform</code> или <code>filter</code>, и панель начала прокручиваться вместе со страницей;</li>
    <li>значения <code>z-index</code> выросли до четырёх знаков, потому что элементы лежат в разных контекстах наложения;</li>
    <li>липкая шапка закрывает цель перехода по якорю, и отступ прокрутки не задан;</li>
    <li>липкая шапка занимает на телефоне половину экрана;</li>
    <li>каркас страницы собран абсолютным позиционированием, и при изменении содержимого блоки наложились друг на друга.</li>
  </ul>
</div>
`,

  task: [
    'Положите подпись плашкой поверх рисунка, оставьте строку заголовков таблицы у края окна при прокрутке и добавьте ссылку к началу страницы, прижатую к окну.',
    'Во вкладке `style.css` сделайте контейнер рисунка точкой отсчёта и положите подпись плашкой поверх изображения: она должна занимать всю ширину рисунка, прижиматься к концу его блочной оси и не добавлять контейнеру высоты. Смещения задавайте логическими свойствами `inset-*`. Строке заголовков таблицы задайте липкое позиционирование с порогом по началу блочной оси, непрозрачный фон и порядок наложения выше содержимого таблицы: иначе строки будут проезжать поверх заголовков. Добавьте в разметку перед закрывающим тегом `body` ссылку `<a class="to-top" href="#content">Наверх</a>` и прижмите её к окну: содержащий блок у фиксированного элемента – окно, поэтому прокрутка её не уносит. Размер ссылки задайте не меньше 44 пикселей по обеим осям – по ней попадают пальцем. Проверки прокручивают страницу сами и снимают замеры при прокрутке.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'captionOverlay',
      label: 'Подпись лежит плашкой поверх рисунка: на всю его ширину и у конца блочной оси',
      test: async c => {
        const m = await c.measure(1280);
        m.win.scrollTo(0, 0);
        const fig = figureOf(m);
        const cap = captionOf(m);
        const img = imageOf(m);
        if (!fig || !cap || !img) return false;
        if (positionOf(m, cap) !== 'absolute') return false;

        const box = contentEdges(m, fig);
        const rc = cap.getBoundingClientRect();
        if (Math.abs(rc.width - (box.right - box.left)) > 2) return false;
        if (Math.abs(rc.bottom - box.bottom) > 2) return false;

        /* Плашка действительно перекрывает изображение */
        const ri = img.getBoundingClientRect();
        return rc.top < ri.bottom - 4 && rc.height >= 16;
      },
      where: c => cssLine(c, /figcaption/) ?? cssLine(c, /position\s*:\s*absolute/i) ?? lastLine(c),
      hints: [
        'Пока подпись стоит в потоке под рисунком, она занимает отдельную строку. Чтобы она легла на само изображение, её нужно вынуть из потока и задать ей место смещениями.',
        'Задайте подписи `position: absolute`, растяните её по инлайн-оси записью `inset-inline: 0` и прижмите к концу блочной оси записью `inset-block-end: 0`. Фон у плашки должен быть достаточно плотным, иначе текст на светлых участках рисунка не прочитается. Проверка сравнивает ширину плашки с шириной рисунка и её нижний край с нижним краем контейнера.',
        'Образец: `figcaption { position: absolute; inset-inline: 0; inset-block-end: 0; color: var(--color-footer-text); background-color: color-mix(in oklab, var(--shadow-color) 72%, transparent); }`'
      ]
    },
    {
      id: 'figureAnchor',
      label: 'Контейнер рисунка – точка отсчёта для подписи, и подпись не добавляет ему высоты',
      test: async c => {
        const m = await c.measure(1280);
        m.win.scrollTo(0, 0);
        const fig = figureOf(m);
        const cap = captionOf(m);
        const img = imageOf(m);
        if (!fig || !cap || !img) return false;

        /* Ближайший позиционированный предок подписи – контейнер */
        if (positionOf(m, fig) === 'static') return false;
        if (cap.offsetParent !== fig) return false;

        /* Вынутый из потока элемент высоты родителю не добавляет */
        return Math.abs(contentHeight(m, fig) - img.getBoundingClientRect().height) <= 2;
      },
      where: c => cssLine(c, /\bfigure\b/) ?? cssLine(c, /position\s*:\s*relative/i) ?? lastLine(c),
      hints: [
        'Абсолютно позиционированный элемент считает смещения от ближайшего позиционированного предка. Если такого предка нет, отсчёт идёт от страницы, и подпись уезжает в её угол.',
        'Задайте контейнеру рисунка `position: relative` – без смещений, только как точку отсчёта. Это самое частое объявление во всём позиционировании. Проверка смотрит, какой элемент стал точкой отсчёта для подписи, и сравнивает высоту контейнера с высотой изображения: вынутая из потока подпись высоты ему не добавляет.',
        'Образец: `figure { position: relative; }`'
      ]
    },
    {
      id: 'stickyHead',
      label: 'Строка заголовков таблицы остаётся у края окна при прокрутке и лежит выше её содержимого',
      test: async c => {
        const m = await c.measure(1280);
        m.win.scrollTo(0, 0);
        const th = headerCell(m);
        if (!th) return false;
        if (positionOf(m, th) !== 'sticky') return false;

        /* Порог задан: без смещения прилипать некуда */
        const cs = m.cs(th);
        const offset = cs.getPropertyValue('top');
        if (!offset || offset === 'auto') return false;
        const z = parseInt(cs.zIndex, 10);
        if (!(z >= 1)) return false;

        const table = th.closest('table');
        const r = table.getBoundingClientRect();
        if (r.height < 60) return false;

        /* Листаем так, чтобы начало таблицы ушло за край окна */
        const top = atScroll(m, docTop(m, table) + r.height * 0.6, () => th.getBoundingClientRect().top);
        return Math.abs(top - px(cs, 'top')) <= 2;
      },
      where: c => cssLine(c, /position\s*:\s*sticky/i) ?? cssLine(c, /\bthead\b|\bth\b/) ?? lastLine(c),
      hints: [
        'Таблица длиннее экрана: пока читаешь нижние строки, строка заголовков уже уехала вверх, и понять, что в какой колонке, нельзя. Липкое позиционирование оставляет её в потоке, но не даёт уйти за край окна.',
        'Задайте ячейкам строки заголовков `position: sticky` и порог по началу блочной оси. Без смещения прилипания не будет: элементу некуда прилипать. Задайте им непрозрачный фон и `z-index` не меньше единицы, иначе строки таблицы будут проезжать поверх заголовков. Проверка прокручивает страницу и измеряет, где оказалась строка заголовков.',
        'Образец: `thead th { position: sticky; inset-block-start: 0; z-index: 1; background-color: var(--color-bg); }`'
      ]
    },
    {
      id: 'fixedLink',
      label: 'Ссылка к началу страницы прижата к окну, не уезжает при прокрутке и не меньше 44 пикселей',
      test: async c => {
        const m = await c.measure(1280);
        m.win.scrollTo(0, 0);
        const el = fixedEl(m);
        if (!el) return false;
        if (el.tagName !== 'A' || !(el.getAttribute('href') || '').startsWith('#')) return false;

        const r = el.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) return false;

        /* Прижата к краю окна, а не стоит посреди него */
        const nearBlockEdge = r.top <= 48 || m.win.innerHeight - r.bottom <= 48;
        const nearInlineEdge = r.left <= 48 || m.win.innerWidth - r.right <= 48;
        if (!nearBlockEdge || !nearInlineEdge) return false;

        /* Прокрутка фиксированный элемент не уносит */
        const after = atScroll(m, 1200, () => el.getBoundingClientRect());
        return Math.abs(after.top - r.top) <= 1 && Math.abs(after.left - r.left) <= 1;
      },
      where: c => cssLine(c, /\.to-top|position\s*:\s*fixed/i) ??
        (c.html.q('.to-top') ? null : htmlLine(c, /<\/body\s*>/i)) ?? lastLine(c),
      hints: [
        'Ссылка к началу страницы нужна там, где страница длинная: иначе возвращаться к навигации приходится долгой прокруткой. Элемент в потоке для этого не годится – он уедет вместе с содержимым.',
        'Добавьте перед закрывающим тегом `body` ссылку `<a class="to-top" href="#content">Наверх</a>`, задайте ей `position: fixed` и прижмите смещениями к краю окна. Размер по обеим осям – не меньше 44 пикселей: по ней попадают пальцем. Проверка измеряет её положение до и после прокрутки страницы.',
        'Образец: `.to-top { position: fixed; inset-block-end: var(--space-s); inset-inline-end: var(--space-s); z-index: 10; min-inline-size: 44px; min-block-size: 44px; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    /* Ссылка к началу страницы и якорь, на который она ведёт */
    const main = c.html.q('main');
    const id = main?.id || 'content';
    if (main && !main.id) html = html.replace(/<main\b/i, `<main id="${id}"`);
    if (!c.html.q('.to-top')) html = addToBody(html, TO_TOP(id));

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)));
    }
    return { html, css: stackCss(css, positionRules()) };
  },

  quiz: [
    {
      q: 'От чего считает смещения абсолютно позиционированный элемент?',
      options: [
        'От ближайшего позиционированного предка',
        'От своего родителя в разметке',
        'От окна браузера',
        'От своего места в потоке'
      ],
      correct: 0,
      explain: 'Предком считается любой элемент, у которого `position` не `static`. Если такого нет, отсчёт идёт от начального содержащего блока, и элемент уезжает в угол страницы.'
    },
    {
      q: 'Что сохраняет элемент со значением `position: relative`?',
      options: [
        'Своё место в потоке',
        'Прежний порядок наложения',
        'Прежние размеры содержимого',
        'Независимость от смещений'
      ],
      correct: 0,
      explain: 'Соседи остаются на местах, потому что место в потоке за элементом сохраняется. Поэтому главная работа этого значения – быть точкой отсчёта для потомков.'
    },
    {
      q: 'Почему не работает `position: sticky` без смещений?',
      options: [
        'Не задан порог прилипания',
        'Не задан порядок наложения',
        'Элемент остался в потоке',
        'Содержащий блок не позиционирован'
      ],
      correct: 0,
      explain: 'Смещение и есть порог: `inset-block-start: 0` означает «не уходить выше верхнего края». Без него элемент ведёт себя как обычный.'
    },
    {
      q: 'Из-за чего фиксированная панель начинает прокручиваться со страницей?',
      options: [
        'У предка задан `transform` или `filter`',
        'У панели не задан `z-index`',
        'У предка задан `position: relative`',
        'Смещения заданы в процентах'
      ],
      correct: 0,
      explain: 'Эти свойства делают предка содержащим блоком и для фиксированных потомков, поэтому панель начинает считать смещения от него, а не от окна.'
    },
    {
      q: 'Почему `z-index: 9999` не поднимает элемент выше соседа?',
      options: [
        'Они лежат в разных контекстах наложения',
        'Значения больше 100 браузер не учитывает',
        'У соседа порядок наложения задан позже',
        'Элемент не вынут из потока документа'
      ],
      correct: 0,
      explain: 'Значения сравниваются только внутри одного контекста наложения, а снаружи он ведёт себя как один элемент. Поэтому порядок наложения держат коротким, а область сравнения ограничивают явно.'
    }
  ],

  passScore: 0.8
};
