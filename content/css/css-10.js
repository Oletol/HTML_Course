/* ==================================================================
   Шаг css-10 · Текст и абзац
   Модуль «CSS: оформление». Продолжает оба файла шага css-09
   (starter: previous для HTML и CSS).

   Что делает студент:
   – объявляет в слое base на :root токены интерлиньяжа числами
     без единиц: свободный для текста и плотный для заголовков;
   – применяет их: body – текстовый интерлиньяж, h1, h2 и h3 –
     плотный;
   – ограничивает меру строки абзацев в единицах ch;
   – добавляет заголовкам перенос по смыслу text-wrap: balance;
   – набирает подписи figcaption прописными с межбуквенным
     интервалом в em.

   Проверки читают разобранную таблицу стилей (какими единицами
   записаны значения, какие токены объявлены и прочитаны) и итог
   в окне измерения: отношение интерлиньяжа к кеглю у абзаца и
   заголовков, число знаков в строке абзаца, вычисленные регистр
   и межбуквенный интервал подписи.

   Число знаков в строке измеряется пробным элементом шириной 1ch
   внутри абзаца: ширина знака зависит от загруженного шрифта,
   поэтому её берут у самого элемента, а не считают от кегля.

   Строка «p { line-height: 1.5 }» из первых шагов здесь заменяется
   токенами: в обычной ветке её удаляет stripDecls, в запасной
   таблице стилей её уже нет.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import {
  linked, syntax, cssLine, lastLine, baseTokens, pick,
  stripDecls, addToHead, STYLE_LINK
} from './shared.js';

/* ---------- Единицы и значения ---------- */

/* Число с единицей измерения в значении: перед числом не должно стоять
   буквы или точки, иначе «0.875rem» прочитается как «875rem». */
const unit = u => new RegExp(`(^|[^a-z0-9.])\\d*\\.?\\d+\\s*${u}\\b`, 'i');

const ABSOLUTE = unit('(?:px|pt|pc|cm|mm|in|q)');
const CH = unit('ch');
const EM = unit('em');

/* Число без единицы измерения: такой интерлиньяж наследуется
   множителем, а не готовой величиной */
const UNITLESS = /^\d*\.?\d+$/;

const leadingDecls = c => c.css.decls.filter(d => d.prop.toLowerCase() === 'line-height');

/* Имя токена, который читает значение */
const tokenName = value => (String(value).match(/var\(\s*(--[\w-]+)/) || [])[1] || null;

/* Имена токенов, прочитанных в объявлениях интерлиньяжа */
const usedLeadingTokens = c => new Set(leadingDecls(c).map(d => tokenName(d.value)).filter(Boolean));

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

/* ---------- Измерение ---------- */

/* Отношение интерлиньяжа к кеглю: во сколько раз строка выше букв.
   Значение normal в вычисленных стилях – не число, и такой элемент
   считается незаданным. */
function leadingOf(m, sel) {
  const el = m.q(sel);
  const cs = el && m.cs(el);
  if (!cs) return null;
  const lh = parseFloat(cs.lineHeight);
  const fs = parseFloat(cs.fontSize);
  return Number.isFinite(lh) && Number.isFinite(fs) && fs > 0 ? lh / fs : null;
}

/* Ширина знака «0» внутри элемента, то есть величина единицы ch */
function chWidth(m, el) {
  const probe = m.doc.createElement('span');
  probe.style.cssText = 'display:inline-block;inline-size:1ch;block-size:0;visibility:hidden';
  el.append(probe);
  const w = probe.getBoundingClientRect().width;
  probe.remove();
  return w > 0 ? w : null;
}

/* Сколько знаков укладывается в строку элемента */
function charsPerLine(m, sel) {
  const el = m.q(sel);
  if (!el) return null;
  const box = el.getBoundingClientRect().width;
  const ch = chWidth(m, el);
  return box > 0 && ch ? box / ch : null;
}

/* ---------- Правильный вариант ---------- */

const TEXT_RULES = [
  '@layer base {',
  '  :root {',
  '    /* Интерлиньяж числом без единицы: потомки считают его от своего кегля */',
  '    --leading-text: 1.55;',
  '    --leading-tight: 1.15;',
  '',
  '    /* Мера строки: столько знаков в строке читается без усилий */',
  '    --measure: 68ch;',
  '  }',
  '',
  '  body {',
  '    line-height: var(--leading-text);',
  '  }',
  '',
  '  /* Заголовки набраны плотнее текста и переносятся по смыслу */',
  '  :where(h1, h2, h3) {',
  '    line-height: var(--leading-tight);',
  '    text-wrap: balance;',
  '  }',
  '',
  '  /* Мера строки ограничивает абзац, а не всю страницу */',
  '  p {',
  '    max-inline-size: var(--measure);',
  '  }',
  '',
  '  /* Прописные без разрядки читаются хуже: интервал задан в em */',
  '  figcaption {',
  '    text-transform: uppercase;',
  '    letter-spacing: 0.08em;',
  '  }',
  '}'
].join('\n');

/* Объявления интерлиньяжа без токена: их место занимают токены шага */
const literalLeadingDecls = c => leadingDecls(c).filter(d =>
  !/var\(\s*--/.test(d.value) && !/^inherit$/i.test(d.value.trim()));

/* ---------- Запасная таблица стилей ---------- */
/* Результат шага css-09: сброс, токены цвета и шрифта, шкала кеглей,
   тёмная тема, подключённые файлы шрифтов. Подставляется, если
   таблица стилей пустая или с синтаксическими ошибками. */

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

    /* Шкала кеглей: базовый размер и ступени с коэффициентом 1,25 */
    --text-base: 1rem;
    --text-md: calc(var(--text-base) * 1.25);
    --text-lg: calc(var(--text-md) * 1.25);
    --text-xl: calc(var(--text-lg) * 1.25);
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
  }

  /* Заголовки верхних уровней набраны акцентным шрифтом */
  :where(h1, h2) {
    font-family: var(--font-display);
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

  :where(ul, ol) {
    padding-inline-start: 1.5em;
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
  title: 'Текст и абзац',
  files: ['html', 'css'],

  theory: `
<h2>Текст и абзац</h2>
<p class="lead">Шрифт выбран, кегли выстроены в шкалу – а абзац по-прежнему читается с трудом. Свойства этого шага не меняют рисунок букв: они задают расстояние между строками, длину строки и правила переноса, то есть всё, от чего зависит, дочитает ли посетитель текст до конца. Типографика страницы складывается именно здесь.</p>

<h3>Интерлиньяж</h3>
<p>Интерлиньяж – расстояние между базовыми линиями соседних строк. В CSS его задаёт свойство <code>line-height</code>, и записывают его числом без единицы измерения.</p>
<pre><code>body {
  line-height: 1.55;   /* 1,55 от кегля каждого элемента */
}</code></pre>
<p>Число без единицы – не сокращение записи, а другой механизм. Наследуется само число, и каждый потомок умножает его на свой кегль: крупный заголовок получает высокую строку, мелкая подпись – низкую. Если записать <code>line-height: 24px</code> или <code>line-height: 150%</code>, потомкам достанется уже вычисленная величина в пикселях, и у заголовка кеглем 40 пикселей строки наложатся друг на друга.</p>
<pre><code>body { line-height: 1.5; }    /* заголовок получит 1,5 своего кегля */
body { line-height: 24px; }   /* заголовок получит 24px и слипнется */</code></pre>
<p>Рабочие значения: от 1,4 до 1,7 для основного текста и от 1,05 до 1,25 для заголовков. Зависимость простая: чем длиннее строка и чем мельче кегль, тем больше нужен интерлиньяж, потому что глазу тяжелее найти начало следующей строки. Крупный заголовок в две-три строки, наоборот, собирают плотнее, иначе он распадается на отдельные строки.</p>
<p>Интерлиньяж – такое же решение проекта, как кегль, поэтому его значения тоже объявляют токенами: <code>--leading-text</code> для текста и <code>--leading-tight</code> для заголовков. Производные от интерлиньяжа размеры задают единицей <code>lh</code>, которая равна высоте строки элемента.</p>

<h3>Мера строки</h3>
<p>Мера строки – количество знаков в строке. Читаемый диапазон для основного текста – от 45 до 75 знаков вместе с пробелами; у заголовков и вводных абзацев допустимо меньше. В строке на 150 знаков глаз теряет начало следующей строки, в строке на 25 знаков текст рвётся на обрывки, и оба случая утомляют одинаково.</p>
<p>Мера зависит не от сантиметров, а от рисунка шрифта, поэтому её задают единицей <code>ch</code> – шириной знака «0» текущего шрифта. Поменяется шрифт – мера пересчитается вместе с ним.</p>
<pre><code>:root {
  --measure: 68ch;
}

p {
  max-inline-size: var(--measure);
}</code></pre>
<p>Свойство <code>max-inline-size</code> – логический аналог <code>max-width</code>: оно ограничивает размер по направлению письма, а не по физической горизонтали, и потому одинаково работает в тексте слева направо и справа налево. Подробно логические свойства рассматриваются в шаге «Блочная модель и логические свойства».</p>
<p>Ограничение задают абзацам и спискам, а не странице целиком: иначе в узкую колонку соберётся и шапка, и подвал, и таблица. Заголовкам мера обычно нужна отдельная, пошире.</p>

<h3>Выравнивание</h3>
<p>Свойство <code>text-align</code> принимает логические значения <code>start</code> и <code>end</code> – по началу и по концу строки, – а также <code>center</code> и <code>justify</code>. Физические <code>left</code> и <code>right</code> тоже работают, но в тексте справа налево означают не то, что нужно, поэтому по умолчанию пишут <code>start</code>.</p>
<p>Выключка по формату, <code>justify</code>, в вебе требует осторожности. Браузер выравнивает строки по обоим краям, растягивая пробелы между словами, и без переносов в тексте появляются «реки» – светлые полосы, тянущиеся через абзац по вертикали. В русском тексте с длинными словами это заметно особенно: выключку по формату ставят только вместе с переносами и только там, где строка достаточно длинная.</p>
<p>Текст по центру читается хуже текста по левому краю: у каждой строки своё начало, и глазу приходится искать его заново. Поэтому по центру ставят короткие фрагменты – заголовок, подпись, надпись на кнопке, – но не абзацы.</p>

<h3>Переносы и длинные слова</h3>
<p>Свойство <code>hyphens: auto</code> включает автоматические переносы по слогам. Браузер делит слова по словарю того языка, который указан в атрибуте <code>lang</code>: без <code>lang="ru"</code> у документа переносов в русском тексте не будет.</p>
<pre><code>p {
  hyphens: auto;
  text-align: justify;
}</code></pre>
<p>Отдельная задача – слово, которое не влезает в строку целиком: длинный адрес, термин, название файла. Оно выходит за край блока и добавляет странице горизонтальную прокрутку. Разрешает его разорвать свойство <code>overflow-wrap</code>: значение <code>break-word</code> переносит такое слово в следующую строку и рвёт его только при необходимости, <code>anywhere</code> рвёт в любом месте. Свойство <code>word-break: break-all</code> рвёт все слова подряд, не разбирая, и в текстовом наборе не нужно.</p>
<p>Свойство <code>white-space</code> отвечает за то, как браузер обходится с пробелами и переводами строк в разметке: <code>normal</code> – сворачивает в один пробел и переносит строки, <code>nowrap</code> – сворачивает, но не переносит, <code>pre-wrap</code> – сохраняет и пробелы, и переводы строк, <code>pre-line</code> – сворачивает пробелы, но сохраняет переводы строк. Значение <code>nowrap</code> ставят короткой неразрывной записи: дате, телефону, обозначению величины с единицей измерения.</p>

<h3>Перенос по смыслу</h3>
<p>Даже при верной мере строки заголовок часто ломается неудачно: три слова в первой строке и одно во второй. Свойство <code>text-wrap</code> поручает выбор места переноса браузеру.</p>
<pre><code>:where(h1, h2, h3) {
  text-wrap: balance;
}

p {
  text-wrap: pretty;
}</code></pre>
<p>Значение <code>balance</code> выравнивает длину строк в коротком блоке и предназначено заголовкам и подписям: браузер применяет его к блокам примерно до шести строк, потому что перебор вариантов стоит времени. Значение <code>pretty</code> работает на длинном тексте: оно убирает висячие строки – последние строки абзаца с одним коротким словом – и улучшает распределение переносов.</p>

<h3>Межбуквенный и межсловный интервал</h3>
<p>Свойство <code>letter-spacing</code> добавляет расстояние между знаками, <code>word-spacing</code> – между словами. Задают их в <code>em</code>, чтобы интервал следовал за кеглем элемента, а не оставался постоянной величиной при любом размере текста.</p>
<p>В основном тексте межбуквенный интервал не меняют: шрифтовой дизайнер уже настроил расстояния между парами знаков. Разрядка нужна в двух случаях. Первый – текст прописными: заглавные буквы рисуют с расчётом на соседство со строчными, и в наборе из одних заглавных они стоят слишком тесно, поэтому им добавляют от <code>0.05em</code> до <code>0.1em</code>. Второй – крупный заголовок: на большом кегле межбуквенные просветы выглядят шире, чем нужно, и их слегка сжимают отрицательным значением, около <code>-0.02em</code>.</p>
<pre><code>figcaption {
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

h1 {
  letter-spacing: -0.02em;
}</code></pre>

<h3>Регистр и отступ абзаца</h3>
<p>Свойство <code>text-transform</code> меняет регистр при отрисовке, не меняя сам текст: в разметке остаются строчные буквы, и при копировании со страницы посетитель получит исходный вариант. Значение <code>uppercase</code> переводит текст в прописные, <code>lowercase</code> – в строчные, <code>capitalize</code> поднимает первую букву каждого слова, что годится для английских заголовков, но в русском тексте даёт «Как Принять Участие» и потому не используется.</p>
<p>Длинный текст прописными читается медленнее: слово опознаётся в том числе по рисунку верхней линии, а у набора из заглавных она ровная. Поэтому прописными набирают короткое – рубрику, подпись, метку раздела.</p>
<p>Абзацы разделяют одним из двух способов: отступом первой строки <code>text-indent</code> от <code>1em</code> до <code>1.5em</code> или вертикальным интервалом между абзацами. Вместе их не применяют – получается двойная граница. Веб-традиция – интервал, печатная – отступ первой строки; если выбран отступ, у первого абзаца раздела его убирают.</p>

<h3>Подчёркивание</h3>
<p>Подчёркивание складывается из четырёх свойств: <code>text-decoration-line</code> – сама линия, <code>text-decoration-color</code> – её цвет, <code>text-decoration-style</code> – рисунок, <code>text-decoration-thickness</code> – толщина. Положение линии регулирует <code>text-underline-offset</code>, а <code>text-decoration-skip-ink</code> отвечает за разрывы линии там, где её пересекают выносные элементы букв – «р», «у», «g».</p>
<pre><code>main a {
  text-decoration-thickness: 0.08em;
  text-underline-offset: 0.15em;
}</code></pre>
<p>Толщину и отступ задают в <code>em</code>: тогда подчёркивание сохраняет пропорции при любом кегле. Снимать подчёркивание со ссылок внутри текста не следует, если их не отличает ничего, кроме цвета: посетитель, который не различает цвета, перестанет видеть ссылки вовсе.</p>

<table class="rubric">
  <caption>Свойства текста</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>line-height</code></td><td>интерлиньяж, числом без единицы</td></tr>
    <tr><td><code>max-inline-size</code></td><td>меру строки, в <code>ch</code></td></tr>
    <tr><td><code>text-align</code></td><td>выравнивание строк в блоке</td></tr>
    <tr><td><code>hyphens</code></td><td>переносы по слогам, по атрибуту <code>lang</code></td></tr>
    <tr><td><code>overflow-wrap</code></td><td>разрыв слова, которое не влезает в строку</td></tr>
    <tr><td><code>white-space</code></td><td>обработку пробелов и переводов строк</td></tr>
    <tr><td><code>text-wrap</code></td><td>выбор места переноса браузером</td></tr>
    <tr><td><code>letter-spacing</code>, <code>word-spacing</code></td><td>интервалы между знаками и словами</td></tr>
    <tr><td><code>text-transform</code></td><td>регистр при отрисовке</td></tr>
    <tr><td><code>text-indent</code></td><td>отступ первой строки</td></tr>
    <tr><td><code>text-decoration-*</code></td><td>линию подчёркивания и её вид</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Интерлиньяж текста – у <code>body</code> токеном: его наследует вся страница. Плотный интерлиньяж и <code>text-wrap: balance</code> – заголовкам. Меру строки – абзацам и спискам, а не странице целиком. Межбуквенный интервал – только тексту прописными и крупным заголовкам. Переносы и выключку по формату – вместе и только в длинных абзацах.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>интерлиньяж задан в <code>px</code> или процентах, и у заголовков строки слипаются;</li>
    <li>мера строки не ограничена, и абзац растянут на всю ширину экрана;</li>
    <li>мера задана в <code>px</code>, поэтому при смене шрифта число знаков в строке меняется;</li>
    <li>выключка по формату без переносов: в абзаце видны «реки» из пробелов;</li>
    <li>абзац набран по центру;</li>
    <li>длинный адрес выходит за край блока и добавляет горизонтальную прокрутку;</li>
    <li>текст прописными набран без разрядки;</li>
    <li><code>capitalize</code> в русском заголовке;</li>
    <li>отступ первой строки и интервал между абзацами применены одновременно;</li>
    <li>у ссылок в тексте снято подчёркивание, и они отличаются только цветом.</li>
  </ul>
</div>
`,

  task: [
    'Настройте набор текста: интерлиньяж токенами, мера строки в знаках, перенос заголовков по смыслу и подписи прописными.',
    'Во вкладке `style.css` объявите в слое `base` у `:root` не меньше двух токенов интерлиньяжа числами без единиц измерения: свободный для основного текста и плотный для заголовков. Примените их: `body` набирается текстовым интерлиньяжем, заголовки `h1`, `h2` и `h3` – плотным. Абзацам задайте меру строки свойством `max-inline-size` в единицах `ch`, от 45 до 80 знаков. Заголовкам добавьте перенос по смыслу `text-wrap: balance`. Подписи `figcaption` наберите прописными через `text-transform` и задайте им межбуквенный интервал в единицах `em`.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'leadingTokens',
      label: 'В слое `base` у `:root` объявлены токены интерлиньяжа числами без единиц измерения',
      test: c => {
        const used = usedLeadingTokens(c);
        const tokens = baseTokens(c).filter(d => used.has(d.prop));
        if (tokens.length < 2) return false;
        if (!tokens.every(d => UNITLESS.test(d.value.trim()))) return false;
        return new Set(tokens.map(d => d.value.trim())).size >= 2;
      },
      where: c => cssLine(c, /--leading/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Интерлиньяж – такое же решение проекта, как цвет, шрифт и кегль, поэтому его значения объявляют токенами на `:root` в слое `base`. Текст и заголовки набирают разным интерлиньяжем: чем крупнее кегль, тем плотнее строки.',
        'Нужны не меньше двух токенов с разными значениями, прочитанных в правилах через `var()`: свободный интерлиньяж для основного текста (от 1,4 до 1,7) и плотный для заголовков (от 1,05 до 1,25). Значения записывают числом, без единиц измерения.',
        'Образец: `:root { --leading-text: 1.55; --leading-tight: 1.15; }`'
      ]
    },
    {
      id: 'leadingApplied',
      label: 'Интерлиньяж применён: `body` набран свободным, заголовки `h1`, `h2` и `h3` – плотным',
      test: async c => {
        const decls = leadingDecls(c);
        if (!decls.length) return false;
        if (!decls.some(d => /var\(\s*--/.test(d.value))) return false;
        if (decls.some(d => { const v = expand(c, d.value); return ABSOLUTE.test(v) || v.includes('%'); })) return false;
        const m = await c.measure(1280);
        const text = leadingOf(m, 'main p') ?? leadingOf(m, 'p');
        const heads = ['h1', 'h2', 'h3'].map(s => leadingOf(m, s)).filter(v => v !== null);
        if (text === null || !heads.length) return false;
        if (text < 1.35 || text > 1.8) return false;
        return heads.every(v => v >= 1 && v <= 1.3 && v < text);
      },
      where: c => {
        const bad = leadingDecls(c).find(d => { const v = expand(c, d.value); return ABSOLUTE.test(v) || v.includes('%'); });
        return bad ? { file: 'css', line: bad.line } : cssLine(c, /line-height/i) ?? lastLine(c);
      },
      hints: [
        'Объявленный токен сам ничего не меняет: он только хранит значение. Интерлиньяж основного текста задают у `body` – его наследует вся страница, – а заголовки получают своё, более плотное значение.',
        'Правило для `body` читает текстовый токен, а `h1`, `h2` и `h3` – плотный. Ни одно значение `line-height` не записывают в пикселях или процентах: потомкам достанется готовая величина, и у крупных заголовков строки слипнутся.',
        'Образец: `body { line-height: var(--leading-text); }` и `:where(h1, h2, h3) { line-height: var(--leading-tight); }`'
      ]
    },
    {
      id: 'lineMeasure',
      label: 'Мера строки абзацев ограничена и задана в единицах `ch`',
      test: async c => {
        const m = await c.measure(1280);
        const hits = declsHitting(c, m, ['max-inline-size', 'max-width'], 'p', v => CH.test(v));
        if (!hits.length) return false;
        const chars = charsPerLine(m, 'main p') ?? charsPerLine(m, 'p');
        return chars !== null && chars >= 40 && chars <= 90;
      },
      where: c => cssLine(c, /--measure|max-inline-size|max-width/i) ?? cssLine(c, /\bp\s*\{/) ?? lastLine(c),
      hints: [
        'В строке на всю ширину экрана глаз теряет начало следующей строки. Читаемая мера строки – от 45 до 75 знаков, и зависит она не от сантиметров, а от рисунка шрифта.',
        'Ограничьте абзацы свойством `max-inline-size` – это логический аналог `max-width` – и запишите значение в единицах `ch`: одна единица равна ширине знака «0» текущего шрифта. Ограничение задают абзацам, а не странице целиком.',
        'Образец: `:root { --measure: 68ch; }` и `p { max-inline-size: var(--measure); }`'
      ]
    },
    {
      id: 'headingBalance',
      label: 'Заголовки переносятся по смыслу: `text-wrap: balance`',
      test: async c => {
        const m = await c.measure(1280);
        const hits = declsHitting(c, m, ['text-wrap', 'text-wrap-style'], 'h1, h2, h3', v => /\bbalance\b/i.test(v));
        if (!hits.length) return false;
        const styles = ['h1', 'h2', 'h3'].map(sel => {
          const cs = m.cs(sel);
          if (!cs) return '';
          return (cs.getPropertyValue('text-wrap-style') || cs.getPropertyValue('text-wrap') || '').trim().toLowerCase();
        }).filter(Boolean);
        return !styles.length || styles.some(s => s.includes('balance'));
      },
      where: c => cssLine(c, /text-wrap/i) ?? cssLine(c, /\bh1\b/) ?? lastLine(c),
      hints: [
        'Заголовок в две строки часто ломается неудачно: три слова сверху и одно снизу. Выбор места переноса можно поручить браузеру.',
        'Задайте заголовкам `text-wrap` со значением `balance`: браузер выровняет длину строк. Для длинных абзацев есть отдельное значение `pretty`, оно убирает висячие строки.',
        'Образец: `:where(h1, h2, h3) { text-wrap: balance; }`'
      ]
    },
    {
      id: 'captionCase',
      label: 'Подписи `figcaption` набраны прописными, и им задан межбуквенный интервал в `em`',
      test: async c => {
        const forCaption = re => c.css.decls.filter(d => re.test(d.prop) &&
          (d.rule?.selectors || []).some(s => /figcaption/i.test(s)));
        const upper = forCaption(/^text-transform$/i).some(d => /uppercase/i.test(d.value));
        const spacing = forCaption(/^letter-spacing$/i).some(d => EM.test(expand(c, d.value)));
        if (!upper || !spacing) return false;
        const m = await c.measure(1280);
        const cs = m.cs('figcaption');
        if (!cs) return true;
        return /uppercase/i.test(cs.textTransform) && parseFloat(cs.letterSpacing) > 0;
      },
      where: c => cssLine(c, /figcaption/i) ?? lastLine(c),
      hints: [
        'Подпись к изображению – служебный текст, и его отличают от основного не только кеглем. Короткая строка прописными читается нормально, но заглавные буквы в таком наборе стоят слишком тесно.',
        'В правиле для `figcaption` задайте `text-transform: uppercase` и добавьте `letter-spacing` в единицах `em`: от `0.05em` до `0.1em`. Единица `em` нужна, чтобы интервал следовал за кеглем подписи.',
        'Образец: `figcaption { text-transform: uppercase; letter-spacing: 0.08em; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    else css = stripDecls(css, literalLeadingDecls(c));
    css = `${css.replace(/\s*$/, '')}\n\n${TEXT_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Почему интерлиньяж задают числом без единицы измерения?',
      options: [
        'Потомки считают его от своего кегля',
        'Единицы в этом свойстве поддерживает не каждый браузер',
        'Иначе интерлиньяж перестаёт наследоваться потомками',
        'Браузер округляет такие значения до целых пикселей'
      ],
      correct: 0,
      explain: 'Наследуется само число, и каждый элемент умножает его на свой кегль. Записанное в пикселях значение достаётся потомкам готовым, и у крупного заголовка строки накладываются друг на друга.'
    },
    {
      q: 'Что задаёт мера строки?',
      options: [
        'Число знаков в строке',
        'Расстояние между строками внутри абзаца',
        'Ширину окна, при которой меняется раскладка',
        'Количество строк в абзаце до переноса'
      ],
      correct: 0,
      explain: 'Читаемая мера основного текста – от 45 до 75 знаков вместе с пробелами. Поэтому её задают в единицах `ch`, привязанных к ширине знака текущего шрифта, а не в пикселях.'
    },
    {
      q: 'Что нужно, чтобы `hyphens: auto` расставил переносы?',
      options: [
        'Атрибут `lang` у документа',
        'Выравнивание текста по формату значением `justify`',
        'Свойство `overflow-wrap` со значением `break-word`',
        'Шрифт, в котором есть знак мягкого переноса'
      ],
      correct: 0,
      explain: 'Браузер делит слова по словарю того языка, который указан в разметке. Без `lang="ru"` переносов в русском тексте не будет.'
    },
    {
      q: 'Что делает `text-wrap: balance`?',
      options: [
        'Выравнивает длину строк заголовка',
        'Растягивает заголовок на всю ширину контейнера',
        'Переносит длинные слова по слогам автоматически',
        'Делает одинаковыми интервалы между всеми словами'
      ],
      correct: 0,
      explain: 'Браузер сам выбирает места переноса так, чтобы строки получились примерно равными. Значение рассчитано на короткие блоки – заголовки и подписи; для абзацев есть `pretty`.'
    },
    {
      q: 'Почему тексту прописными добавляют `letter-spacing`?',
      options: [
        'Без разрядки они читаются хуже',
        'Иначе браузер уменьшает их кегль наполовину',
        'Свойство `text-transform` само убирает интервалы',
        'Прописные буквы наследуют интервал от родителя'
      ],
      correct: 0,
      explain: 'Заглавные буквы нарисованы с расчётом на соседство со строчными, и в наборе из одних заглавных стоят слишком тесно. Разрядку от `0.05em` до `0.1em` задают в `em`, чтобы она следовала за кеглем.'
    }
  ],

  passScore: 0.8
};
