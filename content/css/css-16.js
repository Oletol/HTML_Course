/* ==================================================================
   Шаг css-16 · Grid: колонки и промежутки
   Модуль «CSS: раскладка и интерфейс», блок «Раскладка».
   Продолжает оба файла шага css-15 (starter: previous для HTML и CSS).

   Что делает студент:
   – превращает раздел с частыми вопросами в сетку: явные колонки
     равной ширины и промежутки из шкалы интервалов, разные
     по осям;
   – задаёт колонки записью repeat(auto-fit, minmax(…, 1fr)),
     и количество колонок сетка считает сама, без медиазапросов;
   – растягивает заголовок раздела на все колонки размещением
     по линиям grid-column: 1 / -1;
   – снимает прежние внешние отступы соседей: расстояние в сетке
     задаёт промежуток.

   Проверки измеряют страницу при ширинах окна 1280, 420 и 320:
   сколько в сетке дорожек, равны ли колонки, совпадает ли зазор
   между карточками с объявленным промежутком, занята ли строка
   целиком, на сколько колонок растянут заголовок, не выходит ли
   сетка за край в узком окне.

   Правильный вариант дописывает правила шага; разметку он
   не меняет, кроме подключения таблицы стилей.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, lastLine, addToHead, STYLE_LINK } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';
import { flexRules } from './css-14.js';
import { wrapRules } from './css-15.js';

/* ---------- Измерение ---------- */

const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

const isGrid = (m, el) => /(^|\s)(inline-)?grid$/.test((m.cs(el).display || '').trim());

function contentBox(m, el) {
  const r = el.getBoundingClientRect();
  const cs = m.cs(el);
  return {
    left: r.left + px(cs, 'border-left-width') + px(cs, 'padding-left'),
    right: r.right - px(cs, 'border-right-width') - px(cs, 'padding-right'),
    width: r.width - px(cs, 'border-left-width') - px(cs, 'border-right-width') -
      px(cs, 'padding-left') - px(cs, 'padding-right')
  };
}

/* Дорожки колонок: браузер отдаёт вычисленное значение
   grid-template-columns списком размеров в пикселях */
function columnTracks(m, el) {
  const value = (m.cs(el).gridTemplateColumns || '').trim();
  if (!value || value === 'none') return [];
  return value.split(/\s+/).map(parseFloat).filter(v => !Number.isNaN(v));
}

const isHeading = el => /^H[1-6]$/.test(el.tagName);

/* Раздел, который студент превращает в сетку: сетка среди
   разделов основной части, а если её нет – раздел с частыми
   вопросами, у которого есть что раскладывать */
function gridSection(m) {
  const sections = m.qa('main section');
  return sections.find(s => isGrid(m, s)) ||
    m.q('#faq') ||
    sections.find(s => s.querySelector('details')) ||
    sections[0] || null;
}

const sectionHeading = s => [...s.children].find(isHeading) || null;

/* Карточки сетки: содержимое раздела без его заголовка */
const sectionCards = (m, s) => [...s.children]
  .filter(el => !isHeading(el) && el.getBoundingClientRect().height > 0);

/* Элементы, сгруппированные по строкам раскладки */
function rowsOf(items) {
  const rows = [];
  for (const el of items) {
    const r = el.getBoundingClientRect();
    const row = rows.find(x => Math.abs(x.top - r.top) <= 3);
    if (row) { row.items.push(r); row.bottom = Math.max(row.bottom, r.bottom); }
    else rows.push({ top: r.top, bottom: r.bottom, items: [r] });
  }
  for (const row of rows) row.items.sort((a, b) => a.left - b.left);
  return rows.sort((a, b) => a.top - b.top);
}

/* ---------- Правильный вариант ---------- */

/* Селектор раздела с частыми вопросами: идентификатор, если он
   есть в разметке, иначе отбор по вложенному элементу */
export function faqSel(c) {
  if (c.html.q('#faq')) return '#faq';
  if (c.html.q('main section details')) return 'main section:has(details)';
  return 'main section';
}

function gridRules(sel) {
  return [
    '@layer components {',
    '  /* Частые вопросы – сетка. Колонки описаны один раз, и их',
    '     количество сетка считает сама: auto-fit укладывает',
    '     столько дорожек не меньше 16rem, сколько поместится,',
    '     а 1fr делит между ними остаток. Медиазапросы для этого',
    '     не нужны: решение принимает содержимое, а не окно. */',
    `  ${sel} {`,
    '    display: grid;',
    '    grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));',
    '',
    '    /* Промежутки разные по осям: по блочной оси расстояние',
    '       крупнее, иначе строки сливаются друг с другом */',
    '    gap: var(--space-m) var(--space-s);',
    '  }',
    '',
    '  /* Расстояние в сетке задаёт промежуток, поэтому прежний',
    '     отступ соседа убран: иначе они складываются */',
    `  ${sel} > * + * {`,
    '    margin-block-start: 0;',
    '  }',
    '',
    '  /* Заголовок занимает всю ширину сетки: от первой линии',
    '     до последней. Номер -1 – последняя линия, и он не',
    '     зависит от того, сколько колонок получилось. */',
    `  ${sel} > h2 {`,
    '    grid-column: 1 / -1;',
    '  }',
    '',
    '  /* Карточка вопроса: сетка растягивает её по высоте строки,',
    '     поэтому фон и внутренние отступы читаются как карточка */',
    `  ${sel} details {`,
    '    padding-block: var(--space-xs);',
    '    padding-inline: var(--space-s);',
    '    border-radius: var(--radius-s);',
    '    background-color: var(--color-surface);',
    '  }',
    '',
    `  ${sel} summary {`,
    '    font-weight: 700;',
    '  }',
    '}'
  ].join('\n');
}

export { gridRules };

export default {
  title: 'Grid: колонки и промежутки',
  files: ['html', 'css'],

  theory: `
<h2>Grid: колонки и промежутки</h2>
<p class="lead">Flexbox раскладывает элементы вдоль одной оси, и каждая строка у него своя. Grid работает иначе: сначала описывают решётку – сколько колонок, какой ширины, с какими промежутками, – а потом в её ячейки ложится содержимое. Решётка общая для всех элементов, поэтому колонки совпадают во всех строках, и элемент можно поставить в нужную ячейку или растянуть на несколько.</p>

<h3>Контейнер, линии и дорожки</h3>
<p>Раскладку, как и во флексбоксе, включает родитель: <code>display: grid</code> делает элемент грид-контейнером, а прямые потомки – грид-элементами. Значение <code>inline-grid</code> отличается только поведением самого контейнера в потоке.</p>
<p>У решётки есть линии – границы между дорожками – и дорожки, то есть сами колонки и строки. Линии нумеруются с единицы от начала оси; отрицательные номера считаются от конца, и <code>-1</code> всегда означает последнюю линию.</p>
<pre><code>.cards {
  display: grid;
  grid-template-columns: 16rem 1fr;   /* две колонки, три линии */
  grid-template-rows: auto 1fr;       /* две строки */
}</code></pre>

<h3>Размеры дорожек</h3>
<p>Дорожку задают любой длиной, но у сетки есть и свои единицы.</p>
<table class="rubric">
  <caption>Размеры дорожек</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Размер дорожки</th></tr>
  </thead>
  <tbody>
    <tr><td><code>16rem</code>, <code>25%</code></td><td>заданный</td></tr>
    <tr><td><code>auto</code></td><td>по содержимому, но растягивается остатком</td></tr>
    <tr><td><code>min-content</code></td><td>минимальный, при котором содержимое ещё переносится</td></tr>
    <tr><td><code>max-content</code></td><td>по содержимому без переносов</td></tr>
    <tr><td><code>1fr</code></td><td>доля свободного места</td></tr>
    <tr><td><code>minmax(16rem, 1fr)</code></td><td>не меньше первого, не больше второго</td></tr>
    <tr><td><code>fit-content(20rem)</code></td><td>по содержимому, но не больше указанного</td></tr>
  </tbody>
</table>
<p>Единица <code>fr</code> делит не всю ширину контейнера, а остаток – то, что осталось после дорожек с заданным размером и после промежутков. Поэтому <code>1fr 1fr</code> даёт равные колонки, а <code>16rem 1fr</code> – боковую колонку фиксированной ширины и основную на весь остаток.</p>
<p>У <code>fr</code> есть та же ловушка, что у флекс-элемента: его минимум равен <code>auto</code>, то есть размеру содержимого. Длинная ссылка, блок кода или таблица внутри дорожки растягивают её, и сетка выходит за край. Лечение такое же по смыслу: <code>minmax(0, 1fr)</code> вместо <code>1fr</code> или <code>min-inline-size: 0</code> у самого элемента.</p>

<h3>Повтор дорожек</h3>
<p>Функция <code>repeat()</code> избавляет от переписывания одинаковых дорожек. Первый аргумент – сколько раз, второй – что повторять.</p>
<pre><code>grid-template-columns: repeat(3, 1fr);          /* три равные колонки */
grid-template-columns: repeat(2, 1fr 2fr);      /* четыре колонки: 1, 2, 1, 2 */
grid-template-columns: 16rem repeat(2, 1fr);    /* боковая и две равные */</code></pre>
<p>Вместо числа повторов пишут <code>auto-fill</code> или <code>auto-fit</code>: тогда количество дорожек считает браузер – столько, сколько поместится. Вместе с <code>minmax()</code> это и есть адаптивная сетка.</p>
<pre><code>.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
  gap: 1rem;
}</code></pre>
<p>Разница между двумя словами видна, только когда элементов меньше, чем дорожек. Значение <code>auto-fill</code> оставляет пустые дорожки, и элементы занимают часть строки в своих колонках; <code>auto-fit</code> пустые дорожки убирает, и оставшиеся элементы растягиваются на всю ширину. Для карточек обычно нужно второе.</p>
<p>Как и у гибкой записи во флексбоксе, количество колонок здесь определяется содержимым: минимум в <code>minmax()</code> говорит, при какой ширине карточка ещё читается. Разница в том, что сетка считает колонки для всех строк сразу, поэтому карточки в разных строках совпадают по ширине.</p>

<h3>Промежутки</h3>
<p>Свойство <code>gap</code> работает так же, как во флексбоксе: промежуток ставится между дорожками и не добавляется по краям контейнера. Два значения задают разные промежутки по осям – сначала между строками, затем между колонками.</p>
<pre><code>gap: 1.5rem 1rem;   /* между строками 1.5rem, между колонками 1rem */</code></pre>
<p>Горизонтальное расстояние обычно делают меньше вертикального: по вертикали карточки должны отделяться заметнее, иначе строки сливаются. И здесь то же предупреждение: промежуток складывается с внешними отступами, поэтому прежние отступы соседей при переходе на сетку снимают.</p>

<h3>Размещение по линиям</h3>
<p>По умолчанию элементы заполняют ячейки по порядку – слева направо, сверху вниз, если письмо горизонтальное. Но элемент можно поставить между нужными линиями, и тогда он занимает несколько ячеек.</p>
<pre><code>.title { grid-column: 1 / -1; }        /* от первой линии до последней */
.main  { grid-column: 2 / 4; }         /* со второй линии по четвёртую */
.wide  { grid-column: span 2; }        /* две колонки, место выберет сетка */
.tall  { grid-row: 1 / 3; }            /* две строки по блочной оси */</code></pre>
<p>Запись <code>1 / -1</code> удобна тем, что не зависит от количества колонок: сколько бы их ни получилось, элемент растянется на все. Именно так заголовок раздела остаётся заголовком всего раздела, а не одной карточкой в первой колонке.</p>
<p>Отдельные свойства тоже есть: <code>grid-column-start</code>, <code>grid-column-end</code>, <code>grid-row-start</code>, <code>grid-row-end</code>. Сокращение <code>grid-area</code> записывает все четыре линии, но читается оно хуже, и чаще его используют с именами областей – о них следующий шаг.</p>

<h3>Выравнивание</h3>
<p>В сетке выравнивание двухуровневое, и это первое, в чём легко запутаться. Одни свойства выравнивают содержимое внутри ячейки, другие – сами дорожки внутри контейнера.</p>
<ul class="parts">
  <li><code class="parts__tag">в ячейке</code><code>justify-items</code> и <code>align-items</code> выравнивают элементы внутри своих ячеек по инлайн- и блочной оси; <code>justify-self</code> и <code>align-self</code> задают исключение одному элементу. Значение по умолчанию – <code>stretch</code>, поэтому карточки в строке получаются одной высоты.</li>
  <li><code class="parts__tag">в контейнере</code><code>justify-content</code> и <code>align-content</code> распределяют дорожки, когда решётка меньше контейнера, – например, при колонках заданной ширины остаётся свободное место.</li>
  <li><code class="parts__tag">коротко</code><code>place-items</code> и <code>place-content</code> записывают пару значений сразу: сначала для блочной оси, затем для инлайн-оси.</li>
</ul>

<h3>Flexbox или Grid</h3>
<p>Выбор определяется не размером раскладки, а тем, откуда берутся размеры.</p>
<table class="rubric">
  <caption>Что чем раскладывать</caption>
  <thead>
    <tr><th scope="col">Задача</th><th scope="col">Механизм</th></tr>
  </thead>
  <tbody>
    <tr><td>элементы в ряд, размеры – от содержимого</td><td>Flexbox</td></tr>
    <tr><td>решётка, в которой колонки совпадают у всех строк</td><td>Grid</td></tr>
    <tr><td>шапка, панель кнопок, строка меню</td><td>Flexbox</td></tr>
    <tr><td>каркас страницы, галерея, карточки в несколько строк</td><td>Grid</td></tr>
  </tbody>
</table>
<p>Внутри грид-элемента можно включить флекс-раскладку, и наоборот: механизмы не конкурируют, а вкладываются друг в друга. Каркас страницы обычно держит сетка, а содержимое ячейки – флекс.</p>

<h3>Порядок и доступность</h3>
<p>Размещение по линиям меняет только то, где элемент оказался на экране. Порядок обхода с клавиатуры и порядок чтения с экрана идут по разметке, поэтому сетка позволяет легко развести видимый и настоящий порядок. Правило то же, что во флексбоксе: разметка должна читаться в осмысленном порядке и без таблицы стилей.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>display: grid</code></td><td>сеточную раскладку у контейнера</td></tr>
    <tr><td><code>grid-template-columns</code></td><td>колонки решётки</td></tr>
    <tr><td><code>grid-template-rows</code></td><td>строки решётки</td></tr>
    <tr><td><code>repeat()</code>, <code>auto-fit</code>, <code>auto-fill</code></td><td>повтор дорожек и их количество</td></tr>
    <tr><td><code>minmax()</code>, <code>fr</code></td><td>границы размера дорожки и долю остатка</td></tr>
    <tr><td><code>gap</code></td><td>промежутки между дорожками по обеим осям</td></tr>
    <tr><td><code>grid-column</code>, <code>grid-row</code></td><td>размещение элемента между линиями</td></tr>
    <tr><td><code>justify-items</code>, <code>align-items</code></td><td>выравнивание элементов в ячейках</td></tr>
    <tr><td><code>justify-content</code>, <code>align-content</code></td><td>выравнивание дорожек в контейнере</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Решётку – контейнеру, одним свойством <code>grid-template-columns</code>, а не шириной у каждого элемента. Количество колонок – записью <code>repeat(auto-fit, minmax(…, 1fr))</code>, а не медиазапросами. Равные колонки – единицей <code>fr</code>, а не процентами: проценты не учитывают промежутки. Защиту от переполнения – записью <code>minmax(0, 1fr)</code> там, где внутри есть неразрывное содержимое. Расстояние – свойством <code>gap</code> из шкалы интервалов, крупнее по блочной оси, и прежние отступы соседей при этом убирают. Растянуть элемент на все колонки – записью <code>grid-column: 1 / -1</code>, которая не зависит от их количества.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>ширина задана каждому элементу вместо дорожек контейнера;</li>
    <li>колонки набраны процентами, и вместе с промежутками строка перестала помещаться;</li>
    <li>вместо <code>minmax(0, 1fr)</code> оставлено <code>1fr</code>, и неразрывное содержимое растянуло дорожку за край контейнера;</li>
    <li>количество колонок переключается медиазапросами там, где достаточно <code>auto-fit</code> и <code>minmax()</code>;</li>
    <li>взято <code>auto-fill</code> там, где нужно <code>auto-fit</code>, и в строке остались пустые дорожки;</li>
    <li>заголовок раздела оставлен грид-элементом в первой колонке и читается как одна из карточек;</li>
    <li>вместе с <code>gap</code> остались прежние внешние отступы, и расстояние вышло больше объявленного;</li>
    <li>перепутаны уровни выравнивания: элементы в ячейках выравнивают свойством <code>align-content</code>, а дорожки – свойством <code>align-items</code>;</li>
    <li>сеткой размечен текст, который хорошо укладывает нормальный поток.</li>
  </ul>
</div>
`,

  task: [
    'Соберите раздел с частыми вопросами сеткой: колонки равной ширины, количество колонок считает сама сетка, заголовок растянут на все колонки.',
    'Во вкладке `style.css` задайте разделу с частыми вопросами сеточную раскладку. Колонки опишите так, чтобы их количество определялось шириной окна без медиазапросов: повтор с `auto-fit` и дорожка `minmax()` – не меньше разумного минимума и не больше доли остатка. Промежутки задайте значениями из шкалы интервалов, по блочной оси крупнее, чем по инлайн-оси, а прежние внешние отступы соседей снимите: они складываются с промежутком. Заголовок раздела растяните на все колонки размещением по линиям – записью, которая не зависит от их количества. Карточкам вопросов пригодятся внутренние отступы, фон и скругление из шкал. Проверка измеряет страницу при ширинах окна 1280, 420 и 320.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'faqGrid',
      label: 'Раздел с вопросами – сетка: колонки равной ширины, расстояние между ними задано промежутком',
      test: async c => {
        const m = await c.measure(1280);
        const section = gridSection(m);
        if (!section || !isGrid(m, section)) return false;

        const tracks = columnTracks(m, section);
        if (tracks.length < 2) return false;
        if (Math.max(...tracks) - Math.min(...tracks) > 2) return false;

        const items = sectionCards(m, section);
        if (items.length < 2) return false;

        const gap = px(m.cs(section), 'column-gap');
        if (gap < 4) return false;

        const box = contentBox(m, section);
        const row = rowsOf(items).find(r => r.items.length >= 2);
        if (!row) return false;
        for (let i = 1; i < row.items.length; i++) {
          if (Math.abs((row.items[i].left - row.items[i - 1].right) - gap) > 1.5) return false;
        }

        /* Дорожки вместе с промежутками занимают всю ширину раздела */
        const used = tracks.reduce((s, w) => s + w, 0) + gap * (tracks.length - 1);
        return Math.abs(used - box.width) <= 2;
      },
      where: c => cssLine(c, /grid-template-columns/i) ?? cssLine(c, /display\s*:\s*grid/i) ?? lastLine(c),
      hints: [
        'Карточки вопросов идут сверху вниз, потому что раскладкой занят нормальный поток. Чтобы они встали в несколько колонок одинаковой ширины, решётку описывают у родителя – одним свойством, а не шириной у каждой карточки.',
        'Задайте разделу `display: grid`, колонки – свойством `grid-template-columns`, а расстояние – свойством `gap`. Равные колонки даёт единица `fr`: она делит остаток, оставшийся после промежутков, поэтому проценты для этого не годятся. Проверка читает вычисленные дорожки, сравнивает их между собой и их сумму с шириной раздела.',
        'Образец: `#faq { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-m) var(--space-s); }`'
      ]
    },
    {
      id: 'autoTracks',
      label: 'Количество колонок считает сама сетка: в узком окне колонка остаётся одна',
      test: async c => {
        const wide = await c.measure(1280);
        const section = gridSection(wide);
        if (!section || !isGrid(wide, section)) return false;
        if (columnTracks(wide, section).length < 2) return false;

        const narrow = await c.measure(420);
        const s2 = gridSection(narrow);
        if (!s2 || !isGrid(narrow, s2)) return false;
        const tracks = columnTracks(narrow, s2);
        if (tracks.length !== 1) return false;

        /* Единственная дорожка занимает ширину раздела целиком */
        return Math.abs(tracks[0] - contentBox(narrow, s2).width) <= 2;
      },
      where: c => cssLine(c, /auto-fit|auto-fill|minmax/i) ?? cssLine(c, /grid-template-columns/i) ?? lastLine(c),
      hints: [
        'Жёстко заданные три колонки на телефоне превращаются в три неразборчиво узкие полосы. Сетка умеет считать количество дорожек сама: ей нужно знать не их число, а при какой ширине карточка ещё читается.',
        'Запишите колонки повтором с `auto-fit` и дорожкой `minmax()`: минимум – разумная ширина карточки, максимум – `1fr`. Браузер уложит столько дорожек, сколько поместится, а остаток разделит между ними. Значение `auto-fit` в отличие от `auto-fill` убирает пустые дорожки. Проверка читает количество дорожек при ширинах окна 1280 и 420.',
        'Образец: `#faq { grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }`'
      ]
    },
    {
      id: 'headingSpan',
      label: 'Заголовок раздела растянут на все колонки сетки',
      test: async c => {
        const m = await c.measure(1280);
        const section = gridSection(m);
        if (!section || !isGrid(m, section)) return false;
        const heading = sectionHeading(section);
        if (!heading) return false;
        if (columnTracks(m, section).length < 2) return false;

        const box = contentBox(m, section);
        const r = heading.getBoundingClientRect();
        if (Math.abs(r.width - box.width) > 2) return false;

        /* Заголовок стоит в своей строке: карточки под ним */
        return sectionCards(m, section).every(el => el.getBoundingClientRect().top >= r.bottom - 2);
      },
      where: c => cssLine(c, /grid-column/i) ?? cssLine(c, /\bh2\b/) ?? lastLine(c),
      hints: [
        'Заголовок – такой же прямой потомок раздела, как карточки, поэтому сетка укладывает его в первую ячейку первой колонки, и он читается как одна из карточек.',
        'Разместите заголовок по линиям: от первой линии до последней. Номер `-1` считается от конца оси, поэтому запись не придётся менять, если количество колонок изменится. Проверка сравнивает ширину заголовка с шириной раздела и смотрит, стоят ли карточки под ним.',
        'Образец: `#faq > h2 { grid-column: 1 / -1; }`'
      ]
    },
    {
      id: 'gridFit',
      label: 'При ширине окна 320 сетка и карточки не выходят за пределы раздела',
      test: async c => {
        const m = await c.measure(320);
        const section = gridSection(m);
        if (!section || !isGrid(m, section)) return false;
        if (section.scrollWidth - section.clientWidth > 1) return false;

        const box = contentBox(m, section);
        const items = [...sectionCards(m, section)];
        const heading = sectionHeading(section);
        if (heading) items.push(heading);
        if (!items.length) return false;
        return items.every(el => {
          const r = el.getBoundingClientRect();
          return r.right - box.right <= 1 && box.left - r.left <= 1;
        });
      },
      where: c => cssLine(c, /minmax|min-inline-size/i) ?? cssLine(c, /grid-template-columns/i) ?? lastLine(c),
      hints: [
        'Минимум дорожки с единицей `fr` равен размеру содержимого, поэтому неразрывная строка внутри карточки растягивает дорожку, и сетка выходит за край раздела. Та же ловушка, что у флекс-элемента с `min-inline-size: auto`.',
        'Следите, чтобы минимум дорожки помещался в узкое окно: в записи `minmax()` он не должен превышать ширину раздела на телефоне, а там, где внутри есть неразрывное содержимое, берут `minmax(0, 1fr)` или задают элементу `min-inline-size: 0`. Проверка измеряет страницу при ширине окна 320 пикселей.',
        'Образец: `#faq { grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules());
    }
    return { html, css: stackCss(css, gridRules(faqSel(c))) };
  },

  quiz: [
    {
      q: 'От чего считается доля `1fr`?',
      options: [
        'От свободного места контейнера',
        'От всей ширины контейнера',
        'От ширины самой широкой дорожки',
        'От размера содержимого дорожки'
      ],
      correct: 0,
      explain: 'Остаток считается после дорожек с заданным размером и после промежутков, и уже он делится на доли. Поэтому `16rem 1fr` даёт боковую колонку и основную на весь остаток.'
    },
    {
      q: 'Чем `auto-fit` отличается от `auto-fill`?',
      options: [
        'Убирает пустые дорожки',
        'Считает дорожки по содержимому',
        'Разрешает перенос элементов',
        'Делит остаток между элементами'
      ],
      correct: 0,
      explain: 'Разница заметна, когда элементов меньше, чем поместилось бы дорожек: `auto-fill` оставляет пустые дорожки, а `auto-fit` их убирает, и элементы растягиваются на всю ширину.'
    },
    {
      q: 'Что означает `grid-column: 1 / -1`?',
      options: [
        'От первой линии до последней',
        'Первую колонку, кроме последней',
        'Одну колонку в конце решётки',
        'Все колонки, кроме первой'
      ],
      correct: 0,
      explain: 'Отрицательные номера считаются от конца оси, поэтому запись не зависит от количества колонок. Так заголовок остаётся заголовком всего раздела.'
    },
    {
      q: 'Почему дорожка `1fr` может выйти за край контейнера?',
      options: [
        'Её минимум равен размеру содержимого',
        'Доли не учитывают промежутки между дорожками',
        'Браузер округляет размеры дорожек вверх',
        'Проценты и доли нельзя смешивать в одной записи'
      ],
      correct: 0,
      explain: 'Минимум такой дорожки равен `auto`, поэтому неразрывное содержимое её растягивает. Защищает запись `minmax(0, 1fr)` или `min-inline-size: 0` у элемента.'
    },
    {
      q: 'Что выравнивает свойство `align-content` в сетке?',
      options: [
        'Дорожки внутри контейнера',
        'Элементы внутри своих ячеек',
        'Текст внутри грид-элемента',
        'Один элемент как исключение'
      ],
      correct: 0,
      explain: 'Выравнивание в сетке двухуровневое: `align-items` ставит элементы в ячейках, а `align-content` распределяет сами дорожки, когда решётка меньше контейнера.'
    }
  ],

  passScore: 0.8
};
