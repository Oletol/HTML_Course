/* ==================================================================
   Шаг css-08 · Шрифты
   Модуль «CSS: оформление». Продолжает оба файла шага css-07
   (starter: previous для HTML и CSS).

   Что делает студент:
   – подключает основной шрифт файлами woff2 через @font-face:
     начертания 400 и 700, латиница и кириллица отдельными
     правилами с unicode-range, font-display: swap;
   – подключает акцентный шрифт для заголовков;
   – выносит шрифтовые стеки в токены --font-base и --font-display
     на :root в слое base;
   – задаёт body основной шрифт, заголовкам h1 и h2 – акцентный.

   Файлы шрифтов лежат в папке fonts/ курса, поэтому в url()
   указывается путь fonts/<файл>.woff2. Окно результата собирается
   из srcdoc, относительные адреса считаются от адреса курса –
   так же, как изображения из assets/ в предыдущих шагах.

   Проверки по результату работают с FontFaceSet окна измерения:
   m.doc.fonts.load(spec, text) загружает подходящие начертания и
   возвращает их список. Пустой список означает, что @font-face
   для такого семейства не объявлен; исключение – что файл по
   указанному адресу не загрузился.

   Помощники для токенов (isRootRule, baseTokens) и удаление
   объявлений (stripDecls) живут в shared.js: ими пользуются
   и соседние шаги.
   ================================================================== */

import { diagnoseCss, parseCss } from '../../js/cssvalidator.js';
import {
  linked, syntax, cssLine, lastLine, declFor, isRootRule, baseTokens,
  stripDecls, addToHead, STYLE_LINK
} from './shared.js';

/* Стек считается законченным, если последнее имя – родовое семейство */
const GENERIC = /(^|,)\s*(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded)\s*$/i;

/* ---------- Имена семейств ---------- */

const unquote = s => String(s ?? '').trim().replace(/^["']|["']$/g, '').trim();
const norm = s => unquote(s).toLowerCase().replace(/\s+/g, ' ');

/* Первое семейство стека: именно его браузер пробует первым.
   Для сравнения имя приводится к нижнему регистру, для запроса
   к FontFaceSet сохраняется в том виде, в каком его написал студент. */
const firstFamily = value => norm(String(value ?? '').split(',')[0]);
const rawFamily = value => unquote(String(value ?? '').split(',')[0]);

/* ---------- Правила @font-face ---------- */

const WOFF2 = /format\(\s*["']?woff2["']?\s*\)/i;
const srcFile = src => (String(src).match(/url\(\s*["']?([^"')]+)["']?\s*\)/i) || [])[1] || '';

/* Дескрипторы каждого правила @font-face таблицы стилей */
function fontFaces(c) {
  const map = new Map();
  for (const d of c.css.decls) {
    const rule = d.rule;
    if (!rule || !/^@font-face\b/i.test(rule.prelude || '')) continue;
    if (!map.has(rule)) map.set(rule, { line: rule.line, decls: [] });
    map.get(rule).decls.push(d);
  }
  return [...map.values()].map(face => {
    const at = prop => {
      const list = face.decls.filter(d => d.prop.toLowerCase() === prop);
      return list.length ? list[list.length - 1].value.trim() : '';
    };
    const raw = at('font-weight').toLowerCase();
    return {
      line: face.line,
      family: norm(at('font-family')),
      weight: raw === 'bold' ? '700' : raw === 'normal' || raw === '' ? '400' : raw,
      style: at('font-style').toLowerCase() || 'normal',
      src: at('src'),
      display: at('font-display').toLowerCase(),
      range: at('unicode-range')
    };
  }).filter(f => f.family);
}

const facesOf = (c, family) => fontFaces(c).filter(f => f.family === norm(family));

/* Подходит ли начертание для запрошенной насыщенности.
   Диапазон «400 700» – переменный шрифт, он покрывает обе. */
function coversWeight(face, want) {
  const nums = (face.weight.match(/\d+/g) || []).map(Number);
  if (!nums.length) return false;
  if (nums.length >= 2) return want >= Math.min(...nums) && want <= Math.max(...nums);
  return nums[0] === want;
}

const isVariable = face => (face.weight.match(/\d+/g) || []).length >= 2;

/* Файлы начертания загрузились: список загруженных FontFace.
   Текст передаётся, чтобы браузер затребовал нужные подмножества. */
async function loadFaces(m, spec, text) {
  try {
    const list = await m.doc.fonts.load(spec, (text || '').trim() || 'Аа Bb');
    return list.filter(f => f.status === 'loaded');
  } catch { return []; }
}

/* ---------- Правильный вариант ---------- */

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

/* Комментарии решения: при повторной вставке они убираются вместе со своими правилами */
const NOTE_FACES = [
  '/* Шрифты проекта: одно правило на начертание и подмножество.',
  '   Файлы лежат в папке fonts/, адрес в url() указан от корня сайта. */'
].join('\n');
const NOTE_TOKENS = '/* Шрифтовые стеки проекта: роль, а не название шрифта */';
const NOTE_HEADINGS = '/* Заголовки верхних уровней набраны акцентным шрифтом */';

const FONT_FACES = [
  NOTE_FACES,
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

const FONT_RULES = [
  '@layer base {',
  '  :root {',
  `    ${NOTE_TOKENS}`,
  '    --font-base: "PT Sans", Arial, sans-serif;',
  '    --font-display: "Oswald", "PT Sans", Arial, sans-serif;',
  '  }',
  '',
  '  body {',
  '    font-family: var(--font-base);',
  '  }',
  '',
  `  ${NOTE_HEADINGS}`,
  '  :where(h1, h2) {',
  '    font-family: var(--font-display);',
  '  }',
  '}'
].join('\n');

/* Если таблица стилей пустая или с ошибками – начать с результата шага 7 */
function baseCss(title) {
  return [
    `/* ${title} – основная таблица стилей */`,
    '',
    '@layer reset, base, components;',
    '',
    '@layer reset {',
    '  *,',
    '  *::before,',
    '  *::after {',
    '    box-sizing: border-box;',
    '  }',
    '',
    '  body {',
    '    margin: 0;',
    '  }',
    '',
    '  :where(h1, h2, h3, h4, p, ul, ol, figure, blockquote) {',
    '    margin-block: 0;',
    '  }',
    '',
    '  :where(img, video, iframe) {',
    '    display: block;',
    '    max-width: 100%;',
    '  }',
    '',
    '  :where(input, button, textarea, select) {',
    '    font: inherit;',
    '  }',
    '}',
    '',
    '@layer base {',
    '  :root {',
    '    color-scheme: light dark;',
    '',
    '    --color-bg: #FBFBFD;',
    '    --color-text: #14161E;',
    '    --color-accent: #1A40E7;',
    '    --color-surface: #E7EAFD;',
    '    --color-note: #8A1C1C;',
    '    --color-footer-bg: #14161E;',
    '    --color-footer-text: #F3F5FE;',
    '  }',
    '',
    '  @media (prefers-color-scheme: dark) {',
    '    :root {',
    '      --color-bg: #14161E;',
    '      --color-text: #F3F5FE;',
    '      --color-accent: #A9BCFF;',
    '      --color-surface: #1E2233;',
    '      --color-note: #FFB4A9;',
    '      --color-footer-bg: #0B0C12;',
    '      --color-footer-text: #F3F5FE;',
    '    }',
    '  }',
    '',
    '  body {',
    '    color: var(--color-text);',
    '    background-color: var(--color-bg);',
    '  }',
    '',
    '  p {',
    '    line-height: 1.5;',
    '  }',
    '',
    '  :where(ul, ol) {',
    '    padding-inline-start: 1.5em;',
    '  }',
    '}',
    '',
    '@layer components {',
    '  h1 {',
    '    color: var(--color-accent);',
    '  }',
    '',
    '  main a {',
    '    color: var(--color-accent);',
    '  }',
    '',
    '  header {',
    '    background-image: linear-gradient(to bottom, var(--color-surface), var(--color-bg));',
    '  }',
    '',
    '  .lead {',
    '    background-color: var(--color-surface);',
    '  }',
    '',
    '  .note {',
    '    color: var(--color-note);',
    '    background-color: color-mix(in oklab, var(--color-note) 8%, transparent);',
    '  }',
    '',
    '  footer {',
    '    color: var(--color-footer-text);',
    '    background-color: var(--color-footer-bg);',
    '  }',
    '',
    '  footer a {',
    '    color: currentColor;',
    '  }',
    '}',
    ''
  ].join('\n');
}

/* Всё, что в таблице стилей относится к шрифтам: правила @font-face, шрифтовые
   токены на :root, объявления font-family (стеком или через var()) и сокращённая
   запись font. Решение заменяет это целиком, поэтому прежние попытки студента –
   неполные @font-face, токены с другими именами, повторная вставка решения –
   не конфликтуют с новыми правилами и не накапливаются. */
const fontDecls = parsed => parsed.decls.filter(d => {
  const prop = d.prop.toLowerCase();
  const value = d.value.trim();
  if (/^@font-face\b/i.test(d.rule?.prelude || '')) return true;
  if (prop === 'font-family') return !/^inherit$/i.test(value);
  if (prop === 'font') return !/^inherit$/i.test(value);
  return prop.startsWith('--') && isRootRule(d.rule) && (/^--font/i.test(prop) || GENERIC.test(value));
});

/* Правила @font-face ставятся после объявления слоёв, до самих слоёв */
function withFontFaces(css, block) {
  const m = css.match(/^[ \t]*@layer\b[^{};]*;[ \t]*$/m);
  if (!m) return `${block}\n\n${css}`;
  const i = m.index + m[0].length;
  return `${css.slice(0, i)}\n\n${block}${css.slice(i)}`;
}

export default {
  title: 'Шрифты',
  files: ['html', 'css'],

  theory: `
<h2>Шрифты</h2>
<p class="lead">С первого шага модуля у страницы задан стек <code>font-family: "PT Sans", Arial, sans-serif</code>. Правило называет шрифт, но не загружает его: на машине, где PT Sans не установлен, текст рисуется шрифтом Arial, и вид страницы зависит от того, что стоит у посетителя. Чтобы оформление не зависело от чужих настроек, файл шрифта подключают к таблице стилей.</p>

<h3>Шрифтовой стек</h3>
<p>Свойство <code>font-family</code> принимает не один шрифт, а список. Браузер идёт по нему слева направо и берёт первое семейство, которое может использовать: подключённое правилом <code>@font-face</code> или установленное в системе. Имя из нескольких слов записывают в кавычках, чтобы не спутать его с ключевым словом.</p>
<p>Последним в стеке стоит родовое семейство. Это не название шрифта, а указание подобрать что-нибудь подходящего рода из набора браузера. Без него при недоступных файлах текст получит шрифт по умолчанию, который к оформлению страницы отношения не имеет.</p>
<table class="rubric">
  <caption>Родовые семейства</caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Что подбирает браузер</th></tr>
  </thead>
  <tbody>
    <tr><td><code>sans-serif</code></td><td>шрифт без засечек</td></tr>
    <tr><td><code>serif</code></td><td>шрифт с засечками</td></tr>
    <tr><td><code>monospace</code></td><td>шрифт с одинаковой шириной знаков, для кода</td></tr>
    <tr><td><code>cursive</code>, <code>fantasy</code></td><td>рукописный и декоративный; результат непредсказуем</td></tr>
    <tr><td><code>system-ui</code></td><td>шрифт интерфейса операционной системы</td></tr>
  </tbody>
</table>
<p>Значение <code>system-ui</code> решает отдельную задачу: страница набирается тем же шрифтом, что окна и меню системы, ничего не загружается, и текст виден сразу. Так оформляют интерфейсы, где важна скорость, а не собственный характер; сайту проекта нужен свой шрифт.</p>

<h3>Правило @font-face</h3>
<p>Правило <code>@font-face</code> не применяет шрифт, а объявляет новое семейство: связывает имя с файлом. Применяется семейство как обычно, через <code>font-family</code>.</p>
<pre><code>@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}</code></pre>
<ul class="parts">
  <li><code class="parts__tag">font-family</code>Имя семейства, под которым файл станет доступен таблице стилей. Его придумывает автор; совпадение с настоящим названием шрифта удобно, но не обязательно.</li>
  <li><code class="parts__tag">src</code>Адрес файла и его формат. Функция <code>format()</code> позволяет браузеру отбросить неподдерживаемый файл, не скачивая его.</li>
  <li><code class="parts__tag">font-weight</code>Насыщенность, которая лежит в файле. Браузер возьмёт это правило, когда у элемента вычислится такое же значение.</li>
  <li><code class="parts__tag">font-style</code>Прямое или курсивное начертание: <code>normal</code> либо <code>italic</code>.</li>
  <li><code class="parts__tag">font-display</code>Что показывать, пока файл загружается.</li>
  <li><code class="parts__tag">unicode-range</code>Диапазон символов, за которые отвечает файл.</li>
</ul>
<p>Дескрипторы <code>font-weight</code> и <code>font-style</code> внутри <code>@font-face</code> – не оформление, а описание файла. Они не делают текст полужирным, а сообщают браузеру, какой файл брать, когда полужирный понадобится.</p>

<h3>Одно начертание – один файл</h3>
<p>Шрифт поставляется начертаниями: обычное, полужирное, курсивное. Каждое лежит в своём файле, и каждому нужно своё правило <code>@font-face</code> – с тем же именем семейства и другим значением <code>font-weight</code> или <code>font-style</code>.</p>
<pre><code>@font-face {
  font-family: "PT Sans";
  font-weight: 400;
  src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2");
}

@font-face {
  font-family: "PT Sans";
  font-weight: 700;
  src: url(fonts/pt-sans-cyrillic-700-normal.woff2) format("woff2");
}</code></pre>
<p>Если полужирный файл не подключён, браузер не откажется рисовать <code>strong</code> и заголовки: он подделает начертание, механически утолщив контуры обычного. Такое утолщение называют синтетическим, и оно заметно – штрихи становятся неровными, внутрибуквенный просвет затягивается. То же происходит с курсивом: вместо настоящего курсивного рисунка буквы просто наклоняются.</p>
<p>Запретить подделку можно свойством <code>font-synthesis</code>: значение <code>none</code> оставит текст обычным начертанием вместо искажённого. Приём удобен для проверки – если после запрета полужирный текст перестал отличаться от обычного, значит, файл начертания не подключён.</p>

<h3>Подмножества и unicode-range</h3>
<p>Файл шрифта со всеми письменностями весит сотни килобайт, а странице обычно нужны две: латиница и кириллица. Поэтому шрифт разбивают на подмножества, каждое подключают отдельным правилом и указывают, за какие символы оно отвечает.</p>
<pre><code>@font-face {
  font-family: "PT Sans";
  font-weight: 400;
  src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "PT Sans";
  font-weight: 400;
  src: url(fonts/pt-sans-latin-400-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+2000-206F, U+2122;
}</code></pre>
<p>Браузер смотрит, какие символы действительно встретились на странице, и скачивает только те файлы, которые за них отвечают: на странице без латиницы латинский файл не загрузится вовсе. Правила с одинаковым именем семейства при этом не спорят друг с другом – они описывают разные части одного шрифта.</p>
<p>Шрифты курса лежат в папке <code>fonts/</code> и распространяются по лицензии SIL Open Font License, её текст хранится рядом с файлами. Шрифт – такой же объект авторского права, как изображение: перед публикацией сайта лицензию проверяют, а файл кладут в репозиторий проекта вместе с ней.</p>

<h3>Что видно, пока шрифт загружается</h3>
<p>Файл шрифта браузер запрашивает после того, как разберёт таблицу стилей и поймёт, что шрифт нужен. До конца загрузки текст либо не показан, либо набран запасным шрифтом. Первое поведение называют FOIT (невидимый текст), второе – FOUT (подмена шрифта). Выбор делает дескриптор <code>font-display</code>.</p>
<table class="rubric">
  <caption>Значения font-display</caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Поведение</th></tr>
  </thead>
  <tbody>
    <tr><td><code>block</code></td><td>текст скрыт до трёх секунд, затем запасной шрифт</td></tr>
    <tr><td><code>swap</code></td><td>текст сразу виден запасным шрифтом и заменяется после загрузки</td></tr>
    <tr><td><code>fallback</code></td><td>короткая пауза, затем запасной; поздняя загрузка уже не применяется</td></tr>
    <tr><td><code>optional</code></td><td>браузер вправе вообще не использовать файл при медленной сети</td></tr>
    <tr><td><code>auto</code></td><td>решает браузер; на практике близко к <code>block</code></td></tr>
  </tbody>
</table>
<p>Для основного текста берут <code>swap</code>: читать можно сразу, а подмена шрифта мешает меньше, чем пустое место на месте абзаца. Цена приёма – сдвиг строк в момент замены, потому что у запасного шрифта другие пропорции знаков. Сдвиг уменьшают подбором близкого по рисунку запасного шрифта и дескрипторами <code>size-adjust</code>, <code>ascent-override</code>, <code>descent-override</code>, которые подгоняют метрики запасного семейства под основное.</p>

<div class="callout callout--code">
  <strong class="callout__title">Форматы файлов</strong>
  <p>Сегодня подключают один формат – <code>woff2</code>: это тот же шрифт со сжатием, рассчитанным на контуры букв, и он поддерживается всеми браузерами, которые вообще понимают <code>@font-face</code>. Форматы <code>woff</code>, <code>ttf</code>, <code>otf</code>, <code>eot</code> и <code>svg</code> перечисляли в <code>src</code> ради старых браузеров; сейчас это лишние строки. Файл <code>ttf</code> или <code>otf</code>, скачанный из коллекции шрифтов, перед подключением переводят в <code>woff2</code>.</p>
</div>

<h3>Переменные шрифты</h3>
<p>Переменный шрифт держит в одном файле не одно начертание, а непрерывный диапазон: от тонкого до жирного, иногда ещё и по ширине или наклону. Такой файл подключают одним правилом, а диапазон указывают в дескрипторе двумя значениями.</p>
<pre><code>@font-face {
  font-family: "Inter var";
  font-weight: 100 900;
  src: url(fonts/inter-variable.woff2) format("woff2");
}</code></pre>
<p>После этого запись <code>font-weight: 530</code> даёт настоящее начертание, а не подделку, и на все насыщенности уходит одна загрузка. Переменный файл тяжелее одного статического, но легче трёх-четырёх, поэтому выигрыш появляется, когда проекту нужно больше двух начертаний.</p>

<h3>Шрифты в токенах</h3>
<p>Стек повторяется в правилах так же, как раньше повторялся цвет, и выносится в токены по тому же правилу: имя описывает роль, а не название шрифта.</p>
<pre><code>@layer base {
  :root {
    --font-base: "PT Sans", Arial, sans-serif;
    --font-display: "Oswald", "PT Sans", Arial, sans-serif;
    --font-mono: "JetBrains Mono", ui-monospace, monospace;
  }

  body {
    font-family: var(--font-base);
  }

  :where(h1, h2) {
    font-family: var(--font-display);
  }
}</code></pre>
<p>Трёх токенов хватает небольшому проекту: основной текст, заголовки, код и технические данные. Акцентный шрифт применяют к заголовкам верхних уровней, а не ко всему тексту: плотные и узкие рисунки хороши в крупном кегле и утомительны в абзаце. Запасным для акцентного стека ставят основной шрифт – тогда до загрузки заголовок набран шрифтом проекта, а не случайным.</p>
<p>Правило <code>@font-face</code> в каскадном слое не нуждается: слои управляют приоритетом правил, а объявление семейства ни с чем не конкурирует. Его место – начало файла, сразу после объявления слоёв.</p>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>шрифт назван в <code>font-family</code>, но не подключён правилом <code>@font-face</code>: страница держится на том, что он установлен у автора;</li>
    <li>в <code>url()</code> указан неверный путь; браузер молча берёт запасной шрифт, и ошибку видно только во вкладке «Сеть»;</li>
    <li>подключено одно начертание, и полужирный текст браузер подделывает;</li>
    <li>стек не заканчивается родовым семейством;</li>
    <li>не указан <code>font-display</code>, и до загрузки текст не виден;</li>
    <li>подключены все начертания и письменности разом, на страницу приходит около мегабайта шрифтов;</li>
    <li>акцентным шрифтом набран весь текст страницы, а не заголовки.</li>
  </ul>
</div>
`,

  task: [
    'Подключите шрифты проекта файлами и опишите их токенами: основной шрифт для текста, акцентный для заголовков.',
    'Во вкладке `style.css` объявите правила `@font-face` для основного шрифта: начертания 400 и 700, латиница и кириллица отдельными правилами с `unicode-range`, во всех – `format("woff2")` и `font-display: swap`. Файлы лежат в папке курса `fonts/`: `pt-sans-cyrillic-400-normal.woff2`, `pt-sans-latin-400-normal.woff2` и те же имена с `700`. Так же подключите акцентный шрифт – `oswald-cyrillic-700-normal.woff2` и `oswald-latin-700-normal.woff2`. Затем объявите в слое `base` на `:root` токены `--font-base` и `--font-display`, стеки которых заканчиваются родовым семейством, и примените их: `body` набирается основным шрифтом, заголовки `h1` и `h2` – акцентным.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'faceBase',
      label: 'Основной шрифт подключён файлами: `@font-face` с `format("woff2")`, `font-display: swap` и подмножествами по `unicode-range`',
      test: async c => {
        const m = await c.measure(1280);
        const body = m.q('body');
        if (!body) return false;
        const raw = rawFamily(m.cs(body).fontFamily);
        const family = norm(raw);
        const regular = facesOf(c, family).filter(f => coversWeight(f, 400));
        if (regular.length < 2) return false;
        if (!regular.every(f => WOFF2.test(f.src) && /\.woff2\b/i.test(srcFile(f.src)))) return false;
        if (!regular.every(f => f.display === 'swap')) return false;
        if (!regular.every(f => /U\+/i.test(f.range))) return false;
        if (new Set(regular.map(f => srcFile(f.src))).size < 2) return false;
        const loaded = await loadFaces(m, `400 1em "${raw}"`, 'Аа Bb');
        return loaded.length >= 2;
      },
      where: c => cssLine(c, /@font-face/i) ?? cssLine(c, /font-family/i) ?? lastLine(c),
      hints: [
        'Шрифт, названный в `font-family`, браузер не загружает: он ищет его среди установленных. Файл подключает отдельное правило `@font-face`, которое связывает имя семейства с адресом файла.',
        'Для основного шрифта нужны два правила с одним именем семейства: одно для кириллицы, другое для латиницы. В каждом – `src` с `url()` и `format("woff2")`, `font-display: swap`, чтобы текст был виден во время загрузки, и `unicode-range` с диапазоном символов файла. Проверьте путь: файлы лежат в папке `fonts/`.',
        'Образец: `@font-face { font-family: "PT Sans"; font-style: normal; font-weight: 400; font-display: swap; src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2"); unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }` и такое же правило для файла `pt-sans-latin-400-normal.woff2` с латинским диапазоном.'
      ]
    },
    {
      id: 'boldFace',
      label: 'Полужирное начертание подключено своим файлом, и полужирный текст не подделан',
      test: async c => {
        const m = await c.measure(1280);
        const body = m.q('body');
        if (!body) return false;
        const raw = rawFamily(m.cs(body).fontFamily);
        const family = norm(raw);
        const faces = facesOf(c, family);
        const regular = faces.filter(f => coversWeight(f, 400));
        const bold = faces.filter(f => coversWeight(f, 700));
        if (!regular.length || !bold.length) return false;
        if (!bold.every(f => WOFF2.test(f.src))) return false;
        if (!faces.some(isVariable)) {
          const files = new Set(regular.map(f => srcFile(f.src)));
          if (!bold.some(f => !files.has(srcFile(f.src)))) return false;
        }
        /* Полужирный элемент основного шрифта: strong, b, заголовок третьего и ниже, ячейка-заголовок.
           Если на странице таких нет, достаточно того, что начертание 700 подключено и загружается. */
        const el = m.q('main strong') || m.q('strong') || m.q('b') || m.q('h3') || m.q('h4') || m.q('th');
        if (el) {
          if (firstFamily(m.cs(el).fontFamily) !== family) return false;
          if (Number(m.cs(el).fontWeight) < 600) return false;
        }
        const loaded = await loadFaces(m, `700 1em "${raw}"`, el ? el.textContent : 'Аа Bb');
        return loaded.length > 0;
      },
      where: c => cssLine(c, /font-weight\s*:\s*700/i) ?? cssLine(c, /@font-face/i) ?? lastLine(c),
      hints: [
        'Полужирный текст на странице есть и без подключённого начертания: браузер утолщает контуры обычного шрифта сам, и буквы искажаются. Настоящее начертание лежит в отдельном файле.',
        'Нужны ещё два правила `@font-face` с тем же именем семейства, но с `font-weight: 700` и файлами `pt-sans-cyrillic-700-normal.woff2` и `pt-sans-latin-700-normal.woff2`. Дескриптор `font-weight` внутри `@font-face` ничего не оформляет: он сообщает браузеру, когда взять этот файл.',
        'Образец: `@font-face { font-family: "PT Sans"; font-style: normal; font-weight: 700; font-display: swap; src: url(fonts/pt-sans-cyrillic-700-normal.woff2) format("woff2"); unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116; }`'
      ]
    },
    {
      id: 'fontTokens',
      label: 'В слое `base` у `:root` объявлены два шрифтовых токена, и стеки заканчиваются родовым семейством',
      test: c => {
        const stacks = baseTokens(c).filter(d => GENERIC.test(d.value));
        if (stacks.length < 2) return false;
        if (new Set(stacks.map(d => firstFamily(d.value))).size < 2) return false;
        const names = new Set(stacks.map(d => d.prop));
        const used = c.css.decls.filter(d => d.prop.toLowerCase() === 'font-family' &&
          [...names].some(n => new RegExp(`var\\(\\s*${n}\\b`).test(d.value)));
        return used.length >= 2;
      },
      where: c => cssLine(c, /--font/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Стек шрифтов – такое же решение проекта, как цвет, и записывается один раз токеном на `:root` в слое `base`. Имя описывает роль: основной шрифт и шрифт заголовков.',
        'Токенов нужно два, и первое семейство в них разное. Каждый стек заканчивается родовым семейством – `sans-serif`, `serif` или `monospace`, – иначе при незагруженном файле браузер подберёт шрифт по умолчанию. После объявления оба токена читаются через `var()` в правилах оформления.',
        'Образец: `:root { --font-base: "PT Sans", Arial, sans-serif; --font-display: "Oswald", "PT Sans", Arial, sans-serif; }`'
      ]
    },
    {
      id: 'baseApplied',
      label: 'Текст страницы набран основным шрифтом через `var(--font-base)`',
      test: async c => {
        const decl = declFor(c, 'body', 'font-family');
        const name = (String(decl?.value || '').match(/var\(\s*(--[\w-]+)/) || [])[1];
        if (!name) return false;
        const token = baseTokens(c).find(d => d.prop === name);
        if (!token || !GENERIC.test(token.value)) return false;
        const m = await c.measure(1280);
        const body = m.q('body');
        const p = m.q('main p') || m.q('p');
        if (!body || !p) return false;
        const raw = rawFamily(m.cs(body).fontFamily);
        const family = norm(raw);
        if (!facesOf(c, family).length) return false;
        if (firstFamily(m.cs(p).fontFamily) !== family) return false;
        const loaded = await loadFaces(m, `400 1em "${raw}"`, p.textContent);
        return loaded.length > 0;
      },
      where: c => cssLine(c, /\bbody\s*\{/i) ?? cssLine(c, /font-family/i) ?? lastLine(c),
      hints: [
        'Объявленное правилом `@font-face` семейство само собой не применяется: оно только становится доступно таблице стилей. Шрифт страницы задаётся у `body` и наследуется всем содержимым.',
        'В правиле `body` значение `font-family` должно читать токен основного шрифта через `var()`, а записанный напрямую стек из прошлых шагов – исчезнуть. Имя семейства в токене пишется так же, как в `@font-face`, включая кавычки и регистр.',
        'Образец: `body { font-family: var(--font-base); }` в слое `base`.'
      ]
    },
    {
      id: 'displayApplied',
      label: 'Заголовки `h1` и `h2` набраны акцентным шрифтом через `var(--font-display)`',
      test: async c => {
        const m = await c.measure(1280);
        const body = m.q('body');
        const h1 = m.q('h1');
        const h2 = m.q('h2');
        if (!body || !h1 || !h2) return false;
        const base = firstFamily(m.cs(body).fontFamily);
        const displayRaw = rawFamily(m.cs(h1).fontFamily);
        const display = norm(displayRaw);
        if (!display || display === base) return false;
        if (firstFamily(m.cs(h2).fontFamily) !== display) return false;
        const named = c.css.decls.some(d => d.prop.toLowerCase() === 'font-family' &&
          /var\(\s*--/.test(d.value) && (d.rule?.selectors || []).some(s => /\bh1\b|\bh2\b/i.test(s)));
        if (!named) return false;
        const faces = facesOf(c, display);
        if (!faces.length || !faces.every(f => WOFF2.test(f.src) && f.display === 'swap')) return false;
        const loaded = await loadFaces(m, `${m.cs(h1).fontWeight} 1em "${displayRaw}"`, h1.textContent);
        return loaded.length > 0;
      },
      where: c => cssLine(c, /--font-display/i) ?? cssLine(c, /\bh1\b/i) ?? lastLine(c),
      hints: [
        'Акцентный шрифт подключается так же, как основной: правила `@font-face` для кириллицы и латиницы, файлы `oswald-cyrillic-700-normal.woff2` и `oswald-latin-700-normal.woff2` из папки `fonts/`.',
        'Применяется он только к заголовкам верхних уровней: правило для `h1` и `h2` читает токен акцентного шрифта через `var()`. Первое семейство этого стека должно отличаться от основного, иначе заголовки останутся набранными шрифтом текста. В шрифте Oswald есть начертание 700, а заголовки полужирные по умолчанию.',
        'Образец: `:where(h1, h2) { font-family: var(--font-display); }` в слое `base`.'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (css.trim() && !diagnoseCss(css).length) {
      css = [NOTE_FACES, NOTE_TOKENS, NOTE_HEADINGS].reduce((t, note) => t.split(note).join(''), css);
      css = stripDecls(css, fontDecls(parseCss(css))).replace(/^[ \t]+$/gm, '');
      /* Если после очистки таблица стилей стала некорректной, начинаем с результата шага 7 */
      if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    } else {
      css = baseCss(title);
    }
    css = withFontFaces(css, FONT_FACES);
    css = `${css.replace(/\s*$/, '')}\n\n${FONT_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Зачем правилу `@font-face` дескриптор `unicode-range`?',
      options: [
        'Браузер скачивает только нужные подмножества',
        'Он включает в шрифте лигатуры и дробные числа',
        'Без него браузер не распознаёт формат `woff2`',
        'Он задаёт язык страницы для проверки орфографии'
      ],
      correct: 0,
      explain: 'Диапазон сообщает, за какие символы отвечает файл. Браузер смотрит, какие символы встретились на странице, и загружает только те файлы, которые для них нужны.'
    },
    {
      q: 'Что делает `font-display: swap`?',
      options: [
        'Текст сразу виден запасным шрифтом',
        'Текст скрыт, пока файл шрифта не загрузится',
        'Браузер меняет местами начертания 400 и 700',
        'Файл шрифта загружается после отрисовки страницы'
      ],
      correct: 0,
      explain: 'До конца загрузки текст набран запасным шрифтом из стека, после – заменяется основным. Цена приёма – сдвиг строк в момент замены.'
    },
    {
      q: 'Почему каждое начертание подключают отдельным правилом `@font-face`?',
      options: [
        'В одном файле лежит одно начертание',
        'Так правило получает больший вес в каскаде',
        'Иначе дескриптор `src` нельзя записать с `format()`',
        'Полужирный текст иначе не наследуется потомками'
      ],
      correct: 0,
      explain: 'Правило связывает имя семейства с одним файлом и описывает его дескрипторами. Если файл с насыщенностью 700 не подключён, браузер подделает полужирный, утолщив обычное начертание.'
    },
    {
      q: 'Чем заканчивают шрифтовой стек?',
      options: [
        'Родовым семейством, например `sans-serif`',
        'Именем шрифта, установленного в системе',
        'Ключевым словом `inherit` для наследования',
        'Самым редким шрифтом из перечисленных'
      ],
      correct: 0,
      explain: 'Родовое семейство – последняя ступень подбора: браузер возьмёт шрифт нужного рода из своего набора. Без него при недоступных файлах применяется шрифт по умолчанию.'
    },
    {
      q: 'Что даёт перенос стека в токен `--font-base`?',
      options: [
        'Стек записан один раз и меняется в одном месте',
        'Шрифт загружается раньше остальных ресурсов',
        'Правило `@font-face` применяется ко всей странице',
        'Браузер наследует шрифт вложенным элементам'
      ],
      correct: 0,
      explain: 'Токен хранит решение проекта, а правила ссылаются на него. Замена шрифта сводится к одной строке; наследование и загрузку токен не меняет.'
    }
  ],

  passScore: 0.8
};
