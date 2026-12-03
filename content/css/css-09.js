/* ==================================================================
   Шаг css-09 · Размер и единицы
   Модуль «CSS: оформление». Продолжает оба файла шага css-08
   (starter: previous для HTML и CSS).

   Что делает студент:
   – объявляет в слое base на :root шкалу кеглей: базовый размер
     в rem и ступени, вычисленные через calc() от предыдущей;
   – применяет ступени: body – базовый размер, h1, h2, h3 – три
     разные ступени по убыванию;
   – задаёт кегль подвала в em, то есть относительно кегля родителя;
   – не переопределяет кегль корня и не задаёт размеры в px.

   Проверки читают разобранную таблицу стилей (какими единицами
   записаны значения, какие токены объявлены и прочитаны) и итог
   в окне измерения: вычисленные кегли абзаца, заголовков и подвала.
   Корневой кегль в окне измерения равен 16px, поэтому проверка
   «кегль корня не переопределён» сравнивает вычисленное значение
   с этой величиной.

   Помощники lastLine, isRootRule, baseTokens и stripDecls живут
   в shared.js: они нужны уже третьему шагу подряд.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import {
  linked, syntax, cssLine, lastLine, isRootRule, baseTokens,
  stripDecls, addToHead, STYLE_LINK
} from './shared.js';

/* ---------- Единицы ---------- */

/* Число с единицей измерения в значении: перед числом не должно стоять
   буквы или точки, иначе «0.875rem» прочитается как «875rem». */
const unit = u => new RegExp(`(^|[^a-z0-9.])\\d*\\.?\\d+\\s*${u}\\b`, 'i');

const ABSOLUTE = unit('(?:px|pt|pc|cm|mm|in|q)');
const REM = unit('rem');
const EM = unit('em');

const sizeDecls = c => c.css.decls.filter(d => d.prop.toLowerCase() === 'font-size');

/* Имя токена, который читает значение */
const tokenName = value => (String(value).match(/var\(\s*(--[\w-]+)/) || [])[1] || null;

/* Объявления кегля через токен в правилах, селектор которых подходит под re */
const sizeVarFor = (c, re) => sizeDecls(c).filter(d =>
  /var\(\s*--/.test(d.value) && (d.rule?.selectors || []).some(s => re.test(s)));

/* Имена токенов, прочитанных в объявлениях кегля */
const usedSizeTokens = c => new Set(sizeDecls(c).map(d => tokenName(d.value)).filter(Boolean));

/* Объявления токенов, от которых зависят перечисленные имена:
   сами токены и те, что они читают через var() */
function tokenClosure(c, names) {
  const all = c.css.decls.filter(d => d.prop.startsWith('--'));
  const seen = new Map();
  const queue = [...names];
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    const list = all.filter(d => d.prop === name);
    seen.set(name, list);
    for (const d of list) {
      for (const m of String(d.value).matchAll(/var\(\s*(--[\w-]+)/g)) queue.push(m[1]);
    }
  }
  return [...seen.values()].flat();
}

/* Кегль корня переопределён чем-то, кроме записи «как у браузера» */
const KEEPS_ROOT = /^(100%|1rem|1em|medium|unset|initial|revert)$/i;

/* Вычисленный кегль элемента в пикселях */
function sizeOf(m, sel) {
  const el = m.q(sel);
  const cs = el && m.cs(el);
  const px = cs ? parseFloat(cs.fontSize) : NaN;
  return Number.isFinite(px) && px > 0 ? px : null;
}

/* ---------- Правильный вариант ---------- */

const SIZE_RULES = [
  '@layer base {',
  '  :root {',
  '    /* Шкала кеглей: базовый размер и ступени с коэффициентом 1,25 */',
  '    --text-base: 1rem;',
  '    --text-md: calc(var(--text-base) * 1.25);',
  '    --text-lg: calc(var(--text-md) * 1.25);',
  '    --text-xl: calc(var(--text-lg) * 1.25);',
  '  }',
  '',
  '  body {',
  '    font-size: var(--text-base);',
  '  }',
  '',
  '  h1 {',
  '    font-size: var(--text-xl);',
  '  }',
  '',
  '  h2 {',
  '    font-size: var(--text-lg);',
  '  }',
  '',
  '  h3 {',
  '    font-size: var(--text-md);',
  '  }',
  '',
  '  /* Служебный текст мельче основного: em считается от кегля родителя */',
  '  footer {',
  '    font-size: 0.875em;',
  '  }',
  '}'
].join('\n');

/* Объявления кегля, записанные без токена: их место занимает шкала */
const literalSizeDecls = c => sizeDecls(c).filter(d =>
  !/var\(\s*--/.test(d.value) && !/^inherit$/i.test(d.value.trim()));

/* ---------- Запасная таблица стилей ---------- */
/* Результат шага css-08: сброс, токены цвета и шрифта, тёмная тема,
   подключённые файлы шрифтов. Подставляется, если таблица стилей
   пустая или с синтаксическими ошибками. */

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
    max-width: 100%;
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
  }

  /* Заголовки верхних уровней набраны акцентным шрифтом */
  :where(h1, h2) {
    font-family: var(--font-display);
  }

  p {
    line-height: 1.5;
  }

  :where(ul, ol) {
    padding-inline-start: 1.5em;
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
  title: 'Размер и единицы',
  files: ['html', 'css'],

  theory: `
<h2>Размер и единицы</h2>
<p class="lead">До этого шага размеры в таблице стилей проекта не задавались: кегль текста и заголовков браузер брал из собственной таблицы по умолчанию. Свои размеры – такое же решение проекта, как цвет и шрифт, и от выбранной единицы зависит, останется ли страница читаемой, когда посетитель увеличит шрифт в настройках браузера или откроет её на другом экране.</p>

<h3>Абсолютные и относительные единицы</h3>
<p>Абсолютная единица задаёт размер сама по себе: <code>16px</code> остаётся <code>16px</code> при любых условиях. Относительная задаёт его через другую величину – кегль элемента, кегль корня, ширину окна – и пересчитывается вместе с ней.</p>
<p>Основная абсолютная единица веба – <code>px</code>. Это не пиксель экрана: на плотных дисплеях один CSS-пиксель рисуется несколькими физическими точками, иначе страница выглядела бы крошечной. Единицы <code>cm</code>, <code>mm</code>, <code>in</code>, <code>pt</code> и <code>pc</code> в CSS тоже есть, но они связаны с <code>px</code> жёсткой пропорцией (<code>1in</code> равен <code>96px</code>) и к настоящим сантиметрам на экране отношения не имеют. Их место – таблица стилей для печати.</p>
<p>Текст, кегль которого задан в <code>px</code>, не отвечает на настройку размера шрифта в браузере: посетитель, которому нужен шрифт крупнее, выставит её и не увидит изменений. Поэтому кегль задают относительной единицей.</p>

<h3>Единица rem: кегль от корня</h3>
<p>Единица <code>rem</code> считается от кегля корневого элемента <code>html</code>. По умолчанию он равен <code>16px</code>, но это именно настройка браузера: посетитель вправе её изменить, и тогда <code>1rem</code> станет, например, <code>20px</code>. Все размеры в <code>rem</code> увеличатся вместе с ним пропорционально.</p>
<pre><code>h1 {
  font-size: 2rem;   /* 32px при кегле корня 16px */
}</code></pre>
<p>Кегль корня не переопределяют ни в <code>px</code>, ни в процентах. Запись <code>html { font-size: 62.5% }</code> удобна тем, что <code>1rem</code> становится равен <code>10px</code> и размеры легко считать в уме, но одновременно она уменьшает шрифт всем, кто настроил браузер под себя. Если базовый кегль проекта отличается от стандартного, его задают у <code>body</code>, оставив корень в покое.</p>

<h3>Единица em: кегль от самого элемента</h3>
<p>Единица <code>em</code> считается от кегля элемента, у которого записано свойство. В самом свойстве <code>font-size</code> своего кегля ещё нет, поэтому <code>em</code> там отсчитывается от кегля родителя.</p>
<pre><code>.note {
  font-size: 0.875em;   /* 87,5 % от кегля родителя */
}</code></pre>
<p>Отсюда главная ловушка: <code>em</code> в <code>font-size</code> перемножается по вложенности. Если у списка задан <code>font-size: 0.9em</code>, во вложенном списке получится 0,81 от исходного кегля, на третьем уровне – 0,73, и текст постепенно мельчает. С <code>rem</code> этого не происходит: единица всегда считается от корня, вложенность на неё не влияет.</p>
<p>Зато <code>em</code> незаменима там, где размер должен следовать за кеглем самого элемента: внутренние поля кнопки, отступ списка, радиус скругления. Увеличился шрифт – пропорционально увеличилось и остальное. Отсюда рабочее разделение: кегль – в <code>rem</code>, размеры внутри элемента – в <code>em</code>.</p>

<table class="rubric">
  <caption>Относительные единицы</caption>
  <thead>
    <tr><th scope="col">Единица</th><th scope="col">От чего считается</th></tr>
  </thead>
  <tbody>
    <tr><td><code>rem</code></td><td>кегль корневого элемента</td></tr>
    <tr><td><code>em</code></td><td>кегль элемента; в <code>font-size</code> – кегль родителя</td></tr>
    <tr><td><code>%</code></td><td>зависит от свойства</td></tr>
    <tr><td><code>ch</code></td><td>ширина знака «0» текущего шрифта</td></tr>
    <tr><td><code>ex</code>, <code>cap</code></td><td>высота строчной «x» и высота заглавной буквы</td></tr>
    <tr><td><code>lh</code></td><td>интерлиньяж элемента</td></tr>
    <tr><td><code>vw</code>, <code>vh</code></td><td>один процент ширины и высоты окна</td></tr>
    <tr><td><code>vmin</code>, <code>vmax</code></td><td>один процент меньшей и большей стороны окна</td></tr>
  </tbody>
</table>
<p>Единица <code>ch</code> привязана не к кеглю, а к рисунку шрифта, и этим полезна: меру строки, то есть количество знаков в строке, задают именно в <code>ch</code>, потому что читаемость зависит от числа знаков, а не от сантиметров.</p>

<h3>Проценты</h3>
<p>Процент – относительная единица без собственной базы: от чего считать, решает свойство. В <code>font-size</code> это кегль родителя, в <code>width</code> – ширина содержащего блока, в <code>line-height</code> – собственный кегль элемента. Одинаковая запись <code>50%</code> в разных свойствах означает разные величины, поэтому для кегля проценты заменяют на <code>em</code>: смысл тот же, а читается яснее.</p>

<h3>Единицы окна</h3>
<p>Единицы <code>vw</code> и <code>vh</code> считаются от размеров окна: <code>100vh</code> – его полная высота. На мобильных браузерах высота окна меняется, когда прячется адресная строка, поэтому <code>100vh</code> там либо больше видимой части, либо прыгает при прокрутке. Для этого есть <code>svh</code>, <code>lvh</code> и <code>dvh</code> – наименьшая, наибольшая и текущая динамическая высота; сегодня вместо <code>100vh</code> пишут <code>100dvh</code>.</p>
<p>У <code>vw</code> своя особенность: она учитывает ширину полосы прокрутки, поэтому блок шириной <code>100vw</code> в настольном браузере вылезает за край страницы и добавляет горизонтальную прокрутку. Кегль текста в <code>vw</code> не задают вовсе: на узком экране текст становится нечитаемо мелким, а настройка размера шрифта в браузере на него не влияет.</p>

<h3>Функция calc()</h3>
<p>Функция <code>calc()</code> считает значение из величин разной природы – тех, что известны таблице стилей, и тех, что знает только браузер.</p>
<pre><code>:root {
  --text-md: calc(1rem * 1.25);
}

.hero {
  min-height: calc(100dvh - 4rem);
}</code></pre>
<p>Знаки <code>+</code> и <code>-</code> внутри <code>calc()</code> обязательно отделяют пробелами с двух сторон: без пробелов браузер прочитает <code>-4rem</code> как отрицательное число, а не как вычитание, и всё объявление будет отброшено. Умножение и деление в пробелах не нуждаются, но их ставят для единообразия. Внутри <code>calc()</code> разрешены <code>var()</code> и вложенные <code>calc()</code>, поэтому на функции удобно строить производные размеры – так же, как в прошлых шагах строились производные цвета.</p>

<h3>Шкала кеглей</h3>
<p>Если размер каждого заголовка подбирать на глаз, страница получает случайный набор близких значений: 21, 23, 26 пикселей – разница видна, но не читается как система. Поэтому кегли берут из шкалы: базовый размер и ступени, полученные умножением на один коэффициент. Коэффициент 1,125 даёт спокойную шкалу для текстовых страниц, 1,25 – заметную разницу уровней, 1,5 и выше – плакатный контраст.</p>
<pre><code>@layer base {
  :root {
    --text-base: 1rem;
    --text-md: calc(var(--text-base) * 1.25);
    --text-lg: calc(var(--text-md) * 1.25);
    --text-xl: calc(var(--text-lg) * 1.25);
  }

  body {
    font-size: var(--text-base);
  }

  h1 { font-size: var(--text-xl); }
  h2 { font-size: var(--text-lg); }
  h3 { font-size: var(--text-md); }
}</code></pre>
<p>Токены шкалы называют по ступени, а не по уровню заголовка: <code>--text-lg</code> подойдёт и заголовку, и вводному абзацу, а <code>--text-h2</code> годится только для <code>h2</code>. Вычисление ступени от предыдущей через <code>calc()</code> делает шкалу настраиваемой: достаточно поменять базовый размер или коэффициент, и все кегли пересчитаются.</p>
<p>Основной текст не делают мельче базового кегля: 16 пикселей – тот минимум, при котором абзац читается без усилий, а поле формы со шрифтом мельче 16 пикселей мобильный браузер ещё и приближает при щелчке. Мельче основного набирают только служебный текст: подписи, сноски, подвал.</p>

<div class="callout callout--code">
  <strong class="callout__title">Какую единицу выбрать</strong>
  <p>Кегль – <code>rem</code>, чтобы страница отвечала на настройки браузера. Размеры внутри элемента – <code>em</code>, чтобы они следовали за его кеглем. Мера строки – <code>ch</code>. Высота больших блоков – <code>dvh</code>. Толщина рамок и разделителей – <code>px</code>: от кегля она не зависит. Таблица стилей для печати – <code>pt</code> и <code>mm</code>.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>кегль задан в <code>px</code>, и настройка размера шрифта в браузере ни на что не влияет;</li>
    <li>кегль корня переопределён записью <code>html { font-size: 62.5% }</code> ради удобного счёта;</li>
    <li><code>em</code> в <code>font-size</code> у вложенных элементов: размер перемножается и текст мельчает;</li>
    <li>кегли подобраны на глаз и не складываются в шкалу;</li>
    <li>основной текст мельче 16 пикселей;</li>
    <li>в <code>calc()</code> не поставлены пробелы вокруг знака <code>-</code>, и объявление отброшено;</li>
    <li>блок шириной <code>100vw</code> добавляет горизонтальную прокрутку.</li>
  </ul>
</div>
`,

  task: [
    'Задайте кегли страницы шкалой в токенах: базовый размер, ступени от него и мелкий текст подвала.',
    'Во вкладке `style.css` объявите в слое `base` у `:root` не меньше четырёх токенов шкалы: базовый размер в `rem` и ступени, вычисленные через `calc()` от предыдущей. Примените их: `body` набирается базовым размером, заголовки `h1`, `h2` и `h3` – тремя разными ступенями, от большей к меньшей. Текст подвала сделайте мельче основного, задав его кегль в `em`. Кегль корня не переопределяйте и ни один кегль не записывайте в `px` или других абсолютных единицах.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'relativeUnits',
      label: 'Кегли заданы относительными единицами, кегль корня не переопределён',
      test: async c => {
        const sizes = sizeDecls(c);
        if (!sizes.length) return false;
        if (sizes.some(d => ABSOLUTE.test(d.value))) return false;
        if (tokenClosure(c, usedSizeTokens(c)).some(d => ABSOLUTE.test(d.value))) return false;
        if (sizes.some(d => isRootRule(d.rule) && !KEEPS_ROOT.test(d.value.trim()))) return false;
        const m = await c.measure(1280);
        const root = parseFloat(m.cs(m.doc.documentElement).fontSize);
        return root >= 15.5 && root <= 17;
      },
      where: c => {
        const bad = sizeDecls(c).find(d => ABSOLUTE.test(d.value) || (isRootRule(d.rule) && !KEEPS_ROOT.test(d.value.trim())));
        return bad ? { file: 'css', line: bad.line } : cssLine(c, /font-size/i) ?? lastLine(c);
      },
      hints: [
        'Размер в `px` не связан ни с какой другой величиной, поэтому текст, заданный в пикселях, не меняется от настройки размера шрифта в браузере. Кегль задают единицей, которая считается от чего-то: от кегля корня или от кегля родителя.',
        'Проверьте все объявления `font-size` и значения токенов, которые они читают: абсолютных единиц – `px`, `pt`, `cm`, `mm`, `in` – быть не должно. Кегль корня (`:root` или `html`) не переопределяйте: запись вроде `62.5%` уменьшает шрифт всем, кто настроил браузер под себя.',
        'Образец: `--text-base: 1rem;` и `h1 { font-size: 2rem; }` вместо `16px` и `32px`; правила `:root { font-size: … }` в таблице стилей нет.'
      ]
    },
    {
      id: 'scaleTokens',
      label: 'В слое `base` у `:root` объявлена шкала кеглей: базовый размер в `rem` и ступени через `calc()`',
      test: c => {
        const used = usedSizeTokens(c);
        const scale = baseTokens(c).filter(d => used.has(d.prop));
        if (scale.length < 4) return false;
        const plain = scale.filter(d => REM.test(d.value) && !/calc\(/i.test(d.value));
        const derived = scale.filter(d => /calc\(/i.test(d.value) && /var\(\s*--/.test(d.value));
        if (!plain.length || derived.length < 2) return false;
        return new Set(scale.map(d => d.value.trim().toLowerCase())).size >= 4;
      },
      where: c => cssLine(c, /--text/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Кегли – такое же решение проекта, как цвет и шрифт: они объявляются токенами на `:root` в слое `base`. Подобранные на глаз значения не складываются в систему, поэтому ступени получают из одного базового размера.',
        'Нужны не меньше четырёх токенов, прочитанных в правилах через `var()`: базовый размер записан в `rem`, а остальные ступени вычислены через `calc()` от предыдущей умножением на коэффициент. Имя токена описывает ступень, а не уровень заголовка.',
        'Образец: `:root { --text-base: 1rem; --text-md: calc(var(--text-base) * 1.25); --text-lg: calc(var(--text-md) * 1.25); --text-xl: calc(var(--text-lg) * 1.25); }`'
      ]
    },
    {
      id: 'scaleApplied',
      label: 'Ступени применены: `body` набран базовым размером, `h1`, `h2` и `h3` – разными ступенями шкалы',
      test: async c => {
        if (!sizeVarFor(c, /\bbody\b/i).length) return false;
        const m = await c.measure(1280);
        /* Уровни заголовков, которые на странице действительно есть: страницы
           приходят из модуля HTML, и h3 дошёл до модуля CSS не у всех.
           Требовать ступень для уровня, которого на странице нет, нельзя */
        const levels = ['h1', 'h2', 'h3'].filter(t => m.q(t));
        if (levels.length < 2) return false;
        const heads = levels.map(t => sizeVarFor(c, new RegExp(`\\b${t}\\b`, 'i')));
        if (heads.some(list => !list.length)) return false;
        const names = heads.map(list => tokenName(list[list.length - 1].value));
        if (new Set(names).size < levels.length) return false;
        const text = sizeOf(m, 'main p') ?? sizeOf(m, 'p');
        const sizes = levels.map(t => sizeOf(m, t));
        if (text === null || sizes.some(v => v === null)) return false;
        const descending = sizes.every((v, i) => i === 0 || sizes[i - 1] > v);
        return descending && sizes[sizes.length - 1] >= text && text >= 16;
      },
      where: c => cssLine(c, /\bbody\s*\{/i) ?? cssLine(c, /\bh1\b/i) ?? lastLine(c),
      hints: [
        'Объявленный токен сам ничего не меняет: он только хранит значение. Кегль основного текста задают у `body` – его наследует всё содержимое страницы, – а заголовки получают свои ступени.',
        'Правило для `body` читает базовый токен, а `h1`, `h2` и `h3` – три разные ступени, причём чем выше уровень заголовка, тем крупнее ступень. Основной текст при этом не мельче базового кегля браузера.',
        'Образец: `body { font-size: var(--text-base); }`, `h1 { font-size: var(--text-xl); }`, `h2 { font-size: var(--text-lg); }`, `h3 { font-size: var(--text-md); }`'
      ]
    },
    {
      id: 'footerEm',
      label: 'Текст подвала мельче основного, и его кегль задан в `em`',
      test: async c => {
        const em = sizeDecls(c).some(d => EM.test(d.value) &&
          (d.rule?.selectors || []).some(s => /footer/i.test(s)));
        if (!em) return false;
        const m = await c.measure(1280);
        const small = sizeOf(m, 'footer p') ?? sizeOf(m, 'footer');
        const text = sizeOf(m, 'main p');
        if (small === null || text === null) return false;
        return small < text;
      },
      where: c => cssLine(c, /\bfooter\b/i) ?? lastLine(c),
      hints: [
        'Подвал – служебная часть страницы, и его набирают мельче основного текста. Ступени шкалы здесь не нужны: размер должен следовать за кеглем родителя, а это работа единицы `em`.',
        'В правиле для `footer` задайте `font-size` долей от единицы `em`: значение меньше единицы даст текст мельче, и при изменении базового кегля подвал уменьшится вместе с ним. Записывать `rem` здесь не нужно – связь с родителем потеряется.',
        'Образец: `footer { font-size: 0.875em; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    else css = stripDecls(css, literalSizeDecls(c));
    css = `${css.replace(/\s*$/, '')}\n\n${SIZE_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Чем `rem` отличается от `em`?',
      options: [
        'Считается от кегля корня, а не родителя',
        'Задаёт размер в физических пикселях экрана',
        'Работает только в свойстве `font-size`',
        'Не пересчитывается при изменении кегля'
      ],
      correct: 0,
      explain: 'Единица `rem` всегда опирается на кегль корневого элемента, поэтому вложенность на неё не влияет. Единица `em` считается от кегля элемента, а в `font-size` – от кегля родителя.'
    },
    {
      q: 'Почему во вложенных списках с `font-size: 0.9em` текст мельчает?',
      options: [
        'Значение перемножается на каждом уровне',
        'Браузер округляет кегль вниз до целых',
        'Списки наследуют кегль от корня страницы',
        'Единица `em` в списках запрещена спецификацией'
      ],
      correct: 0,
      explain: 'Каждый вложенный список берёт 0,9 от кегля родителя: на втором уровне получается 0,81, на третьем – 0,73. От корня считается `rem`, и такого накопления с ней не происходит.'
    },
    {
      q: 'Чем плоха запись `html { font-size: 62.5% }`?',
      options: [
        'Она уменьшает кегль, настроенный посетителем',
        'Проценты в свойстве `font-size` не работают',
        'После неё единица `rem` считается от `body`',
        'Она запрещает браузеру масштабировать страницу'
      ],
      correct: 0,
      explain: 'Приём делает `1rem` равным 10 пикселям, но вместе с этим сжимает весь текст относительно настройки браузера. Базовый кегль проекта задают у `body`, не трогая корень.'
    },
    {
      q: 'Что даёт вычисление ступеней шкалы через `calc()`?',
      options: [
        'Шкала пересчитывается от одного значения',
        'Кегли округляются до целых пикселей',
        'Заголовки получают размер от ширины окна',
        'Токены становятся доступны без `var()`'
      ],
      correct: 0,
      explain: 'Каждая ступень выражена через предыдущую, поэтому замена базового размера или коэффициента меняет всю шкалу. Записанные вручную значения пришлось бы править по одному.'
    },
    {
      q: 'Почему вместо `100vh` сегодня пишут `100dvh`?',
      options: [
        'Высота окна на телефоне меняется при прокрутке',
        'Единица `vh` не поддерживается браузерами',
        'Так блок не учитывает полосу прокрутки',
        'Значение `dvh` считается от высоты документа'
      ],
      correct: 0,
      explain: 'Адресная строка мобильного браузера прячется и появляется, и `100vh` оказывается больше видимой части. Единица `dvh` следует за текущей высотой окна.'
    }
  ],

  passScore: 0.8
};
