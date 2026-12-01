/* ==================================================================
   Шаг css-11 · Блочная модель и логические свойства
   Модуль «CSS: оформление». Продолжает оба файла шага css-10
   (starter: previous для HTML и CSS).

   Что делает студент:
   – объявляет в слое base на :root шкалу интервалов токенами в rem;
   – задаёт полосу набора: max-inline-size и margin-inline: auto
     у основной части страницы;
   – задаёт внутренние отступы шапки, основной части и подвала
     по обеим осям токенами шкалы;
   – разделяет соседние блоки в потоке блочным отступом;
   – оформляет вводный абзац акцентной рамкой по началу строки;
   – переписывает все физические размеры и отступы таблицы стилей
     логическими свойствами, в том числе в слое reset.

   Проверки читают разобранную таблицу стилей (какими свойствами и
   единицами записаны значения, какие токены объявлены и прочитаны)
   и итог в окне измерения: боковые зазоры полосы набора,
   вычисленные внутренние отступы частей страницы, расстояния между
   соседними блоками потока.

   Последняя проверка измеряет страницу дважды: при письме слева
   направо и при dir="rtl" (c.measure(1280, { dir: 'rtl' })).
   Рамка, записанная логическим свойством, в обоих измерениях
   остаётся со стороны начала строки; записанная через border-left –
   только слева, и в правом измерении обращается в ноль.

   Правильный вариант переписывает физические свойства студента
   логическими (toLogical) и дописывает правила шага; в запасной
   таблице стилей физических свойств уже нет.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import {
  linked, syntax, cssLine, htmlLine, lastLine, baseTokens, pick,
  addToHead, addClassToParagraph, STYLE_LINK
} from './shared.js';

/* ---------- Единицы и значения ---------- */

/* Число с единицей измерения в значении: перед числом не должно стоять
   буквы или точки, иначе «0.875rem» прочитается как «875rem». */
const unit = u => new RegExp(`(^|[^a-z0-9.])\\d*\\.?\\d+\\s*${u}\\b`, 'i');

const REM = unit('rem');

/* Значение с раскрытыми токенами: var() заменяется объявленным
   значением токена, не больше трёх уровней вложенности */
function expand(c, value) {
  let out = String(value ?? '');
  for (let i = 0; i < 3 && /var\(\s*--/.test(out); i++) {
    out = out.replace(/var\(\s*(--[\w-]+)[^)]*\)/g, (whole, name) => {
      const list = c.css.decls.filter(d => d.prop === name);
      return list.length ? list[list.length - 1].value : whole;
    });
  }
  return out;
}

/* Объявления перечисленных свойств, правило которых выбирает на
   отрисованной странице хотя бы один элемент под селектором target */
function declsHitting(c, m, props, target, valueTest) {
  return c.css.decls.filter(d => {
    if (!props.includes(d.prop.toLowerCase())) return false;
    if (valueTest && !valueTest(expand(c, d.value))) return false;
    return (d.rule?.selectors || []).some(s => pick(m, s).some(el => el.matches(target)));
  });
}

/* ---------- Физические и логические свойства ---------- */

/* Пары «физическое свойство – логический аналог» для текста,
   который идёт слева направо и сверху вниз */
const SIDES = [['top', 'block-start'], ['bottom', 'block-end'], ['left', 'inline-start'], ['right', 'inline-end']];

const LOGICAL_PAIRS = [
  ['width', 'inline-size'],
  ['height', 'block-size'],
  ['min-width', 'min-inline-size'],
  ['max-width', 'max-inline-size'],
  ['min-height', 'min-block-size'],
  ['max-height', 'max-block-size'],
  ...SIDES.flatMap(([p, l]) => [[`margin-${p}`, `margin-${l}`], [`padding-${p}`, `padding-${l}`]]),
  ...SIDES.flatMap(([p, l]) => ['', '-width', '-style', '-color'].map(s => [`border-${p}${s}`, `border-${l}${s}`]))
];

const PHYSICAL_NAMES = new Set(LOGICAL_PAIRS.map(([from]) => from));
const LOGICAL_NAMES = new Set([
  ...LOGICAL_PAIRS.map(([, to]) => to),
  'margin-inline', 'margin-block', 'padding-inline', 'padding-block',
  'border-inline', 'border-block', 'inset-inline', 'inset-block'
]);

const physicalDecls = c => c.css.decls.filter(d => PHYSICAL_NAMES.has(d.prop.trim().toLowerCase()));
const logicalDecls = c => c.css.decls.filter(d => LOGICAL_NAMES.has(d.prop.trim().toLowerCase()));

/* Переписать физические размеры и отступы логическими свойствами.
   Имя свойства стоит после открывающей скобки или точки с запятой и
   перед двоеточием, поэтому «max-width» не затрагивает «width»:
   перед ним стоит дефис, а не скобка. Длинные имена заменяются
   первыми. */
function toLogical(css) {
  let out = String(css ?? '');
  for (const [from, to] of [...LOGICAL_PAIRS].sort((a, b) => b[0].length - a[0].length)) {
    out = out.replace(new RegExp(`(^|[{;])(\\s*)${from}(\\s*:)`, 'gi'), (whole, pre, gap, post) => `${pre}${gap}${to}${post}`);
  }
  return out;
}

/* ---------- Токены интервалов ---------- */

/* Свойства, которыми задают расстояния: по ним видно, какие токены
   шкалы интервалов действительно прочитаны */
const SPACE_PROPS = [
  'margin', 'margin-inline', 'margin-block',
  'margin-inline-start', 'margin-inline-end', 'margin-block-start', 'margin-block-end',
  'padding', 'padding-inline', 'padding-block',
  'padding-inline-start', 'padding-inline-end', 'padding-block-start', 'padding-block-end',
  'gap', 'row-gap', 'column-gap'
];

const usedSpaceTokens = c => new Set(c.css.decls
  .filter(d => SPACE_PROPS.includes(d.prop.toLowerCase()))
  .flatMap(d => [...String(d.value).matchAll(/var\(\s*(--[\w-]+)/g)].map(x => x[1])));

/* ---------- Измерение ---------- */

const pageWidth = m => m.doc.documentElement.clientWidth || m.width;

/* Боковые зазоры блока: сколько свободного места осталось до краёв окна */
function sideGaps(m, sel) {
  const r = m.rect(sel);
  if (!r) return null;
  const page = pageWidth(m);
  return { start: r.left, end: page - r.right, width: r.width, page };
}

/* Вычисленные отступы и рамка элемента в пикселях */
function boxOf(m, sel) {
  const cs = m.cs(sel);
  if (!cs) return null;
  const px = name => parseFloat(cs.getPropertyValue(name)) || 0;
  return {
    padInlineStart: px('padding-inline-start'),
    padInlineEnd: px('padding-inline-end'),
    padBlockStart: px('padding-block-start'),
    padBlockEnd: px('padding-block-end'),
    borderInlineStart: px('border-inline-start-width'),
    borderStyle: (cs.getPropertyValue('border-inline-start-style') || '').trim()
  };
}

/* Расстояния между соседними блоками потока: внутри основной части
   и внутри каждого её раздела. Элементы без высоты пропускаются. */
const FLOW_BLOCKS = 'section, p, h2, h3, ul, ol, figure, blockquote, table, details, form';

function flowGaps(m) {
  const scope = m.q('main') || m.doc.body;
  const out = [];
  for (const parent of [scope, ...scope.querySelectorAll('section')]) {
    const kids = [...parent.children].filter(el => el.matches(FLOW_BLOCKS));
    for (let i = 1; i < kids.length; i++) {
      const a = kids[i - 1].getBoundingClientRect();
      const b = kids[i].getBoundingClientRect();
      if (a.height === 0 || b.height === 0) continue;
      out.push(b.top - a.bottom);
    }
  }
  return out;
}

/* ---------- Правильный вариант ---------- */

const SPACE_RULES = [
  '@layer base {',
  '  :root {',
  '    /* Шкала интервалов: один набор расстояний на весь проект.',
  '       Единица rem привязывает их к базовому кеглю страницы. */',
  '    --space-3xs: 0.25rem;',
  '    --space-2xs: 0.5rem;',
  '    --space-xs: 0.75rem;',
  '    --space-s: 1rem;',
  '    --space-m: 1.5rem;',
  '    --space-l: 2.5rem;',
  '    --space-xl: 4rem;',
  '',
  '    /* Полоса набора страницы и поля по краям окна */',
  '    --page-measure: 64rem;',
  '    --page-gutter: var(--space-m);',
  '  }',
  '',
  '  /* Полоса набора: ширина по направлению письма, свободное место',
  '     поровну с обеих сторон строки */',
  '  main {',
  '    max-inline-size: var(--page-measure);',
  '    margin-inline: auto;',
  '    padding-inline: var(--page-gutter);',
  '    padding-block: var(--space-l);',
  '  }',
  '',
  '  :where(header, footer) {',
  '    padding-inline: var(--page-gutter);',
  '    padding-block: var(--space-m);',
  '  }',
  '',
  '  /* Вертикальный ритм потока: интервал получает каждый сосед,',
  '     кроме первого, поэтому лишних отступов по краям не возникает */',
  '  :where(main, main section) > * + * {',
  '    margin-block-start: var(--space-s);',
  '  }',
  '',
  '  /* Разделы отделены сильнее, чем блоки внутри раздела */',
  '  main > section + section {',
  '    margin-block-start: var(--space-xl);',
  '  }',
  '',
  '  /* Подпись стоит ближе к своему изображению, чем к соседям */',
  '  figcaption {',
  '    margin-block-start: var(--space-2xs);',
  '  }',
  '}',
  '',
  '@layer components {',
  '  /* Вводный абзац: акцент по началу строки, а не слева.',
  '     При dir="rtl" рамка переходит на другую сторону сама. */',
  '  .lead {',
  '    padding-block: var(--space-s);',
  '    padding-inline: var(--space-m);',
  '    border-inline-start: var(--space-3xs) solid var(--color-accent);',
  '  }',
  '',
  '  .note {',
  '    padding-block: var(--space-2xs);',
  '    padding-inline: var(--space-s);',
  '  }',
  '}'
].join('\n');

/* ---------- Запасная таблица стилей ---------- */
/* Результат шага css-10: сброс, токены цвета, шрифта, кегля и
   интерлиньяжа, тёмная тема, мера строки, подключённые файлы
   шрифтов. Подставляется, если таблица стилей пустая или с
   синтаксическими ошибками. Размеры и отступы здесь уже записаны
   логическими свойствами. */

const CYRILLIC_RANGE = 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116';
const LATIN_RANGE = 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD';

function face(family, weight, file, range) {
  return [
    '@font-face {',
    `  font-family: "${family}";`,
    '  font-style: normal;',
    `  font-weight: ${weight};`,
    '  font-display: swap;',
    `  src: url(fonts/${file}) format("woff2");`,
    `  unicode-range: ${range};`,
    '}'
  ].join('\n');
}

const FONT_FACES = [
  '/* Шрифты проекта: одно правило на начертание и подмножество. */',
  '',
  face('PT Sans', 400, 'pt-sans-cyrillic-400-normal.woff2', CYRILLIC_RANGE),
  '',
  face('PT Sans', 400, 'pt-sans-latin-400-normal.woff2', LATIN_RANGE),
  '',
  face('PT Sans', 700, 'pt-sans-cyrillic-700-normal.woff2', CYRILLIC_RANGE),
  '',
  face('PT Sans', 700, 'pt-sans-latin-700-normal.woff2', LATIN_RANGE),
  '',
  face('Oswald', 700, 'oswald-cyrillic-700-normal.woff2', CYRILLIC_RANGE),
  '',
  face('Oswald', 700, 'oswald-latin-700-normal.woff2', LATIN_RANGE)
].join('\n');

function baseCss(title) {
  return `/* ${title} – основная таблица стилей */

@layer reset, base, components;

${FONT_FACES}

@layer reset {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  body {
    margin: 0;
  }

  :where(h1, h2, h3, h4, p, ul, ol, figure, blockquote) {
    margin-block: 0;
  }

  :where(img, video, iframe) {
    display: block;
    max-inline-size: 100%;
  }

  :where(input, button, textarea, select) {
    font: inherit;
  }
}

@layer base {
  :root {
    color-scheme: light dark;

    --color-bg: #FBFBFD;
    --color-text: #14161E;
    --color-accent: #1A40E7;
    --color-surface: #E7EAFD;
    --color-note: #8A1C1C;
    --color-footer-bg: #14161E;
    --color-footer-text: #F3F5FE;

    /* Шрифтовые стеки проекта: роль, а не название шрифта */
    --font-base: "PT Sans", Arial, sans-serif;
    --font-display: "Oswald", "PT Sans", Arial, sans-serif;

    /* Шкала кеглей: базовый размер и ступени с коэффициентом 1,25 */
    --text-base: 1rem;
    --text-md: calc(var(--text-base) * 1.25);
    --text-lg: calc(var(--text-md) * 1.25);
    --text-xl: calc(var(--text-lg) * 1.25);

    /* Интерлиньяж числом без единицы: потомки считают его от своего кегля */
    --leading-text: 1.55;
    --leading-tight: 1.15;

    /* Мера строки: столько знаков в строке читается без усилий */
    --measure: 68ch;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --color-bg: #14161E;
      --color-text: #F3F5FE;
      --color-accent: #A9BCFF;
      --color-surface: #1E2233;
      --color-note: #FFB4A9;
      --color-footer-bg: #0B0C12;
      --color-footer-text: #F3F5FE;
    }
  }

  body {
    color: var(--color-text);
    background-color: var(--color-bg);
    font-family: var(--font-base);
    font-size: var(--text-base);
    line-height: var(--leading-text);
  }

  /* Заголовки верхних уровней набраны акцентным шрифтом */
  :where(h1, h2) {
    font-family: var(--font-display);
  }

  /* Заголовки набраны плотнее текста и переносятся по смыслу */
  :where(h1, h2, h3) {
    line-height: var(--leading-tight);
    text-wrap: balance;
  }

  h1 {
    font-size: var(--text-xl);
  }

  h2 {
    font-size: var(--text-lg);
  }

  h3 {
    font-size: var(--text-md);
  }

  /* Мера строки ограничивает абзац, а не всю страницу */
  p {
    max-inline-size: var(--measure);
  }

  :where(ul, ol) {
    padding-inline-start: 1.5em;
  }

  /* Прописные без разрядки читаются хуже: интервал задан в em */
  figcaption {
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  /* Служебный текст мельче основного: em считается от кегля родителя */
  footer {
    font-size: 0.875em;
  }
}

@layer components {
  h1 {
    color: var(--color-accent);
  }

  main a {
    color: var(--color-accent);
  }

  header {
    background-image: linear-gradient(to bottom, var(--color-surface), var(--color-bg));
  }

  .lead {
    background-color: var(--color-surface);
  }

  .note {
    color: var(--color-note);
    background-color: color-mix(in oklab, var(--color-note) 8%, transparent);
  }

  footer {
    color: var(--color-footer-text);
    background-color: var(--color-footer-bg);
  }

  footer a {
    color: currentColor;
  }
}
`;
}

export default {
  title: 'Блочная модель и логические свойства',
  files: ['html', 'css'],

  theory: `
<h2>Блочная модель и логические свойства</h2>
<p class="lead">До этого шага страница оформлялась: цвет, шрифт, кегль, интерлиньяж. Теперь она собирается в пространстве. Каждый элемент занимает прямоугольную область, и размер этой области складывается по правилам блочной модели. Свойства, которые ею управляют, записывают логическими именами: не «слева» и «сверху», а «по началу строки» и «по направлению блоков».</p>

<h3>Четыре области блока</h3>
<p>Любой элемент браузер отрисовывает как четыре вложенные области.</p>
<ul class="parts">
  <li><code class="parts__tag">content</code>Содержимое: текст, изображение, вложенные элементы. Его размер задают свойства размеров.</li>
  <li><code class="parts__tag">padding</code>Внутренний отступ: расстояние от содержимого до рамки. Залит фоном элемента, отрицательным не бывает.</li>
  <li><code class="parts__tag">border</code>Рамка: линия по краю элемента. Занимает место в раскладке и рисуется поверх фона.</li>
  <li><code class="parts__tag">margin</code>Внешний отступ: расстояние до соседей. Прозрачен, фоном не заливается, может быть отрицательным.</li>
</ul>
<p>Разница между внутренним и внешним отступом видна на элементе с фоном: <code>padding</code> увеличивает залитую область, <code>margin</code> отодвигает блок от соседей, оставляя между ними пустое место. Отсюда рабочее правило: расстояние внутри элемента – <code>padding</code>, расстояние между элементами – <code>margin</code>.</p>

<h3>Как складывается размер</h3>
<p>По умолчанию заданный размер относится только к содержимому: при <code>box-sizing: content-box</code> блок с шириной 300 px, внутренним отступом 20 px и рамкой 2 px занимает 344 px. Объявление <code>box-sizing: border-box</code> из слоя <code>reset</code> включает отступы и рамку в заданный размер, и такой блок остаётся шириной 300 px. Внешние отступы в размер не входят никогда: они лежат за границей элемента.</p>
<pre><code>/* при border-box из сброса */
.card {
  inline-size: 300px;        /* всего 300px вместе с отступами и рамкой */
  padding-inline: 20px;      /* содержимому остаётся 258px */
  border: 1px solid;
}</code></pre>

<h3>Две оси вместо четырёх сторон</h3>
<p>Физические свойства <code>width</code>, <code>margin-left</code>, <code>padding-top</code> описывают экран: горизонталь и вертикаль. Логические описывают текст. Ось <strong>inline</strong> идёт по направлению строки, ось <strong>block</strong> – по направлению, в котором строки и блоки следуют друг за другом. В русском и английском наборе inline направлена слева направо, block – сверху вниз; в арабском и иврите inline разворачивается справа налево, в вертикальном японском наборе оси меняются местами.</p>
<p>Поэтому у логических свойств нет «лево» и «право»: есть <code>start</code> – начало строки, и <code>end</code> – её конец. Физическую сторону браузер подставляет сам, по свойствам <code>direction</code> и <code>writing-mode</code>, а их значение он берёт из атрибутов разметки <code>lang</code> и <code>dir</code>.</p>
<pre><code>.lead {
  border-inline-start: 4px solid var(--color-accent);  /* по началу строки */
  border-left: 4px solid var(--color-accent);          /* всегда слева */
}</code></pre>
<p>Для сайта, который может понадобиться на нескольких языках, разница не теоретическая: страница на логических свойствах переворачивается целиком, стоит задать <code>dir="rtl"</code>, и переписывать таблицу стилей не нужно. В песочнице направление письма переключается в настройках показа – на этом шаге проверяется и такое измерение.</p>

<table class="rubric">
  <caption>Физические свойства и их логические аналоги</caption>
  <thead>
    <tr><th scope="col">Физическое</th><th scope="col">Логическое</th></tr>
  </thead>
  <tbody>
    <tr><td><code>width</code>, <code>max-width</code></td><td><code>inline-size</code>, <code>max-inline-size</code></td></tr>
    <tr><td><code>height</code>, <code>min-height</code></td><td><code>block-size</code>, <code>min-block-size</code></td></tr>
    <tr><td><code>margin-top</code>, <code>margin-bottom</code></td><td><code>margin-block-start</code>, <code>margin-block-end</code></td></tr>
    <tr><td><code>margin-left</code>, <code>margin-right</code></td><td><code>margin-inline-start</code>, <code>margin-inline-end</code></td></tr>
    <tr><td><code>padding-left</code>, <code>padding-right</code></td><td><code>padding-inline-start</code>, <code>padding-inline-end</code></td></tr>
    <tr><td><code>border-left</code>, <code>border-top</code></td><td><code>border-inline-start</code>, <code>border-block-start</code></td></tr>
    <tr><td><code>text-align: left</code></td><td><code>text-align: start</code></td></tr>
    <tr><td><code>top</code>, <code>left</code></td><td><code>inset-block-start</code>, <code>inset-inline-start</code></td></tr>
  </tbody>
</table>

<h3>Запись по осям</h3>
<p>У каждой оси есть собственное сокращение. Одно значение задаёт обе стороны оси, два значения – сначала <code>start</code>, затем <code>end</code>.</p>
<pre><code>main {
  padding-inline: 1.5rem;         /* с двух сторон строки */
  padding-block: 2.5rem 4rem;     /* сверху 2.5rem, снизу 4rem */
}</code></pre>
<p>Сокращение <code>padding: 1rem 2rem</code> тоже работает, но порядок сторон в нём физический и читается хуже: четыре значения приходится держать в голове по кругу. В проекте, рассчитанном на несколько языков, пишут по осям.</p>

<h3>Размеры</h3>
<p>Блочному элементу размер по инлайн-оси задают редко: по умолчанию он занимает всё доступное место, и это чаще всего то, что нужно. Ограничивают, как правило, максимум – <code>max-inline-size</code>. Проценты в размерах считаются от размера родителя, а <code>auto</code> означает «столько, сколько даёт раскладка».</p>
<p>Жёстко заданная высота – частая причина обрезанного текста: содержимое не влезает в заданный <code>block-size</code> и выходит за край. Вместо неё задают <code>min-block-size</code>: блок не ниже заданного, но растёт вместе с содержимым. Ключевые слова <code>min-content</code>, <code>max-content</code> и <code>fit-content</code> отдают размер содержимому: <code>inline-size: fit-content</code> сжимает блок до ширины его содержимого. Пропорции блока задаёт свойство <code>aspect-ratio</code>.</p>

<h3>Центрирование блока</h3>
<p>Блок с ограниченной инлайн-шириной прижат к началу строки. Чтобы он встал посередине, оба внешних отступа по этой оси делают автоматическими: браузер поделит свободное место пополам.</p>
<pre><code>main {
  max-inline-size: 64rem;
  margin-inline: auto;
  padding-inline: 1.5rem;
}</code></pre>
<p>Так задают полосу набора страницы: содержимое не растягивается на всю ширину монитора, а внутренние отступы не дают тексту прилипнуть к краю окна на узком экране. В блочной оси <code>auto</code> свободное место не делит, поэтому вертикальное центрирование решают раскладки Flexbox и Grid.</p>
<p>Шапка и подвал с собственным фоном тянутся во всю ширину окна, поэтому полосу набора им задают отдельно, и их содержимое не встаёт по той же вертикали, что текст основной части. Приём, который выравнивает его без дополнительной обёртки в разметке, разбирается в шаге «Grid: области и авторазмещение».</p>

<h3>Схлопывание внешних отступов</h3>
<p>Внешние отступы соседей по блочной оси не складываются, а схлопываются: остаётся больший из двух. Абзац с <code>margin-block-end: 2rem</code> и следующий за ним заголовок с <code>margin-block-start: 1rem</code> дадут расстояние 2rem, а не 3rem. По инлайн-оси схлопывания нет: там отступы складываются.</p>
<p>Схлопывается и отступ первого потомка с отступом родителя: заданный заголовку <code>margin-block-start</code> выносит вниз весь родительский блок вместе с его фоном. Схлопывание прекращают рамка, внутренний отступ или новый контекст форматирования – <code>display: flow-root</code>, <code>flex</code>, <code>grid</code>.</p>

<h3>Вертикальный ритм потока</h3>
<p>После сброса стилей у абзацев и заголовков внешних отступов нет, и текст идёт сплошняком. Задавать отступ каждому элементу неудобно: приходится помнить про схлопывание и про лишние отступы по краям блока. Поэтому отступ задают не элементу, а промежутку между соседями.</p>
<pre><code>:where(main, main section) > * + * {
  margin-block-start: var(--space-s);
}</code></pre>
<p>Селектор <code>* + *</code> выбирает каждый элемент, у которого есть предыдущий сосед, то есть все, кроме первого. Отступ задан с одной стороны, поэтому схлопывание ни на что не влияет, а у первого и последнего блока лишних отступов не возникает. Комбинатор <code>></code> ограничивает правило прямыми потомками: иначе отступ достанется и пунктам списка. В Flexbox и Grid ту же задачу решает свойство <code>gap</code>.</p>

<h3>Шкала интервалов</h3>
<p>Расстояния выбирают не на глаз: вместе с палитрой, шкалой кеглей и интерлиньяжем они составляют визуальный язык проекта и объявляются токенами. Единица <code>rem</code> привязывает интервалы к базовому кеглю: посетитель увеличил размер шрифта в браузере – вместе с текстом увеличились и расстояния.</p>
<pre><code>:root {
  --space-2xs: 0.5rem;
  --space-s: 1rem;
  --space-m: 1.5rem;
  --space-l: 2.5rem;
  --space-xl: 4rem;
}</code></pre>
<p>Внутри компонента уместна и единица <code>em</code>, когда отступ должен следовать за кеглем самого элемента: кнопка с <code>padding-block: 0.6em</code> сохранит пропорции и в мелком, и в крупном варианте.</p>
<p>Близость – инструмент смысла: элементы, стоящие рядом, читаются как одна группа. Поэтому между разделами интервал крупнее, чем между абзацами внутри раздела, а подпись стоит ближе к своему изображению, чем к следующему абзацу. Шкала нужна именно для этого: она даёт различимые ступени вместо случайных значений в 11, 13 и 14 пикселей.</p>

<h3>Рамка и обводка</h3>
<p>Рамку задают три составляющие – толщина, рисунок и цвет, – и пишут их обычно одним сокращением: <code>border: 1px solid var(--color-accent)</code>. Без рисунка рамки не будет: <code>border-style</code> по умолчанию равен <code>none</code>. Отдельную сторону задают логическим свойством <code>border-inline-start</code> или <code>border-block-end</code>.</p>
<p>Обводка <code>outline</code> рисуется поверх содержимого и места в раскладке не занимает, а <code>outline-offset</code> отодвигает её от края. Поэтому фокус отмечают обводкой: она появляется и исчезает, ничего не сдвигая, тогда как появление рамки сместило бы соседние элементы. Состояния интерактивных элементов разбираются в шаге «Состояния интерактивных элементов», скругление и тени – в шаге «Декоративные эффекты».</p>

<h3>Переполнение</h3>
<p>Содержимое, которое не поместилось в заданный размер, по умолчанию видно за границами блока. Поведение меняет свойство <code>overflow</code>: <code>hidden</code> обрезает содержимое, <code>auto</code> добавляет прокрутку только при необходимости, <code>scroll</code> – всегда, <code>clip</code> обрезает без возможности прокрутки. Отдельные оси задают свойства <code>overflow-inline</code> и <code>overflow-block</code>.</p>
<p>Горизонтальная прокрутка всей страницы – почти всегда ошибка, и причина её не в <code>overflow</code>, а в блоке, который шире окна: длинное слово, широкая таблица, изображение с заданным размером. Лечат причину, а не следствие: <code>overflow: hidden</code> на <code>body</code> прячет проблему и ломает прокрутку.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>box-sizing</code></td><td>что входит в заданный размер</td></tr>
    <tr><td><code>inline-size</code>, <code>block-size</code></td><td>размер по оси строки и по оси блоков</td></tr>
    <tr><td><code>min-</code> и <code>max-</code> размеры</td><td>границы, в которых блок меняется</td></tr>
    <tr><td><code>padding-inline</code>, <code>padding-block</code></td><td>внутренние отступы по осям</td></tr>
    <tr><td><code>margin-inline</code>, <code>margin-block</code></td><td>внешние отступы по осям</td></tr>
    <tr><td><code>margin-inline: auto</code></td><td>центрирование блока в строке</td></tr>
    <tr><td><code>border</code>, <code>border-inline-start</code></td><td>рамку целиком и отдельную сторону</td></tr>
    <tr><td><code>outline</code>, <code>outline-offset</code></td><td>обводку, не занимающую места</td></tr>
    <tr><td><code>overflow</code></td><td>поведение не поместившегося содержимого</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Полосу набора – основной части страницы: <code>max-inline-size</code> и <code>margin-inline: auto</code>. Поля по краям окна – внутренним отступом <code>padding-inline</code>, чтобы текст не прилипал к краю на узком экране. Вертикальный ритм – промежуткам между соседями через <code>> * + *</code>, а не каждому элементу. Расстояния – токенами шкалы в <code>rem</code>. Размеры и отступы – логическими свойствами; физические остаются для случаев, где сторона действительно привязана к экрану.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>внешний отступ задан там, где нужен внутренний: фон элемента не доходит до текста;</li>
    <li>полоса набора не ограничена, и строка растягивается на всю ширину монитора;</li>
    <li>блок ограничен по ширине, но не центрирован, и страница смещена к началу строки;</li>
    <li>поля по краям окна отсутствуют, и на узком экране текст прилипает к краю;</li>
    <li>расстояния назначены на глаз, без шкалы: рядом стоят 11, 13 и 14 пикселей;</li>
    <li>интервал между разделами такой же, как между абзацами, и структура не читается;</li>
    <li>отступы ожидают сложения, а они схлопнулись;</li>
    <li>задана жёсткая высота, и содержимое обрезано или выходит за край;</li>
    <li>отступы записаны физическими свойствами, и при <code>dir="rtl"</code> страница рассыпается;</li>
    <li>горизонтальная прокрутка спрятана через <code>overflow: hidden</code> вместо исправления причины.</li>
  </ul>
</div>
`,

  task: [
    'Соберите пространство страницы: шкала интервалов в токенах, полоса набора, внутренние отступы и вертикальный ритм – логическими свойствами.',
    'Во вкладке `style.css` объявите в слое `base` у `:root` шкалу интервалов: не меньше трёх токенов в единицах `rem` с разными значениями. Задайте полосу набора: основной части `main` – ограничение `max-inline-size` и автоматические боковые отступы `margin-inline: auto`. Шапке, основной части и подвалу задайте внутренние отступы по обеим осям, `padding-inline` и `padding-block`, значениями из шкалы. Разделите соседние блоки потока блочным отступом `margin-block-start`, например селектором `> * + *`, чтобы ни один блок не стоял вплотную к соседу. Вводному абзацу `.lead` задайте внутренние отступы и акцентную рамку по началу строки `border-inline-start`. Все размеры и отступы в таблице стилей запишите логическими свойствами: физических `width`, `height`, `margin-left`, `padding-top`, `border-left` и подобных остаться не должно, в том числе в слое `reset`.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'spaceTokens',
      label: 'В слое `base` у `:root` объявлена шкала интервалов: не меньше трёх токенов в `rem`',
      test: c => {
        const used = usedSpaceTokens(c);
        const tokens = baseTokens(c).filter(d => used.has(d.prop));
        if (tokens.length < 3) return false;
        if (!tokens.every(d => REM.test(expand(c, d.value)))) return false;
        return new Set(tokens.map(d => expand(c, d.value).trim())).size >= 3;
      },
      where: c => cssLine(c, /--space|--gutter|--gap/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Расстояния – такое же решение проекта, как палитра, шкала кеглей и интерлиньяж, поэтому их значения объявляют токенами на `:root` в слое `base`. Шкала даёт различимые ступени вместо случайных значений, выбранных на глаз.',
        'Нужны не меньше трёх токенов с разными значениями в единицах `rem`, прочитанных в отступах через `var()`. Единица `rem` привязывает интервалы к базовому кеглю страницы: вырастет текст – вырастут и расстояния.',
        'Образец: `:root { --space-s: 1rem; --space-m: 1.5rem; --space-l: 2.5rem; --space-xl: 4rem; }`'
      ]
    },
    {
      id: 'pageFrame',
      label: 'Полоса набора задана: `main` ограничен по инлайн-оси и центрирован автоматическими отступами',
      test: async c => {
        const m = await c.measure(1280);
        const sel = ['main', 'body > .wrapper', 'body > .container'].find(s => m.q(s));
        if (!sel) return false;
        const limited = declsHitting(c, m, ['max-inline-size', 'inline-size'], sel,
          v => !/^\s*(?:100%|100vw|none|auto|inherit)\s*$/i.test(v));
        const centered = declsHitting(c, m, ['margin', 'margin-inline', 'margin-inline-start', 'margin-inline-end'], sel,
          v => /\bauto\b/i.test(v));
        if (!limited.length || !centered.length) return false;
        const g = sideGaps(m, sel);
        if (!g) return false;
        return g.width > 320 && g.width <= g.page - 48 && g.start > 8 && Math.abs(g.start - g.end) <= 2;
      },
      where: c => cssLine(c, /--page-measure|max-inline-size/i) ?? cssLine(c, /\bmain\s*\{/) ?? lastLine(c),
      hints: [
        'Строка во всю ширину монитора не читается, а содержимое, прижатое к началу строки, выглядит незаконченным. Основную часть страницы ограничивают по ширине и ставят посередине.',
        'Задайте `main` ограничение `max-inline-size` – в `rem`, `ch` или `px`, но не в процентах, – и автоматические боковые отступы `margin-inline: auto`: браузер поделит свободное место пополам.',
        'Образец: `main { max-inline-size: 64rem; margin-inline: auto; }`'
      ]
    },
    {
      id: 'innerSpace',
      label: 'У шапки, основной части и подвала есть внутренние отступы по обеим осям, заданные токенами',
      test: async c => {
        const m = await c.measure(1280);
        const props = ['padding', 'padding-inline', 'padding-block',
          'padding-inline-start', 'padding-inline-end', 'padding-block-start', 'padding-block-end'];
        const hits = declsHitting(c, m, props, 'main, header, footer', v => /\d/.test(v));
        if (!hits.length) return false;
        if (!hits.some(d => /var\(\s*--/.test(d.value))) return false;
        const parts = ['main', 'header', 'footer'].filter(s => m.q(s));
        if (!parts.length) return false;
        return parts.every(s => {
          const box = boxOf(m, s);
          return Boolean(box) && box.padInlineStart > 0 && box.padInlineEnd > 0 &&
            box.padBlockStart > 0 && box.padBlockEnd > 0;
        });
      },
      where: c => cssLine(c, /padding-inline|padding-block/i) ?? cssLine(c, /\bheader\b/) ?? lastLine(c),
      hints: [
        'Поля по краям окна задают внутренним отступом частей страницы: без них на узком экране текст прилипает к краю, а фон шапки и подвала сжимается до высоты строки.',
        'Шапке, основной части и подвалу задайте `padding-inline` и `padding-block`, прочитав значения из токенов шкалы. Отступы нужны по обеим осям: инлайн-отступ отводит текст от края окна, блочный даёт фону вертикальный воздух.',
        'Образец: `main { padding-inline: var(--space-m); padding-block: var(--space-l); }` и `:where(header, footer) { padding-inline: var(--space-m); padding-block: var(--space-m); }`'
      ]
    },
    {
      id: 'flowRhythm',
      label: 'Соседние блоки потока разделены блочным отступом из шкалы',
      test: async c => {
        const declared = c.css.decls.filter(d =>
          /^margin(-block(-start|-end)?)?$/i.test(d.prop.trim()) && /var\(\s*--/.test(d.value));
        if (!declared.length) return false;
        const m = await c.measure(1280);
        const gaps = flowGaps(m);
        if (gaps.length < 3) return false;
        return gaps.every(g => g >= 6);
      },
      where: c => cssLine(c, /\*\s*\+\s*\*/) ?? cssLine(c, /margin-block/i) ?? lastLine(c),
      hints: [
        'После сброса стилей у абзацев и заголовков внешних отступов нет, и текст идёт сплошняком. Нужен вертикальный ритм: расстояние между соседними блоками внутри разделов и между самими разделами.',
        'Отступ удобнее задавать не элементу, а промежутку: селектор `> * + *` выбирает каждый блок, у которого есть предыдущий сосед. Значение берут из шкалы, свойство – `margin-block-start`; при отступе с одной стороны схлопывание ни на что не влияет.',
        'Образец: `:where(main, main section) > * + * { margin-block-start: var(--space-s); }` и более крупный интервал между разделами: `main > section + section { margin-block-start: var(--space-xl); }`'
      ]
    },
    {
      id: 'accentCard',
      label: 'У вводного абзаца `.lead` есть внутренние отступы и акцентная рамка по началу строки',
      test: async c => {
        const ltr = await c.measure(1280);
        const sel = ltr.q('main p.lead') ? 'main p.lead' : (ltr.q('.lead') ? '.lead' : null);
        if (!sel) return false;
        const a = boxOf(ltr, sel);
        if (!a || a.borderInlineStart < 2 || /^(none|hidden)$/i.test(a.borderStyle)) return false;
        if (a.padInlineStart <= 0 || a.padBlockStart <= 0) return false;
        const rtl = await c.measure(1280, { dir: 'rtl' });
        const b = boxOf(rtl, sel);
        if (!b) return false;
        return Math.abs(b.borderInlineStart - a.borderInlineStart) < 0.5 &&
          Math.abs(b.padInlineStart - a.padInlineStart) < 0.5;
      },
      where: c => (c.html.q('.lead') ? null : htmlLine(c, /<main\b/i)) ??
        cssLine(c, /border-inline-start|border-left/i) ?? cssLine(c, /\.lead(?![-\w])/) ?? lastLine(c),
      hints: [
        'Фон вводного абзаца появился в шаге про цвет, но прилегает к тексту вплотную. Внутренние отступы отводят текст от края залитой области, а рамка с одной стороны отмечает абзац как вводный.',
        'Задайте `.lead` внутренние отступы токенами и рамку логическим свойством `border-inline-start`: толщина, рисунок, цвет. Проверка измеряет страницу и при письме справа налево – рамка, записанная через `border-left`, останется слева и требование не выполнит. Если класса `lead` в разметке нет, добавьте его первому абзацу внутри `main`.',
        'Образец: `.lead { padding-block: var(--space-s); padding-inline: var(--space-m); border-inline-start: 4px solid var(--color-accent); }`'
      ]
    },
    {
      id: 'logicalOnly',
      label: 'Размеры и отступы записаны логическими свойствами, физических в таблице стилей нет',
      test: c => physicalDecls(c).length === 0 && logicalDecls(c).length > 0,
      where: c => {
        const bad = physicalDecls(c)[0];
        return bad ? { file: 'css', line: bad.line } : lastLine(c);
      },
      hints: [
        'Логические свойства описывают не экран, а текст: ось строки и ось блоков. Страница, написанная ими, переворачивается целиком по атрибуту `dir`, и таблицу стилей переписывать не нужно.',
        'Замените физические свойства логическими по таблице соответствий: `max-width` на `max-inline-size`, `margin-top` и `margin-bottom` на `margin-block-start` и `margin-block-end`, `padding-left` на `padding-inline-start`, `border-left` на `border-inline-start`. Проверьте и слой `reset`: ограничение ширины изображений там тоже записывают логическим свойством.',
        'Образец: `:where(img, video, iframe) { display: block; max-inline-size: 100%; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    if (!c.html.q('.lead')) {
      const target = c.html.q('main p') || c.html.q('p');
      if (target) html = addClassToParagraph(html, [...c.html.doc.querySelectorAll('p')].indexOf(target), 'lead');
    }

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    css = toLogical(css);
    css = `${css.replace(/\s*$/, '')}\n\n${SPACE_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Какое расстояние задаёт свойство `margin`?',
      options: [
        'Расстояние до соседних элементов',
        'Расстояние от содержимого до рамки',
        'Расстояние между строками в абзаце',
        'Размер содержимого вместе с рамкой'
      ],
      correct: 0,
      explain: 'Внешний отступ лежит за границей элемента, прозрачен и фоном не заливается. Расстояние внутри элемента, от содержимого до рамки, задаёт `padding`.'
    },
    {
      q: 'Что входит в заданный размер при `box-sizing: border-box`?',
      options: [
        'Содержимое, внутренние отступы и рамка',
        'Только содержимое элемента',
        'Содержимое вместе с внешними отступами',
        'Содержимое, рамка и внешние отступы'
      ],
      correct: 0,
      explain: 'Блок с размером 300 px остаётся 300 px, а содержимому достаётся то, что осталось после отступов и рамки. Внешние отступы в размер не входят ни при одном значении свойства.'
    },
    {
      q: 'Какие отступы задаёт `padding-inline` в русском тексте?',
      options: [
        'Слева и справа',
        'Сверху и снизу',
        'Только от начала строки',
        'Со всех четырёх сторон'
      ],
      correct: 0,
      explain: 'Ось inline идёт по направлению строки, поэтому в тексте слева направо это боковые отступы. В арабском наборе те же стороны меняются местами, а правило остаётся прежним.'
    },
    {
      q: 'Абзац с `margin-block-end: 2rem` стоит перед заголовком с `margin-block-start: 1rem`. Какое расстояние между ними?',
      options: ['2rem', '3rem', '1rem', '1.5rem'],
      correct: 0,
      explain: 'Внешние отступы соседей по блочной оси схлопываются: остаётся больший из двух. Поэтому отступ удобнее задавать с одной стороны, промежутку между соседями.'
    },
    {
      q: 'Зачем блоку с ограниченной шириной задают `margin-inline: auto`?',
      options: [
        'Браузер поделит свободное место пополам',
        'Браузер растянет блок на всю ширину окна',
        'Внешние отступы перестанут схлопываться',
        'Внутренние отступы войдут в заданный размер'
      ],
      correct: 0,
      explain: 'Автоматические отступы по обеим сторонам оси ставят блок посередине – так задают полосу набора страницы. В блочной оси значение `auto` свободное место не делит.'
    }
  ],

  passScore: 0.8
};
