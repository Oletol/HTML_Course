/* ==================================================================
   Шаг css-17 · Grid: области и авторазмещение
   Модуль «CSS: раскладка и интерфейс», блок «Раскладка».
   Продолжает оба файла шага css-16 (starter: previous для HTML и CSS).

   Что делает студент:
   – собирает каркас страницы на именованных областях: шапка,
     основная часть, подвал, строка основной части забирает
     остаток высоты окна, и подвал стоит у нижнего края окна
     даже на короткой странице;
   – переносит полосу набора из ограничения ширины в дорожки
     сетки: крайние дорожки – поля страницы, средняя – колонка
     содержимого, имена линий описывают области content и full;
   – выпускает выделенный раздел за полосу набора, от края
     до края основной части.

   Проверки измеряют страницу при ширинах окна 1280 и 320 и
   читают разобранную таблицу стилей: объявлены ли области,
   есть ли в строках каркаса доля остатка, какой высоты страница,
   какой ширины колонка содержимого, по центру ли она, сохранились
   ли поля в узком окне, доходит ли выделенный раздел до краёв.

   Правильный вариант дописывает правила шага; разметку он
   не меняет, кроме подключения таблицы стилей.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, lastLine, rulesFor, addToHead, STYLE_LINK } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';
import { flexRules } from './css-14.js';
import { wrapRules } from './css-15.js';
import { gridRules, faqSel } from './css-16.js';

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

/* Строки, объявленные в grid-template-areas: вычисленное значение
   браузер отдаёт списком строк в кавычках */
const areaRows = (m, el) => ((m.cs(el).gridTemplateAreas || '').trim().match(/"[^"]*"/g) || []);

/* Части каркаса страницы */
const framePartsOf = m => ({
  header: m.q('body > header'),
  main: m.q('body > main'),
  footer: m.q('body > footer')
});

/* Разделы основной части, оставшиеся в колонке содержимого */
const contentSections = (m, wide) => m.qa('main > *')
  .filter(el => el !== wide && el.getBoundingClientRect().height > 0);

/* Раздел, выпущенный за полосу набора: самый широкий прямой
   потомок основной части */
function wideSection(m) {
  const kids = m.qa('main > *').filter(el => el.getBoundingClientRect().height > 0);
  if (kids.length < 2) return null;
  return kids.reduce((a, b) => (b.getBoundingClientRect().width > a.getBoundingClientRect().width ? b : a));
}

/* Объявлена ли в правилах селектора доля остатка по блочной оси */
const ROW_PROPS = ['grid-template-rows', 'grid-template', 'grid'];
const hasFrRow = c => rulesFor(c, /(^|\s)body$/i)
  .flatMap(r => r.decls)
  .some(d => ROW_PROPS.includes(d.prop.trim().toLowerCase()) && /\dfr\b/i.test(d.value));

/* ---------- Правильный вариант ---------- */

/* Селектор выделенного раздела: раздел записи, если он есть
   в разметке, иначе последний раздел основной части */
export function wideSel(c) {
  if (c.html.q('#signup')) return '#signup';
  if (c.html.q('main > section:last-of-type')) return 'main > section:last-of-type';
  return 'main > *:last-child';
}

function areaRules(sel) {
  return [
    '@layer base {',
    '  /* Каркас страницы: три области по блочной оси. Описание',
    '     области – картинка из имён, а не номера линий, поэтому',
    '     каркас читается прямо в таблице стилей. */',
    '  body {',
    '    display: grid;',
    '    grid-template-areas:',
    '      "header"',
    '      "main"',
    '      "footer";',
    '',
    '    /* Остаток высоты окна забирает строка основной части,',
    '       поэтому на короткой странице подвал стоит у нижнего',
    '       края окна, а не поднимается к тексту */',
    '    grid-template-rows: auto 1fr auto;',
    '    min-block-size: 100dvb;',
    '  }',
    '',
    '  header { grid-area: header; }',
    '  main { grid-area: main; }',
    '  footer { grid-area: footer; }',
    '',
    '  /* Полосу набора задаёт сетка, а не ограничение ширины:',
    '     крайние дорожки – поля страницы, средняя – колонка',
    '     содержимого. Имена линий со словами start и end задают',
    '     области: content – середина, full – от края до края. */',
    '  main {',
    '    display: grid;',
    '    grid-template-columns:',
    '      [full-start] minmax(var(--page-gutter), 1fr)',
    '      [content-start] minmax(0, var(--page-measure)) [content-end]',
    '      minmax(var(--page-gutter), 1fr) [full-end];',
    '    max-inline-size: none;',
    '    margin-inline: 0;',
    '    padding-inline: 0;',
    '  }',
    '',
    '  /* Содержимое по умолчанию встаёт в колонку содержимого.',
    '     Строки создаёт авторазмещение: сколько разделов,',
    '     столько неявных строк. */',
    '  main > * {',
    '    grid-column: content;',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Выделенный раздел выходит за полосу набора: фон идёт',
    '     от края до края, а его собственные поля не дают тексту',
    '     прилипнуть к границам окна */',
    `  ${sel} {`,
    '    grid-column: full;',
    '    padding-block: var(--space-l);',
    '    padding-inline: var(--page-gutter);',
    '    background-color: var(--color-surface);',
    '  }',
    '}'
  ].join('\n');
}

export { areaRules };

export default {
  title: 'Grid: области и авторазмещение',
  files: ['html', 'css'],

  theory: `
<h2>Grid: области и авторазмещение</h2>
<p class="lead">Размещение по номерам линий работает, но читается плохо: запись <code>grid-column: 2 / 4</code> ничего не говорит о том, что это за место на странице. Сетка умеет описывать раскладку именами – областями и именованными линиями. Тогда каркас страницы видно прямо в таблице стилей, а правила перестают зависеть от того, сколько в решётке дорожек.</p>

<h3>Именованные области</h3>
<p>Свойство <code>grid-template-areas</code> рисует решётку буквами: каждая строка в кавычках – строка сетки, каждое слово – ячейка. Элемент занимает область по имени через <code>grid-area</code>.</p>
<pre><code>body {
  display: grid;
  grid-template-areas:
    "header header"
    "side   main"
    "footer footer";
  grid-template-columns: 16rem 1fr;
  grid-template-rows: auto 1fr auto;
}

header { grid-area: header; }
aside  { grid-area: side; }
main   { grid-area: main; }
footer { grid-area: footer; }</code></pre>
<p>Правила записи простые, и браузер следит за их соблюдением.</p>
<ul class="parts">
  <li><code class="parts__tag">поровну</code>Во всех строках должно быть одинаковое число ячеек, иначе объявление недействительно. Выравнивание имён пробелами в столбик – не прихоть: так ошибку видно глазами.</li>
  <li><code class="parts__tag">прямоугольник</code>Одно имя, повторённое в нескольких ячейках, задаёт область, и она обязана быть прямоугольной. Г-образную область сетка не примет.</li>
  <li><code class="parts__tag">точка</code>Пустую ячейку обозначают точкой: <code>"header ."</code>. Несколько точек подряд читаются как одна пустая ячейка.</li>
  <li><code class="parts__tag">имена</code>Имя области – не класс и не идентификатор, кавычки ему не нужны, и в разметке оно не упоминается. Связь задаёт только <code>grid-area</code>.</li>
</ul>
<p>Области особенно удобны тем, что раскладку легко переписать целиком: чтобы на телефоне боковая колонка встала под основной, достаточно перерисовать картинку из имён в медиазапросе, не трогая правила самих элементов.</p>

<h3>Именованные линии</h3>
<p>Линиям сетки можно дать имена прямо в описании дорожек – в квадратных скобках перед дорожкой или после неё.</p>
<pre><code>main {
  display: grid;
  grid-template-columns:
    [full-start] minmax(1.5rem, 1fr)
    [content-start] minmax(0, 64rem) [content-end]
    minmax(1.5rem, 1fr) [full-end];
}</code></pre>
<p>Здесь работает соглашение: если есть линии с именами <code>content-start</code> и <code>content-end</code>, сетка считает, что между ними есть область <code>content</code>. Поэтому <code>grid-column: content</code> означает «от начала до конца этой области», а <code>grid-column: full</code> – от первой линии до последней. Верно и обратное: имя области из <code>grid-template-areas</code> создаёт имена линий по её краям.</p>
<p>Это и есть сетка страницы, в которой поля и полоса набора заданы дорожками, а не ограничением ширины у контейнера. Крайние дорожки <code>minmax(1.5rem, 1fr)</code> – поля, не меньше указанного; средняя – колонка содержимого, не шире полосы набора. Содержимому задают колонку <code>content</code> общим правилом, а блоку, которому нужна вся ширина – фоновой полосе, крупной иллюстрации, выделенному разделу, – колонку <code>full</code>.</p>
<pre><code>main > *   { grid-column: content; }
.callout   { grid-column: full; }</code></pre>
<p>Прежний приём – <code>max-inline-size</code> и <code>margin-inline: auto</code> – оставляет блок внутри ограниченной полосы, и выйти за её край можно только отрицательными отступами. Сетка решает это без приёмов: блок просто занимает другую область.</p>

<h3>Сокращения</h3>
<p>Свойство <code>grid-template</code> записывает строки, колонки и области вместе. Имя области ставится перед размером строки, а описание колонок – после косой черты.</p>
<pre><code>body {
  grid-template:
    "header" auto
    "main"   1fr
    "footer" auto
    / 1fr;
}</code></pre>
<p>Есть и свойство <code>grid</code> – оно сбрасывает ещё и свойства авторазмещения. В учебном коде понятнее перечислять <code>grid-template-areas</code>, <code>grid-template-rows</code> и <code>grid-template-columns</code> по отдельности.</p>

<h3>Авторазмещение</h3>
<p>Элемент, которому не задано место, сетка размещает сама – в первую свободную ячейку. Направление обхода задаёт <code>grid-auto-flow</code>.</p>
<table class="rubric">
  <caption>Значения <code>grid-auto-flow</code></caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Как заполняются ячейки</th></tr>
  </thead>
  <tbody>
    <tr><td><code>row</code></td><td>по строкам, значение по умолчанию</td></tr>
    <tr><td><code>column</code></td><td>по колонкам</td></tr>
    <tr><td><code>dense</code></td><td>добавляется к первым двум: заполняет оставленные дыры</td></tr>
  </tbody>
</table>
<p>Без <code>dense</code> сетка не возвращается назад: если очередной элемент занимает две колонки и в текущей строке для него места нет, он уходит на новую, а дыра остаётся. Со <code>dense</code> дыру заполнит следующий подходящий элемент, но порядок на экране при этом разойдётся с порядком в разметке, и обход с клавиатуры пойдёт вразрез с тем, что видно.</p>

<h3>Неявные дорожки</h3>
<p>Если элементов больше, чем ячеек в описанной решётке, сетка создаёт дорожки сама. Описанные дорожки называют явными, созданные автоматически – неявными. Размер неявных дорожек по умолчанию <code>auto</code>, то есть по содержимому, и задать его можно свойствами <code>grid-auto-rows</code> и <code>grid-auto-columns</code>.</p>
<pre><code>.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  grid-auto-rows: minmax(10rem, auto);   /* строки не ниже 10rem */
  gap: 1rem;
}</code></pre>
<p>Благодаря неявным строкам сетку часто и не описывают по блочной оси: колонок столько, сколько нужно, а строки появляются по мере того, как приходит содержимое. Так устроена и основная часть страницы: разделы ложатся каждый в свою строку, и перечислять их заранее не требуется.</p>

<h3>Каркас и высота окна</h3>
<p>Каркас из трёх областей решает старую задачу: на короткой странице подвал поднимается к тексту и висит посреди окна. Достаточно сделать страницу высотой не меньше окна и отдать остаток высоты строке основной части.</p>
<pre><code>body {
  min-block-size: 100dvb;
  grid-template-rows: auto 1fr auto;
}</code></pre>
<p>Высоту окна задают единицы вьюпорта. Привычная <code>vh</code> на телефоне считается по полностью развёрнутому окну, и часть страницы уходит под панели браузера. Поэтому появились три уточнённые группы: <code>svh</code> – наименьшее окно, когда панели видны, <code>lvh</code> – наибольшее, <code>dvh</code> – текущее, которое меняется при прокрутке. Логические варианты тех же единиц – <code>vb</code> и <code>vi</code> вместе с их группами, например <code>dvb</code>: они считаются по блочной и инлайн-оси, а не по высоте и ширине экрана.</p>
<p>И ещё одно: <code>min-block-size</code>, а не <code>block-size</code>. Жёсткая высота в размер окна обрезала бы содержимое, которое в окно не поместилось; минимальная высота только не даёт странице быть короче окна.</p>

<h3>Порядок и доступность</h3>
<p>Имена областей не меняют порядок чтения: он идёт по разметке. Поэтому каркас, в котором подвал в областях стоит выше основной части, останется подвалом для программы чтения с экрана и первым окажется на экране – рассогласование, которое заметит только клавиатура. Правило прежнее: разметка должна читаться в осмысленном порядке сама по себе, а сетка отвечает за то, где элемент окажется.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>grid-template-areas</code></td><td>картинку каркаса из имён областей</td></tr>
    <tr><td><code>grid-area</code></td><td>область, которую занимает элемент</td></tr>
    <tr><td><code>[имя]</code> в описании дорожек</td><td>имя линии сетки</td></tr>
    <tr><td><code>grid-template</code></td><td>строки, колонки и области одной записью</td></tr>
    <tr><td><code>grid-auto-flow</code></td><td>направление авторазмещения и плотную укладку</td></tr>
    <tr><td><code>grid-auto-rows</code>, <code>grid-auto-columns</code></td><td>размер неявных дорожек</td></tr>
    <tr><td><code>min-block-size: 100dvb</code></td><td>страницу высотой не меньше окна</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Каркас – именами областей у контейнера, а не номерами линий у каждого элемента. Поля страницы и полосу набора – дорожками сетки, а не ограничением ширины и внешними отступами <code>auto</code>. Выход за полосу набора – областью <code>full</code>, а не отрицательными отступами. Остаток высоты окна – строке основной части через <code>1fr</code> вместе с <code>min-block-size</code>, а не фиксированной высотой подвала. Строки, которых заранее не знаешь, – авторазмещению, а их размер – свойству <code>grid-auto-rows</code>. Правильный порядок чтения – в разметке, а не в картинке областей.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>в строках <code>grid-template-areas</code> разное число ячеек, и объявление целиком недействительно;</li>
    <li>область получилась не прямоугольной, и сетка её не приняла;</li>
    <li>имя области упомянуто в разметке как класс, хотя связь задаёт только <code>grid-area</code>;</li>
    <li>вместо <code>min-block-size</code> задана жёсткая высота в размер окна, и длинное содержимое обрезано;</li>
    <li>высота окна задана в <code>vh</code>, и на телефоне часть страницы уходит под панели браузера;</li>
    <li>остаток высоты отдан не той строке, и подвал по-прежнему висит посреди окна;</li>
    <li>блок выпущен за полосу набора отрицательными отступами, хотя для этого есть область <code>full</code>;</li>
    <li>дорожки перечислены по блочной оси там, где строки создаёт авторазмещение;</li>
    <li>порядок областей расходится с порядком разметки, и обход с клавиатуры идёт вразрез с картинкой.</li>
  </ul>
</div>
`,

  task: [
    'Соберите каркас страницы на именованных областях, перенесите полосу набора в дорожки сетки и выпустите выделенный раздел за её пределы.',
    'Во вкладке `style.css` задайте странице сеточный каркас: объявите области для шапки, основной части и подвала картинкой из имён, свяжите с ними элементы через `grid-area`, отдайте остаток высоты окна строке основной части и задайте странице минимальную высоту в размер окна – тогда на короткой странице подвал не поднимется к тексту. Основной части задайте сетку из трёх колонок: крайние – поля страницы не меньше `--page-gutter`, средняя – колонка содержимого не шире `--page-measure`. Линиям дайте имена так, чтобы получились области `content` и `full`, а прежнее ограничение ширины и поля основной части снимите: теперь их задают дорожки. Содержимому задайте колонку содержимого общим правилом, а выделенному разделу – всю ширину. Проверка измеряет страницу при ширинах окна 1280 и 320.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'pageFrame',
      label: 'Каркас страницы собран на именованных областях, и остаток высоты окна отдан основной части',
      test: async c => {
        const m = await c.measure(1280);
        const body = m.doc.body;
        if (!body || !isGrid(m, body)) return false;
        if (areaRows(m, body).length < 3) return false;

        const { header, main, footer } = framePartsOf(m);
        if (!header || !main || !footer) return false;

        /* Части каркаса идут по порядку, каждая на всю ширину */
        const box = contentBox(m, body);
        const rects = [header, main, footer].map(el => el.getBoundingClientRect());
        for (const r of rects) if (Math.abs(r.width - box.width) > 2) return false;
        if (!(rects[0].bottom <= rects[1].top + 1 && rects[1].bottom <= rects[2].top + 1)) return false;

        /* Страница не короче окна */
        if (body.getBoundingClientRect().height < m.win.innerHeight - 1) return false;
        if (px(m.cs(body), 'min-height') < m.win.innerHeight - 1) return false;

        /* Остаток высоты забирает строка основной части */
        return hasFrRow(c);
      },
      where: c => cssLine(c, /grid-template-areas/i) ?? cssLine(c, /\bbody\b/) ?? lastLine(c),
      hints: [
        'Пока страница собрана потоком, её высота равна высоте содержимого. На короткой странице подвал поднимается к тексту и висит посреди окна, а под ним остаётся пустое место.',
        'Задайте телу страницы сеточный каркас: области для шапки, основной части и подвала картинкой из имён в `grid-template-areas`, связь элементов с областями через `grid-area`, строки `auto 1fr auto` и минимальную высоту страницы в размер окна. Берите `min-block-size`, а не `block-size`: жёсткая высота обрежет длинное содержимое. Проверка читает объявленные области, измеряет высоту страницы и ищет долю остатка в строках каркаса.',
        'Образец: `body { display: grid; grid-template-areas: "header" "main" "footer"; grid-template-rows: auto 1fr auto; min-block-size: 100dvb; }` и `main { grid-area: main; }`'
      ]
    },
    {
      id: 'contentGrid',
      label: 'Полосу набора задают дорожки сетки: колонка содержимого ограничена и стоит по центру',
      test: async c => {
        const m = await c.measure(1280);
        const main = m.q('main');
        if (!main || !isGrid(m, main)) return false;

        const box = contentBox(m, main);
        const wide = wideSection(m);
        const sections = contentSections(m, wide);
        if (!sections.length) return false;

        return sections.every(el => {
          const r = el.getBoundingClientRect();
          const lead = r.left - box.left;
          const tail = box.right - r.right;
          if (lead < 8 || tail < 8) return false;      /* поля есть с обеих сторон */
          if (Math.abs(lead - tail) > 2) return false; /* колонка по центру */
          return r.width <= box.width - 16;
        });
      },
      where: c => cssLine(c, /grid-template-columns/i) ?? cssLine(c, /\bmain\b/) ?? lastLine(c),
      hints: [
        'Сейчас полоса набора держится на ограничении ширины и внешних отступах `auto` у основной части. Пока блок стоит внутри этой полосы, выйти за её край он не может – только отрицательными отступами.',
        'Опишите основной части три колонки: крайние – поля страницы записью `minmax(--page-gutter, 1fr)`, средняя – колонка содержимого записью `minmax(0, --page-measure)`. Прежнее ограничение ширины и поля основной части при этом снимите, иначе поля сложатся. Содержимому задайте среднюю колонку общим правилом `main > *`. Проверка измеряет поля с обеих сторон раздела и сравнивает их между собой.',
        'Образец: `main { display: grid; grid-template-columns: [full-start] minmax(var(--page-gutter), 1fr) [content-start] minmax(0, var(--page-measure)) [content-end] minmax(var(--page-gutter), 1fr) [full-end]; max-inline-size: none; padding-inline: 0; }` и `main > * { grid-column: content; }`'
      ]
    },
    {
      id: 'fullBleed',
      label: 'Выделенный раздел выходит за полосу набора, от края до края основной части',
      test: async c => {
        const m = await c.measure(1280);
        const main = m.q('main');
        if (!main || !isGrid(m, main)) return false;

        const wide = wideSection(m);
        if (!wide) return false;
        const box = contentBox(m, main);
        const r = wide.getBoundingClientRect();
        if (Math.abs(r.width - box.width) > 2) return false;

        /* Он действительно шире колонки содержимого, и его текст
           не прилипает к краям окна */
        const sections = contentSections(m, wide);
        if (!sections.length) return false;
        const narrow = Math.max(...sections.map(el => el.getBoundingClientRect().width));
        if (r.width - narrow < 24) return false;
        const cs = m.cs(wide);
        return px(cs, 'padding-left') >= 8 && px(cs, 'padding-right') >= 8;
      },
      where: c => cssLine(c, /grid-column\s*:\s*full|full-start/i) ?? cssLine(c, /#signup/) ?? lastLine(c),
      hints: [
        'Выделенный раздел – призыв записаться – читается лучше, когда его фон идёт от края до края, а не обрывается по полосе набора. В прежней раскладке для этого пришлось бы задавать отрицательные отступы и следить, чтобы они совпали с полями.',
        'Задайте этому разделу область от первой линии до последней – ту, которой вы дали имя `full`, – и его собственные внутренние отступы: иначе на широком фоне текст прилипнет к краям окна. Проверка сравнивает ширину раздела с шириной основной части и с шириной остальных разделов.',
        'Образец: `#signup { grid-column: full; padding-block: var(--space-l); padding-inline: var(--page-gutter); background-color: var(--color-surface); }`'
      ]
    },
    {
      id: 'gutterFit',
      label: 'При ширине окна 320 поля страницы сохраняются, и содержимое не выходит за край',
      test: async c => {
        const m = await c.measure(320);
        const main = m.q('main');
        if (!main || !isGrid(m, main)) return false;
        if (main.scrollWidth - main.clientWidth > 1) return false;

        const box = contentBox(m, main);
        const wide = wideSection(m);
        const sections = contentSections(m, wide);
        if (!sections.length) return false;
        return sections.every(el => {
          const r = el.getBoundingClientRect();
          return r.left - box.left >= 8 && box.right - r.right >= 8 && r.width >= 100;
        });
      },
      where: c => cssLine(c, /minmax/i) ?? cssLine(c, /grid-template-columns/i) ?? lastLine(c),
      hints: [
        'В узком окне колонка содержимого должна занять почти всю ширину, но не прилипнуть к краям: поля нужны и там. Если крайние дорожки заданы долей без минимума, на телефоне они схлопнутся в ноль.',
        'Задайте крайним дорожкам минимум записью `minmax()`, а колонке содержимого – ноль в качестве минимума, чтобы она могла сжиматься. Проверка измеряет страницу при ширине окна 320 пикселей и сравнивает края разделов с границами основной части.',
        'Образец: `main { grid-template-columns: [full-start] minmax(var(--page-gutter), 1fr) [content-start] minmax(0, var(--page-measure)) [content-end] minmax(var(--page-gutter), 1fr) [full-end]; }`'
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
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(), gridRules(faqSel(c)));
    }
    return { html, css: stackCss(css, areaRules(wideSel(c))) };
  },

  quiz: [
    {
      q: 'Что будет, если в строках `grid-template-areas` разное число ячеек?',
      options: [
        'Объявление станет недействительным',
        'Короткие строки дополнятся пустыми ячейками',
        'Сетка возьмёт число ячеек по первой строке',
        'Лишние ячейки уйдут в неявные колонки'
      ],
      correct: 0,
      explain: 'Картинка областей должна быть прямоугольной, иначе браузер отбрасывает всё объявление целиком. Пустую ячейку обозначают точкой.'
    },
    {
      q: 'Откуда берётся область `content` при именах линий `content-start` и `content-end`?',
      options: [
        'Сетка создаёт её по именам линий',
        'Её нужно объявить в `grid-template-areas`',
        'Она появляется из класса в разметке',
        'Так называется средняя дорожка решётки'
      ],
      correct: 0,
      explain: 'Имена линий со словами `start` и `end` задают область с этим именем, поэтому `grid-column: content` работает без описания областей. Верно и обратное: имя области создаёт имена линий по её краям.'
    },
    {
      q: 'Какие дорожки называют неявными?',
      options: [
        'Созданные сеткой для лишних элементов',
        'Заданные записью `repeat(auto-fit, …)`',
        'Дорожки с размером `auto`',
        'Дорожки, не вошедшие в области'
      ],
      correct: 0,
      explain: 'Если элементов больше, чем ячеек в описанной решётке, сетка добавляет дорожки сама. Их размер задают свойства `grid-auto-rows` и `grid-auto-columns`.'
    },
    {
      q: 'Чем `min-block-size: 100dvb` лучше жёсткой высоты в размер окна?',
      options: [
        'Длинное содержимое не обрезается',
        'Подвал прижимается к нижнему краю',
        'Высота считается без панелей браузера',
        'Страница не получает прокрутку'
      ],
      correct: 0,
      explain: 'Минимальная высота только не даёт странице быть короче окна, а жёсткая высота обрезала бы содержимое, которое в окно не поместилось.'
    },
    {
      q: 'Что меняет значение `grid-auto-flow: dense`?',
      options: [
        'Оставленные дыры заполняются следующими элементами',
        'Элементы размещаются по колонкам, а не по строкам',
        'Неявные дорожки сжимаются по содержимому',
        'Промежутки между дорожками убираются'
      ],
      correct: 0,
      explain: 'Без этого значения сетка не возвращается назад и дыра остаётся. Платой за плотную укладку становится расхождение видимого порядка с порядком разметки.'
    }
  ],

  passScore: 0.8
};
