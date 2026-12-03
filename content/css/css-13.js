/* ==================================================================
   Шаг css-13 · Декоративные эффекты
   Модуль «CSS: оформление». Продолжает оба файла шага css-12
   (starter: previous для HTML и CSS). Последний учебный шаг модуля.

   Что делает студент:
   – объявляет в слое base на :root шкалу скруглений и шкалу
     возвышения, вынося цвет тени отдельным токеном;
   – переобъявляет токены тени в тёмной теме: на тёмном фоне
     тень той же плотности не читается;
   – скругляет медиа по шкале и обрезает содержимое контейнера
     по скруглению;
   – задаёт медиа возвышение из шкалы;
   – задаёт изображению с прозрачным фоном тень фильтром
     drop-shadow вместо box-shadow.

   Проверки читают разобранную таблицу стилей (какие токены
   объявлены и прочитаны) и вычисленные стили в окне измерения:
   радиусы всех четырёх углов, обрезку содержимого, разбор самой
   тени по смещениям, размытию и прозрачности.

   Последняя проверка измеряет страницу дважды, при светлой и
   тёмной теме (c.measure(1280, { theme: 'dark' })): вычисленная
   тень в двух темах должна отличаться.

   Правильный вариант дописывает правила шага; разметку он не
   меняет, кроме подключения таблицы стилей.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, lastLine, baseTokens, addToHead, STYLE_LINK } from './shared.js';

/* ---------- Значения ---------- */

/* Число с единицей измерения: перед числом не должно стоять буквы
   или точки, иначе «0.375rem» прочитается как «375rem». */
const LENGTH = /(^|[^a-z0-9.])\d*\.?\d+\s*(rem|em|px|ch|%)\b/i;
const COLOR = /(rgba?|hsla?|oklch|oklab|color-mix|currentcolor|#[0-9a-f]{3})/i;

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

/* Разделить значение по запятым верхнего уровня: запятые внутри
   скобок принадлежат функциям цвета и градиентам */
function splitTop(value) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of String(value ?? '')) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

/* ---------- Токены ---------- */

const RADIUS_PROPS = [
  'border-radius',
  'border-start-start-radius', 'border-start-end-radius',
  'border-end-start-radius', 'border-end-end-radius',
  'border-top-left-radius', 'border-top-right-radius',
  'border-bottom-left-radius', 'border-bottom-right-radius'
];

const SHADOW_PROPS = ['box-shadow'];

/* Имена токенов, прочитанных в перечисленных свойствах */
const usedIn = (c, props) => new Set(c.css.decls
  .filter(d => props.includes(d.prop.trim().toLowerCase()))
  .flatMap(d => [...String(d.value).matchAll(/var\(\s*(--[\w-]+)/g)].map(x => x[1])));

/* Объявленные в слое base токены, которые действительно прочитаны.
   Токен, переобъявленный в тёмной теме, считается один раз:
   остаётся последнее объявление. */
function scaleTokens(c, props) {
  const used = usedIn(c, props);
  const byProp = new Map();
  for (const d of baseTokens(c)) if (used.has(d.prop)) byProp.set(d.prop, d.value);
  return [...byProp].map(([prop, value]) => ({ prop, value: expand(c, value).trim() }));
}

/* ---------- Разбор тени ---------- */

/* Вычисленная тень по слоям: смещения, размытие, растяжение,
   прозрачность цвета. Браузер отдаёт цвет первым и все длины
   в пикселях, поэтому длины читаются по порядку. */
function shadowLayers(value) {
  const text = String(value ?? '').trim();
  if (!text || text === 'none') return [];
  return splitTop(text).map(part => {
    const lengths = [...part.matchAll(/(-?\d*\.?\d+)px/g)].map(x => parseFloat(x[1]));
    const slash = part.match(/\/\s*(\d*\.?\d+%?)\s*\)/);
    const comma = part.match(/rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*(\d*\.?\d+)\s*\)/i);
    const raw = slash ? slash[1] : comma ? comma[1] : null;
    const alpha = raw === null ? 1 : (raw.endsWith('%') ? parseFloat(raw) / 100 : parseFloat(raw));
    return {
      x: lengths[0] ?? 0,
      y: lengths[1] ?? 0,
      blur: lengths[2] ?? 0,
      spread: lengths[3] ?? 0,
      alpha,
      inset: /\binset\b/i.test(part)
    };
  });
}

/* ---------- Элементы страницы ---------- */

/* Скруглённый контейнер медиа и его запасной вариант */
const mediaBox = m => m.q('main figure') || m.q('main img') || m.q('figure') || m.q('img');

/* Селектор иллюстрации: в основной части, а если её там нет – на всей странице */
const mediaSel = (m, tag) => (m.q(`main ${tag}`) ? `main ${tag}` : (m.q(tag) ? tag : null));

/* Радиусы всех четырёх углов в пикселях */
function radii(m, el) {
  const cs = m.cs(el);
  return ['border-top-left-radius', 'border-top-right-radius',
    'border-bottom-right-radius', 'border-bottom-left-radius']
    .map(p => parseFloat(cs.getPropertyValue(p)) || 0);
}

/* ---------- Правильный вариант ---------- */

const DECOR_RULES = [
  '@layer base {',
  '  :root {',
  '    /* Шкала скруглений: радиус задаётся ступенями, как кегль',
  '       и интервал, а не подбирается у каждого блока заново */',
  '    --radius-s: 0.375rem;',
  '    --radius-m: 0.75rem;',
  '    --radius-l: 1.5rem;',
  '',
  '    /* Цвет тени отдельным токеном: он меняется вместе с темой */',
  '    --shadow-color: #14161E;',
  '',
  '    /* Шкала возвышения: один источник света, смещение только',
  '       по блочной оси, два слоя дают мягкий край и глубину */',
  '    --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 14%, transparent);',
  '    --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 10%, transparent),',
  '                0 8px 24px color-mix(in oklab, var(--shadow-color) 14%, transparent);',
  '    --shadow-l: 0 4px 8px color-mix(in oklab, var(--shadow-color) 10%, transparent),',
  '                0 16px 40px color-mix(in oklab, var(--shadow-color) 18%, transparent);',
  '  }',
  '',
  '  /* В тёмной теме тень той же плотности почти не видна: цвет',
  '     берётся чёрный, плотность выше, а разницу поверхностей',
  '     держит прежде всего фон, а не тень */',
  '  @media (prefers-color-scheme: dark) {',
  '    :root {',
  '      --shadow-color: #000000;',
  '      --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 40%, transparent);',
  '      --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 32%, transparent),',
  '                  0 8px 24px color-mix(in oklab, var(--shadow-color) 44%, transparent);',
  '      --shadow-l: 0 4px 8px color-mix(in oklab, var(--shadow-color) 32%, transparent),',
  '                  0 16px 40px color-mix(in oklab, var(--shadow-color) 52%, transparent);',
  '    }',
  '  }',
  '}',
  '',
  '@layer components {',
  '  /* Медиа скруглено по шкале */',
  '  :where(figure, video, iframe) {',
  '    border-radius: var(--radius-m);',
  '  }',
  '',
  '  /* Скругление контейнера само по себе содержимое не обрезает:',
  '     изображение остаётся прямоугольным, пока не задана обрезка.',
  '     Значение clip обрезает, не делая блок прокручиваемым. */',
  '  /* Ширину карточки задаёт рисунок, а не колонка текста */',
  '  figure {',
  '    inline-size: fit-content;',
  '    max-inline-size: 100%;',
  '    overflow: clip;',
  '    background-color: var(--color-surface);',
  '    box-shadow: var(--shadow-m);',
  '  }',
  '',
  '  figcaption {',
  '    padding-block-end: var(--space-2xs);',
  '    padding-inline: var(--space-s);',
  '  }',
  '',
  '  /* Тонкая тень отделяет шапку от содержимого страницы */',
  '  header {',
  '    box-shadow: var(--shadow-s);',
  '  }',
  '',
  '  .lead {',
  '    border-radius: var(--radius-s);',
  '  }',
  '',
  '  /* Светлые иллюстрации на тёмной странице бьют по глазам:',
  '     в тёмной теме их яркость и насыщенность приглушают */',
  '  @media (prefers-color-scheme: dark) {',
  '    main img {',
  '      filter: brightness(0.85) saturate(0.9);',
  '    }',
  '  }',
  '}'
].join('\n');

/* ---------- Запасная таблица стилей ---------- */
/* Результат шага css-12: сброс, токены цвета, шрифта, кегля,
   интерлиньяжа и интервалов, тёмная тема, полоса набора,
   вертикальный ритм потока, доступное скрытие, строка меню,
   заметка на поле с обтеканием. Подставляется, если таблица
   стилей пустая или с синтаксическими ошибками. Селекторы меню
   берутся из разметки студента. */

function baseCss(title, sels) {
  return `/* ${title} – основная таблица стилей */

@layer reset, base, components;

/* Шрифты проекта: одно правило на начертание и подмножество. */

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(fonts/pt-sans-cyrillic-400-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 400;
  font-display: swap;
  src: url(fonts/pt-sans-latin-400-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/pt-sans-cyrillic-700-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "PT Sans";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/pt-sans-latin-700-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

@font-face {
  font-family: "Oswald";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/oswald-cyrillic-700-normal.woff2) format("woff2");
  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;
}

@font-face {
  font-family: "Oswald";
  font-style: normal;
  font-weight: 700;
  font-display: swap;
  src: url(fonts/oswald-latin-700-normal.woff2) format("woff2");
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2212, U+FEFF, U+FFFD;
}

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

    /* Шкала интервалов: один набор расстояний на весь проект */
    --space-3xs: 0.25rem;
    --space-2xs: 0.5rem;
    --space-xs: 0.75rem;
    --space-s: 1rem;
    --space-m: 1.5rem;
    --space-l: 2.5rem;
    --space-xl: 4rem;

    /* Полоса набора страницы и поля по краям окна */
    --page-measure: 64rem;
    --page-gutter: var(--space-m);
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

  /* Полоса набора: ширина по направлению письма, свободное место
     поровну с обеих сторон строки */
  main {
    max-inline-size: var(--page-measure);
    margin-inline: auto;
    padding-inline: var(--page-gutter);
    padding-block: var(--space-l);
  }

  :where(header, footer) {
    padding-inline: var(--page-gutter);
    padding-block: var(--space-m);
  }

  /* Вертикальный ритм потока: интервал получает каждый сосед,
     кроме первого, поэтому лишних отступов по краям не возникает */
  :where(main, main section) > * + * {
    margin-block-start: var(--space-s);
  }

  /* Разделы отделены сильнее, чем блоки внутри раздела */
  main > section + section {
    margin-block-start: var(--space-xl);
  }

  figcaption {
    margin-block-start: var(--space-2xs);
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

  /* Вводный абзац: акцент по началу строки, а не слева */
  .lead {
    padding-block: var(--space-s);
    padding-inline: var(--space-m);
    border-inline-start: var(--space-3xs) solid var(--color-accent);
    background-color: var(--color-surface);
  }

  .note {
    padding-block: var(--space-2xs);
    padding-inline: var(--space-s);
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

@layer base {
  /* Контекст форматирования блока: раздел считает вынесенный блок
     своим, и обтекание не выходит за его нижнюю границу */
  ${sels.rootSel} {
    display: flow-root;
  }
}

@layer components {
  /* Доступное скрытие: элемент уходит с экрана, но остаётся
     в потоке документа и в дереве доступности. Содержимое
     обрезается, перенос строки запрещён, размер оставлен
     ненулевым – иначе часть браузеров пропускает элемент. */
  .visually-hidden {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  ${sels.listSel} {
    list-style: none;
    padding-inline-start: 0;
  }

  /* Пункты встают в строку: строчно-блочные элементы следуют
     друг за другом по направлению строки, как слова */
  ${sels.itemSel} {
    display: inline-block;
  }

  /* Строчный элемент размеров не принимает, и его отступы по
     блочной оси в раскладке не учитываются. Строчно-блочный
     принимает, поэтому у ссылки появляется область нажатия. */
  ${sels.linkSel} {
    display: inline-block;
    padding-block: var(--space-2xs);
    padding-inline: var(--space-xs);
  }

  /* Заметка на поле: вынесена из потока к концу строки,
     ширина ограничена, внешний отступ отделяет её от текста */
  .sidenote {
    float: inline-end;
    inline-size: 18rem;
    max-inline-size: 45%;
    margin-inline-start: var(--space-m);
    margin-block-end: var(--space-s);
    padding-block: var(--space-2xs);
    padding-inline: var(--space-s);
    border-inline-start: var(--space-3xs) solid var(--color-accent);
    background-color: var(--color-surface);
    font-size: 0.875em;
  }
}
`;
}

export default {
  title: 'Декоративные эффекты',
  files: ['html', 'css'],

  theory: `
<h2>Декоративные эффекты</h2>
<p class="lead">Страница собрана: поток, полоса набора, типографика, цвет. Последний шаг модуля – слой оформления, который ничего не меняет в раскладке: скругление, тень, фильтр, маска. Эффекты не несут смысла, поэтому их легко переусердствовать, и дисциплина здесь важнее приёмов. Правило то же, что с цветом и интервалом: ступени шкалы, один источник света, проверка в обеих темах.</p>

<h3>Скругление углов</h3>
<p>Свойство <code>border-radius</code> скругляет углы блока. Оно принимает от одного до четырёх значений: одно задаёт все углы, четыре перечисляют их по кругу, начиная с верхнего левого. Через косую черту задают два радиуса эллипса – сначала все горизонтальные, затем все вертикальные.</p>
<pre><code>.card  { border-radius: 0.75rem; }
.chip  { border-radius: 999px; }              /* капсула любой высоты */
.round { border-radius: 50%; }                /* круг у квадратного блока */
.leaf  { border-radius: 2rem 0 2rem 0; }
.oval  { border-radius: 50% / 25%; }          /* эллипс */</code></pre>
<p>Проценты считаются от размеров самого блока: по горизонтали от его ширины, по вертикали от высоты. Поэтому <code>50%</code> даёт круг только у квадрата, а у вытянутого блока – эллипс. Для капсулы берут заведомо большое значение в пикселях: браузер уменьшит радиус сам, если он не влезает в блок.</p>
<p>Отдельные углы есть и в логической записи: <code>border-start-start-radius</code> – угол на пересечении начала блока и начала строки, дальше <code>border-start-end-radius</code>, <code>border-end-start-radius</code>, <code>border-end-end-radius</code>. Как и в шаге про блочную модель, логическая запись переворачивается вместе с направлением письма, а физическая остаётся привязанной к экрану.</p>
<p>Радиус скругляет фон и рамку элемента, но не обрезает его содержимое. Вложенное изображение по-прежнему рисуется по прямоугольнику и углы перекрывает. Обрезку задают отдельно.</p>
<pre><code>figure {
  border-radius: 0.75rem;
  overflow: clip;        /* содержимое обрезано по скруглению */
}</code></pre>
<p>Подойдёт любое значение <code>overflow</code>, кроме <code>visible</code>, но у них разная цена. Значение <code>hidden</code> делает блок прокручиваемым контейнером и создаёт контекст форматирования; <code>clip</code> только обрезает и больше ничего не меняет. Если скругление нужно одному изображению, его задают прямо изображению – тогда обрезка не нужна вовсе.</p>

<h3>Тень блока</h3>
<p>Свойство <code>box-shadow</code> принимает до четырёх длин и цвет: смещение по горизонтали, смещение по вертикали, размытие, растяжение. Первые две длины обязательны. Ключевое слово <code>inset</code> переносит тень внутрь блока.</p>
<pre><code>.card {
  box-shadow: 0 8px 24px rgb(20 22 30 / 14%);
}

.well {
  box-shadow: inset 0 2px 4px rgb(20 22 30 / 20%);
}</code></pre>
<p>Тень в раскладке места не занимает: она рисуется за границами блока и на положение соседей не влияет. Теней может быть несколько через запятую, и первая в списке лежит сверху. Растяжение раздувает тень во все стороны до размытия, а отрицательное растяжение поджимает её – им пользуются, чтобы тень не выглядывала по бокам блока.</p>
<p>Смещения у тени физические, и в этом нет непоследовательности: тень падает от источника света, а источник света привязан к экрану, а не к направлению строки. При <code>dir="rtl"</code> свет не переходит на другую сторону.</p>

<h3>Шкала возвышения</h3>
<p>Тень в интерфейсе означает одно: элемент лежит выше плоскости страницы. Поэтому теней должно быть ровно столько, сколько уровней высоты в проекте, и объявляют их токенами – так же, как палитру, кегли и интервалы.</p>
<pre><code>:root {
  --shadow-color: #14161E;
  --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 14%, transparent);
  --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 10%, transparent),
              0 8px 24px color-mix(in oklab, var(--shadow-color) 14%, transparent);
}</code></pre>
<p>Три правила делают тень похожей на тень, а не на серую рамку.</p>
<ul class="parts">
  <li><code class="parts__tag">один свет</code>Горизонтальное смещение равно нулю у всех ступеней: источник света один и находится сверху. Разные направления теней на одной странице читаются как ошибка.</li>
  <li><code class="parts__tag">размытие</code>Размытие заметно больше смещения, а прозрачность низкая – около десяти-двадцати процентов. Плотная тень без размытия выглядит как сдвинутая копия блока.</li>
  <li><code class="parts__tag">два слоя</code>Чем выше элемент, тем больше смещение и размытие. Две тени вместо одной – короткая у края и длинная размытая – дают и чёткий контур, и глубину.</li>
</ul>
<p>В тёмной теме приём перестаёт работать: тёмная тень на тёмном фоне не видна. Поэтому цвет тени выносят отдельным токеном и в тёмной теме делают его чёрным и плотнее, а главную работу отдают фону: поверхность, лежащая выше, становится светлее фона страницы. Светлая тень вокруг блока – не решение: это выглядит как свечение, а не как высота.</p>

<h3>Тень текста</h3>
<p>Свойство <code>text-shadow</code> устроено проще: смещения, размытие и цвет, без растяжения и без <code>inset</code>. Нескольким теням через запятую оно тоже подчиняется.</p>
<pre><code>.cover__title {
  text-shadow: 0 1px 3px rgb(20 22 30 / 60%);
}</code></pre>
<p>Полезная работа у него одна – поднять разборчивость надписи, которая лежит на изображении и не может опереться на фон. Как украшение текста оно почти всегда вредит: размытая тень снижает контраст контура букв, а мелкий кегль от неё заметно мутнеет. И тень не заменяет контраста: требования стандарта проверяются по цвету текста и фона, а не по тени.</p>

<h3>Фильтры</h3>
<p>Свойство <code>filter</code> обрабатывает уже нарисованный элемент вместе со всем его содержимым. Функции перечисляются через пробел и применяются по порядку, поэтому результат зависит от последовательности.</p>
<table class="rubric">
  <caption>Функции фильтра</caption>
  <thead>
    <tr><th scope="col">Функция</th><th scope="col">Что делает</th></tr>
  </thead>
  <tbody>
    <tr><td><code>blur(4px)</code></td><td>размывает по Гауссу</td></tr>
    <tr><td><code>brightness(1.2)</code>, <code>contrast(0.8)</code></td><td>меняет яркость и контраст</td></tr>
    <tr><td><code>saturate(0)</code>, <code>grayscale(1)</code></td><td>убирает насыщенность</td></tr>
    <tr><td><code>sepia(1)</code>, <code>hue-rotate(90deg)</code></td><td>сдвигает цвета</td></tr>
    <tr><td><code>invert(1)</code></td><td>обращает цвета</td></tr>
    <tr><td><code>opacity(0.5)</code></td><td>то же, что свойство <code>opacity</code></td></tr>
    <tr><td><code>drop-shadow(0 4px 8px …)</code></td><td>тень по контуру непрозрачных мест</td></tr>
  </tbody>
</table>
<p>Функция <code>drop-shadow()</code> – единственная, у которой нет замены среди обычных свойств. Она читает альфа-канал элемента и повторяет тенью его контур, поэтому у рисунка с прозрачным фоном, у SVG или PNG, тень идёт по самому изображению. Свойство <code>box-shadow</code> в том же месте обвело бы прямоугольник блока, и вокруг прозрачного рисунка повисла бы рамка из тени. Растяжения у <code>drop-shadow()</code> нет, и за один вызов задаётся одна тень – но вызовов в одном фильтре может быть несколько.</p>
<pre><code>.logo {
  filter: drop-shadow(0 0.5rem 0.75rem rgb(20 22 30 / 30%));
}</code></pre>
<p>Вторая постоянная работа у фильтра – приглушить то, что в тему не вписывается. Иллюстрация со светлым фоном на тёмной странице светится: вокруг неё всё приглушено, а она осталась прежней яркости. Перерисовывать её под тему не нужно, достаточно обработать уже нарисованное.</p>
<pre><code>@media (prefers-color-scheme: dark) {
  main img {
    filter: brightness(0.85) saturate(0.9);
  }
}</code></pre>
<p>У фильтра есть два побочных действия, о которых стоит знать заранее. Элемент с фильтром создаёт новый контекст наложения и становится точкой отсчёта для абсолютно позиционированных потомков – об этом речь в шаге «Позиционирование». И фильтр считается заново на каждую перерисовку, поэтому большая размытая область обходится дорого.</p>

<h3>Фильтр фона</h3>
<p>Свойство <code>backdrop-filter</code> обрабатывает не сам элемент, а то, что лежит под ним. Отсюда «матовое стекло»: полупрозрачная панель, сквозь которую содержимое страницы видно размытым.</p>
<pre><code>.panel {
  background-color: rgb(251 251 253 / 70%);
  backdrop-filter: blur(12px) saturate(1.4);
}</code></pre>
<p>Условие здесь одно: фон элемента должен быть хотя бы частично прозрачным, иначе размывать нечего – плотный фон перекроет результат. И само свойство имеет смысл только там, где под элементом что-то есть, то есть вместе с позиционированием: панель поверх содержимого, шапка, прижатая к краю окна.</p>
<p>Главный риск – контраст. Под панелью проезжает произвольное содержимое, то светлое, то тёмное, и текст на ней то читается, то нет. Поэтому прозрачность держат умеренной, а под текстом оставляют достаточно плотную подложку. Для браузеров, где свойство не поддерживается, запасной вариант задают через проверку возможностей.</p>
<pre><code>@supports (backdrop-filter: blur(1px)) {
  .panel {
    background-color: rgb(251 251 253 / 70%);
    backdrop-filter: blur(12px);
  }
}</code></pre>

<h3>Режимы наложения</h3>
<p>Режим наложения описывает, как цвет элемента смешивается с тем, что под ним. Свойство <code>mix-blend-mode</code> смешивает элемент с его подложкой, <code>background-blend-mode</code> – слои внутри одного фона друг с другом и с цветом фона.</p>
<pre><code>.cover {
  background-color: var(--color-accent);
  background-image: url("assets/img/city.jpg");
  background-blend-mode: luminosity;   /* фотография в цвет проекта */
}</code></pre>
<p>Режимов много, но в работе пригождаются несколько: <code>multiply</code> затемняет и годится для подложки под светлый текст, <code>screen</code> осветляет, <code>overlay</code> усиливает контраст, <code>luminosity</code> оставляет от изображения только светлоту и перекрашивает его в цвет фона. Область смешивания ограничивают свойством <code>isolation: isolate</code> у родителя: иначе элемент смешается со всем, что лежит ниже в том же контексте наложения.</p>

<h3>Обрезка и маска</h3>
<p>Свойство <code>clip-path</code> задаёт область, внутри которой элемент виден. Границу оно рисует резкую, зато формы принимает любые.</p>
<pre><code>.badge   { clip-path: circle(50%); }
.ribbon  { clip-path: polygon(0 0, 100% 0, 100% 80%, 50% 100%, 0 80%); }
.cut     { clip-path: inset(10% 20% round 0.75rem); }</code></pre>
<p>Маска идёт дальше: <code>mask-image</code> принимает изображение или градиент и делает элемент прозрачным там, где маска прозрачна. Поэтому ею задают постепенное исчезновение, которого обрезкой не добиться.</p>
<pre><code>.fade {
  mask-image: linear-gradient(to bottom, black 70%, transparent);
}</code></pre>
<p>Важно, чем обрезка не является. Невидимая часть элемента остаётся в документе: содержимое читают программы чтения с экрана, и в раскладке блок занимает прежнее место. Указатель мыши на отрезанную область не попадает, но текст оттуда по-прежнему доступен, выделяется и находится поиском. Скрытие и обрезка – разные вещи, и о скрытии шла речь в шаге «Отображение и поток».</p>

<h3>Эффекты и доступность</h3>
<p>Декоративный слой не должен оставаться единственным, на чём держится смысл. У этого есть вполне практическая причина: часть посетителей его не увидит.</p>
<ul class="parts">
  <li><code class="parts__tag">принудительные цвета</code>В режиме высокой контрастности операционной системы браузер подменяет цвета своей палитрой и убирает тени, <code>box-shadow</code> и <code>text-shadow</code>. Граница между поверхностями должна держаться на рамке, а не только на тени: правила для этого режима пишут в <code>@media (forced-colors: active)</code>.</li>
  <li><code class="parts__tag">меньше прозрачности</code>Запрос <code>@media (prefers-reduced-transparency: reduce)</code> сообщает, что посетитель отключил прозрачность в системе. По нему матовое стекло заменяют плотным фоном.</li>
  <li><code class="parts__tag">больше контраста</code>Запрос <code>@media (prefers-contrast: more)</code> просит усилить контраст: светлые тени и бледные рамки по нему делают заметнее.</li>
</ul>
<p>Проверка простая: если мысленно убрать со страницы все тени, фильтры и скругления, должно остаться понятно, где кончается одна поверхность и начинается другая, какой пункт меню текущий и какое поле формы неверно заполнено.</p>

<h3>Цена эффектов</h3>
<p>Эффекты считает не вёрстка, а графическая подсистема, и считает заново при каждой перерисовке. Дороже всего большие размытые области: <code>backdrop-filter</code> на всю ширину окна, <code>filter: blur()</code> на крупном блоке, тень с размытием в несколько десятков пикселей на длинном списке. На настольном компьютере это незаметно, на недорогом телефоне – заметно сразу.</p>
<p>Из этого следуют три привычки. Эффект назначают немногим элементам, а не всем подряд; тень берут из шкалы, где значения уже выбраны разумными; анимируют по возможности не фильтр и не тень, а свойства, которые браузер умеет считать отдельным слоем – об этом в шаге «Переходы, анимация, плавная прокрутка». Свойство <code>will-change</code> существует, но каждое его упоминание – это постоянно выделенный слой памяти, поэтому им пользуются точечно и только там, где замедление действительно видно.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>border-radius</code></td><td>скругление углов блока</td></tr>
    <tr><td><code>overflow: clip</code></td><td>обрезку содержимого по скруглению</td></tr>
    <tr><td><code>box-shadow</code></td><td>тень блока и внутреннюю тень</td></tr>
    <tr><td><code>text-shadow</code></td><td>тень текста</td></tr>
    <tr><td><code>filter</code></td><td>обработку самого элемента</td></tr>
    <tr><td><code>filter: drop-shadow()</code></td><td>тень по контуру непрозрачных мест</td></tr>
    <tr><td><code>backdrop-filter</code></td><td>обработку того, что лежит под элементом</td></tr>
    <tr><td><code>mix-blend-mode</code>, <code>background-blend-mode</code></td><td>смешивание с подложкой и слоёв фона</td></tr>
    <tr><td><code>clip-path</code>, <code>mask-image</code></td><td>видимую область с резким и с мягким краем</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Скругления и тени – токенами шкалы на <code>:root</code>, а не числами у каждого блока. Цвет тени – отдельным токеном, чтобы его можно было переобъявить в тёмной теме. Обрезку содержимого по скруглению – значением <code>overflow: clip</code> у контейнера. Тень рисунка с прозрачным фоном – функцией <code>drop-shadow()</code>, а не свойством <code>box-shadow</code>. Разницу поверхностей в тёмной теме – цветом фона, а не тенью. Яркость иллюстраций в тёмной теме – фильтром внутри медиазапроса, а не отдельными файлами картинок. Прозрачность выделения – альфа-каналом цвета, а не свойством <code>opacity</code>: об этом шла речь в шаге про цвет.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>радиусы и тени выбраны у каждого блока на глаз, и шкалы нет;</li>
    <li>у контейнера задано скругление, но содержимое не обрезано, и изображение перекрывает углы;</li>
    <li>для обрезки взято <code>overflow: hidden</code> там, где достаточно <code>clip</code>;</li>
    <li>тени на странице падают в разные стороны: источников света несколько;</li>
    <li>тень плотная и без размытия, и выглядит как сдвинутая копия блока;</li>
    <li>в тёмной теме оставлена та же тень, и возвышение перестало читаться;</li>
    <li>в тёмной теме вместо тени сделано светлое свечение вокруг блока;</li>
    <li>у рисунка с прозрачным фоном тень задана через <code>box-shadow</code>, и вокруг него висит прямоугольник;</li>
    <li>разборчивость надписи на изображении держится на <code>text-shadow</code> вместо контраста;</li>
    <li>светлая иллюстрация оставлена в тёмной теме как есть и светится на тёмной странице;</li>
    <li>у матового стекла не задан запасной вариант, и в части браузеров текст лежит на прозрачном фоне;</li>
    <li>граница между поверхностями держится только на тени, и в режиме принудительных цветов она исчезает;</li>
    <li><code>backdrop-filter</code> или крупное размытие назначено большой области, и страница тормозит на телефоне.</li>
  </ul>
</div>
`,

  task: [
    'Добавьте слой оформления: шкалы скруглений и возвышения в токенах, скругление с обрезкой, тень фильтром у рисунка с прозрачным фоном.',
    'Во вкладке `style.css` объявите в слое `base` у `:root` две шкалы: скруглений, не меньше двух ступеней в `rem` или `px`, и возвышения, не меньше двух ступеней `box-shadow`. Цвет тени вынесите отдельным токеном и переобъявите его в тёмной теме: тёмная тень на тёмном фоне не читается. Медиа скруглите по шкале и обрежьте содержимое контейнера по скруглению значением `overflow: clip`: сам радиус содержимое не обрезает, и изображение перекроет углы. Контейнеру медиа задайте тень из шкалы – без бокового смещения, с размытием больше смещения и низкой прозрачностью. Изображениям в тёмной теме задайте фильтр, приглушающий яркость и насыщенность: светлая иллюстрация на тёмной странице светится. Проверка измеряет страницу в светлой и тёмной теме.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'decorTokens',
      label: 'В слое `base` у `:root` объявлены шкала скруглений и шкала возвышения, и они прочитаны в правилах',
      test: c => {
        const radius = scaleTokens(c, RADIUS_PROPS);
        if (radius.length < 2 || !radius.every(t => LENGTH.test(t.value))) return false;
        if (new Set(radius.map(t => t.value)).size < 2) return false;
        const shadow = scaleTokens(c, SHADOW_PROPS);
        if (shadow.length < 2) return false;
        if (!shadow.every(t => LENGTH.test(t.value) && COLOR.test(t.value))) return false;
        return new Set(shadow.map(t => t.value)).size >= 2;
      },
      where: c => cssLine(c, /--radius|--shadow/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Скругление и тень – такое же решение проекта, как палитра, шкала кеглей и шкала интервалов. Радиус, выбранный у каждого блока на глаз, даёт рядом 6, 8 и 10 пикселей, а тень, выбранная так же, превращается в серую рамку.',
        'Объявите на `:root` в слое `base` не меньше двух токенов скругления с разными значениями в `rem` или `px` и не меньше двух ступеней возвышения, и прочитайте их через `var()` в свойствах `border-radius` и `box-shadow`. В ступени возвышения входят смещения, размытие и цвет.',
        'Образец: `:root { --radius-s: 0.375rem; --radius-m: 0.75rem; --shadow-color: #14161E; --shadow-s: 0 1px 2px color-mix(in oklab, var(--shadow-color) 14%, transparent); --shadow-m: 0 8px 24px color-mix(in oklab, var(--shadow-color) 14%, transparent); }`'
      ]
    },
    {
      id: 'mediaRound',
      label: 'Медиа скруглено по шкале, и содержимое контейнера обрезано по скруглению',
      test: async c => {
        const m = await c.measure(1280);
        const el = mediaBox(m);
        if (!el) return false;
        if (!radii(m, el).every(v => v >= 4)) return false;
        if (!el.children.length) return true;
        const overflow = (m.cs(el).overflow || '').trim();
        return Boolean(overflow) && overflow !== 'visible';
      },
      where: c => cssLine(c, /border-radius|overflow/i) ?? cssLine(c, /\bfigure\b/) ?? lastLine(c),
      hints: [
        'Прямые углы у изображения рядом со скруглёнными углами остальных блоков читаются как недоделка. Но скругление контейнера само по себе содержимое не обрезает: `border-radius` действует на фон и рамку элемента, а вложенное изображение по-прежнему рисуется по прямоугольнику и углы перекрывает.',
        'Задайте контейнеру медиа скругление токеном шкалы и обрезку содержимого. Подойдёт любое значение `overflow`, кроме `visible`, но `clip` только обрезает, тогда как `hidden` вдобавок делает блок прокручиваемым контейнером и создаёт контекст форматирования. Проверка читает радиусы всех четырёх углов.',
        'Образец: `figure { border-radius: var(--radius-m); overflow: clip; }`'
      ]
    },
    {
      id: 'elevatedMedia',
      label: 'У контейнера медиа есть возвышение: мягкая тень без бокового смещения',
      test: async c => {
        const m = await c.measure(1280);
        const el = mediaBox(m);
        if (!el) return false;
        const layers = shadowLayers(m.cs(el).boxShadow).filter(l => !l.inset);
        if (!layers.length) return false;
        return layers.every(l => Math.abs(l.x) <= 1 && l.y >= 1 && l.blur >= l.y && l.alpha <= 0.45);
      },
      where: c => cssLine(c, /box-shadow/i) ?? cssLine(c, /\bfigure\b/) ?? lastLine(c),
      hints: [
        'Тень в интерфейсе означает одно: элемент лежит выше плоскости страницы. Чтобы она читалась как тень, а не как серая рамка, у неё нет бокового смещения – источник света один и находится сверху, – размытие заметно больше смещения, а прозрачность низкая.',
        'Задайте контейнеру медиа тень ступенью из шкалы возвышения. Проверка разбирает вычисленную тень по слоям: горизонтальное смещение около нуля, вертикальное больше нуля, размытие не меньше вертикального смещения, прозрачность цвета не выше 45 процентов. Две тени вместо одной, короткая у края и длинная размытая, дают и контур, и глубину.',
        'Образец: `figure { box-shadow: var(--shadow-m); }` при `--shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 10%, transparent), 0 8px 24px color-mix(in oklab, var(--shadow-color) 14%, transparent);`'
      ]
    },
    {
      id: 'dimImages',
      label: 'В тёмной теме яркость иллюстраций приглушена фильтром',
      test: async c => {
        const light = await c.measure(1280, { theme: 'light' });
        const dark = await c.measure(1280, { theme: 'dark' });
        const sel = mediaSel(light, 'img');
        if (!sel) return false;
        const lf = (light.cs(sel)?.filter || 'none').trim();
        const df = (dark.cs(sel)?.filter || 'none').trim();
        return (!lf || lf === 'none') && Boolean(df) && df !== 'none';
      },
      where: c => cssLine(c, /filter/i) ?? cssLine(c, /prefers-color-scheme/i) ?? lastLine(c),
      hints: [
        'Иллюстрация со светлым фоном на тёмной странице светится и бьёт по глазам: вокруг неё всё приглушено, а она осталась такой же яркой, как в светлой теме. Перерисовывать её под тему не нужно – достаточно обработать уже нарисованное.',
        'Задайте изображениям в тёмной теме фильтр, который приглушает яркость и насыщенность, например `brightness()` вместе с `saturate()`. Правило пишут внутри `@media (prefers-color-scheme: dark)`: в светлой теме фильтра у изображений быть не должно, иначе приглушены окажутся обе темы. Функции применяются по порядку.',
        'Образец: `@media (prefers-color-scheme: dark) { main img { filter: brightness(0.85) saturate(0.9); } }`'
      ]
    },
    {
      id: 'darkShadow',
      label: 'В тёмной теме тень отличается от светлой',
      test: async c => {
        const light = await c.measure(1280, { theme: 'light' });
        const dark = await c.measure(1280, { theme: 'dark' });
        const sel = mediaSel(light, 'figure') || mediaSel(light, 'img');
        if (!sel) return false;
        const l = (light.cs(sel)?.boxShadow || '').trim();
        const d = (dark.cs(sel)?.boxShadow || '').trim();
        if (!l || l === 'none' || !d || d === 'none') return false;
        return l !== d;
      },
      where: c => cssLine(c, /--shadow-color/i) ?? cssLine(c, /prefers-color-scheme/i) ?? lastLine(c),
      hints: [
        'Тень той же плотности на тёмном фоне почти не видна, и возвышение перестаёт читаться. Светлое свечение вокруг блока высоту тоже не передаёт: так выглядит подсветка, а не тень.',
        'Переобъявите в блоке `@media (prefers-color-scheme: dark)` у `:root` токен цвета тени или сами ступени шкалы: цвет чёрный, плотность выше. Главную работу в тёмной теме делает фон – поверхность, лежащая выше, светлее фона страницы, – а тень её только поддерживает. Проверка сравнивает вычисленную тень в двух темах.',
        'Образец: `@media (prefers-color-scheme: dark) { :root { --shadow-color: #000000; --shadow-m: 0 2px 4px color-mix(in oklab, var(--shadow-color) 32%, transparent), 0 8px 24px color-mix(in oklab, var(--shadow-color) 44%, transparent); } }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = baseCss(title, {
        listSel: c.html.q('.menu__list') ? '.menu__list' : 'header nav ul',
        itemSel: c.html.q('.menu__item') ? '.menu__item' : 'header nav li',
        linkSel: c.html.q('.menu__link') ? '.menu__link' : 'header nav a',
        rootSel: c.html.q('main section') ? 'main section' : 'main'
      });
    }
    css = `${css.replace(/\s*$/, '')}\n\n${DECOR_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Почему изображение перекрывает скруглённые углы контейнера?',
      options: [
        'Радиус не обрезает содержимое',
        'Радиус задан в процентах, а не в rem',
        'У изображения свой радиус, равный нулю',
        'Контейнер не образует контекст форматирования'
      ],
      correct: 0,
      explain: 'Свойство `border-radius` скругляет фон и рамку элемента, но вложенные блоки по-прежнему рисуются по прямоугольнику. Обрезку задают отдельно: `overflow: clip` или любое значение, кроме `visible`.'
    },
    {
      q: 'Чем `filter: drop-shadow()` отличается от `box-shadow`?',
      options: [
        'Тень идёт по контуру рисунка',
        'Тень можно задать только одним цветом',
        'Тень не занимает места в раскладке',
        'Тень рисуется внутри границ блока'
      ],
      correct: 0,
      explain: 'Функция читает альфа-канал элемента, поэтому у рисунка с прозрачным фоном тень повторяет его контур, а не прямоугольник блока. Растяжения у неё нет, и за один вызов задаётся одна тень.'
    },
    {
      q: 'Что происходит с тенью в тёмной теме?',
      options: [
        'На тёмном фоне она не видна',
        'Браузер осветляет её автоматически',
        'Она сдвигается в противоположную сторону',
        'Размытие считается от другого источника'
      ],
      correct: 0,
      explain: 'Тёмная тень на тёмном фоне почти не читается, поэтому цвет тени выносят отдельным токеном и в тёмной теме делают плотнее, а разницу поверхностей держат фоном. Светлое свечение вокруг блока высоту не передаёт.'
    },
    {
      q: 'Что нужно, чтобы `backdrop-filter` дал видимый результат?',
      options: [
        'Полупрозрачный фон у элемента',
        'Плотный фон у элемента и у страницы',
        'Значение `isolation: isolate` у родителя',
        'Отдельный контекст наложения у подложки'
      ],
      correct: 0,
      explain: 'Свойство обрабатывает то, что лежит под элементом, поэтому плотный фон полностью перекроет результат. И само свойство имеет смысл там, где под элементом что-то есть, то есть вместе с позиционированием.'
    },
    {
      q: 'Что остаётся от элемента, обрезанного свойством `clip-path`?',
      options: [
        'Место в раскладке и содержимое',
        'Только видимая часть прямоугольника',
        'Ничего: элемент убран из потока',
        'Фон, но без текста и изображений'
      ],
      correct: 0,
      explain: 'Обрезка только не рисует часть элемента: место в раскладке остаётся, а содержимое читают программы чтения с экрана. Скрытие и обрезка – разные вещи.'
    }
  ],

  passScore: 0.8
};
