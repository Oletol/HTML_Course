/* ==================================================================
   Шаг css-12 · Отображение и поток
   Модуль «CSS: оформление». Продолжает оба файла шага css-11
   (starter: previous для HTML и CSS).

   Что делает студент:
   – выстраивает пункты меню в строку значениями display;
   – задаёт ссылкам меню строчно-блочное отображение и внутренние
     отступы, которые учитываются в раскладке;
   – скрывает служебную ссылку доступно: с экрана она уходит,
     в потоке документа и в дереве доступности остаётся;
   – выносит на поле заметку `aside.sidenote` с обтеканием
     по концу строки;
   – задаёт разделу контекст форматирования блока, чтобы обтекание
     не выходило за его границы.

   Проверки читают вычисленные стили и итог в окне измерения:
   на одной ли строке стоят пункты меню, учтены ли отступы ссылки
   в её высоте, обрезано ли содержимое скрытой ссылки, начинается
   ли следующий абзац на уровне вынесенного блока, попадает ли
   нижний край обтекания внутрь раздела.

   Проверка обтекания измеряет страницу дважды: при письме слева
   направо и при dir="rtl" (c.measure(1280, { dir: 'rtl' })).
   Заметка, вынесенная значением float: inline-end, в обоих
   измерениях стоит у конца строки; float: right остаётся справа
   и в правом измерении требование не выполняет.

   Правильный вариант дописывает правила шага и, если нужно,
   добавляет в разметку класс служебной ссылке и сам элемент
   заметки перед последним абзацем раздела.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, htmlLine, lastLine, addToHead, STYLE_LINK } from './shared.js';

/* ---------- Измерение ---------- */

/* Вычисленное значение свойства в пикселях */
const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

/* Первый блок навигации страницы */
const navOf = m => m.q('header nav') || m.q('nav');

/* Пункты списка навигации */
const navItems = m => {
  const nav = navOf(m);
  return nav ? [...nav.querySelectorAll('li')] : [];
};

/* Ссылки навигации */
const navLinks = m => {
  const nav = navOf(m);
  return nav ? [...nav.querySelectorAll('a')] : [];
};

/* Служебная ссылка на основное содержание: она стоит до навигации,
   поэтому ищется среди прямых потомков шапки и тела документа */
const skipLink = m => m.q('header > a[href^="#"]') || m.q('body > a[href^="#"]') || m.q('.visually-hidden');

/* Первый элемент основной части, вынесенный из потока обтеканием */
const floated = m => m.qa('main *').find(el => {
  const f = (m.cs(el).float || '').trim();
  return Boolean(f) && f !== 'none';
});

/* Границы области содержимого элемента: без рамки и внутренних отступов */
function contentEdges(m, el) {
  const r = el.getBoundingClientRect();
  const cs = m.cs(el);
  return {
    left: r.left + px(cs, 'border-left-width') + px(cs, 'padding-left'),
    right: r.right - px(cs, 'border-right-width') - px(cs, 'padding-right'),
    bottom: r.bottom - px(cs, 'border-bottom-width')
  };
}

/* Следующий за элементом сосед, у которого есть высота */
function nextVisible(el) {
  const kids = [...el.parentElement.children];
  return kids.slice(kids.indexOf(el) + 1).find(x => x.getBoundingClientRect().height > 0) || null;
}

/* ---------- Разметка ---------- */

/* Текст заметки на поле. Отдельным абзацем, чтобы внутренние отступы
   задавались самой заметке, а не её содержимому. */
const SIDENOTE = [
  '<aside class="sidenote">',
  '  <p>Заметка на поле: короткое уточнение, которое не прерывает основной текст.',
  '    Абзац раздела обтекает её, поэтому заметка читается вместе с текстом,',
  '    а не вместо него.</p>',
  '</aside>'
];

/* Номер абзаца, перед которым встанет заметка: последний абзац
   последнего раздела, в котором абзацев не меньше двух. */
function sidenoteIndex(doc) {
  const all = [...doc.querySelectorAll('p')];
  const sections = [...doc.querySelectorAll('main section')].reverse();
  for (const sec of sections) {
    const own = [...sec.children].filter(el => el.tagName === 'P');
    if (own.length >= 2) return all.indexOf(own[own.length - 1]);
  }
  const inMain = [...(doc.querySelector('main')?.querySelectorAll('p') || [])];
  const last = inMain[inMain.length - 1] || all[all.length - 1];
  return last ? all.indexOf(last) : -1;
}

/* Вставить строки перед абзацем, который в документе стоит под номером
   index среди всех открывающих тегов <p> (комментарии пропускаются).
   Отступ строк берётся от самого тега, чтобы разметка осталась ровной. */
function insertBeforeParagraph(html, index, lines) {
  const re = /<!--[\s\S]*?-->|<p\b[^>]*>/gi;
  let n = -1, m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    if (++n !== index) continue;
    const lineStart = html.lastIndexOf('\n', m.index - 1) + 1;
    const lead = html.slice(lineStart, m.index);
    if (/^[ \t]*$/.test(lead)) {
      const block = lines.map(l => `${lead}${l}`).join('\n');
      return `${html.slice(0, lineStart)}${block}\n${html.slice(lineStart)}`;
    }
    return `${html.slice(0, m.index)}${lines.join('\n')}\n${html.slice(m.index)}`;
  }
  return html;
}

/* Добавить класс первой ссылке с этим значением href */
function addClassToAnchor(html, href, cls) {
  const re = /<a\b([^>]*)>/gi;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const h = attrs.match(/\shref\s*=\s*(["'])(.*?)\1/i);
    if (!h || h[2].trim() !== href) continue;
    const has = attrs.match(/\sclass\s*=\s*(["'])(.*?)\1/i);
    let tag;
    if (has) {
      if (new RegExp(`(^|\\s)${cls}(\\s|$)`).test(has[2])) return html;
      tag = `<a${attrs.replace(has[0], ` class="${`${has[2].trim()} ${cls}`.trim()}"`)}>`;
    } else {
      tag = `<a class="${cls}"${attrs}>`;
    }
    return html.slice(0, m.index) + tag + html.slice(m.index + m[0].length);
  }
  return html;
}

/* Дописать служебную ссылку в начало шапки, если её в разметке нет */
function addSkipLink(html, id) {
  const line = `<a class="visually-hidden" href="#${id}">Перейти к основному содержанию</a>`;
  const re = /<header\b[^>]*>/i.test(html) ? /<header\b[^>]*>/i : /<body\b[^>]*>/i;
  return html.replace(re, whole => `${whole}\n      ${line}`);
}

/* ---------- Правильный вариант ---------- */

/* Правила шага. Селекторы меню берутся из разметки студента: если
   классы блока «меню» на месте, оформление пишется по ним. */
function flowRules({ listSel, itemSel, linkSel, rootSel }) {
  return [
    '@layer base {',
    '  /* Контекст форматирования блока: раздел считает вынесенный блок',
    '     своим, и обтекание не выходит за его нижнюю границу */',
    `  ${rootSel} {`,
    '    display: flow-root;',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Доступное скрытие: элемент уходит с экрана, но остаётся',
    '     в потоке документа и в дереве доступности. Содержимое',
    '     обрезается, перенос строки запрещён, размер оставлен',
    '     ненулевым – иначе часть браузеров пропускает элемент. */',
    '  .visually-hidden {',
    '    position: absolute;',
    '    inline-size: 1px;',
    '    block-size: 1px;',
    '    overflow: hidden;',
    '    clip-path: inset(50%);',
    '    white-space: nowrap;',
    '  }',
    '',
    `  ${listSel} {`,
    '    list-style: none;',
    '    padding-inline-start: 0;',
    '  }',
    '',
    '  /* Пункты встают в строку: строчно-блочные элементы следуют',
    '     друг за другом по направлению строки, как слова */',
    `  ${itemSel} {`,
    '    display: inline-block;',
    '  }',
    '',
    '  /* Строчный элемент размеров не принимает, и его отступы по',
    '     блочной оси в раскладке не учитываются. Строчно-блочный',
    '     принимает, поэтому у ссылки появляется область нажатия. */',
    `  ${linkSel} {`,
    '    display: inline-block;',
    '    padding-block: var(--space-2xs);',
    '    padding-inline: var(--space-xs);',
    '  }',
    '',
    '  /* Заметка на поле: вынесена из потока к концу строки,',
    '     ширина ограничена, внешний отступ отделяет её от текста */',
    '  .sidenote {',
    '    float: inline-end;',
    '    inline-size: 18rem;',
    '    max-inline-size: 45%;',
    '    margin-inline-start: var(--space-m);',
    '    margin-block-end: var(--space-s);',
    '    padding-block: var(--space-2xs);',
    '    padding-inline: var(--space-s);',
    '    border-inline-start: var(--space-3xs) solid var(--color-accent);',
    '    background-color: var(--color-surface);',
    '    font-size: 0.875em;',
    '  }',
    '}'
  ].join('\n');
}

/* ---------- Запасная таблица стилей ---------- */
/* Результат шага css-11: сброс, токены цвета, шрифта, кегля,
   интерлиньяжа и интервалов, тёмная тема, полоса набора,
   вертикальный ритм потока. Подставляется, если таблица стилей
   пустая или с синтаксическими ошибками. Все размеры и отступы
   записаны логическими свойствами. */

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
`;
}

export default {
  title: 'Отображение и поток',
  files: ['html', 'css'],

  theory: `
<h2>Отображение и поток</h2>
<p class="lead">Страница уже оформлена и собрана в пространстве: есть палитра, шрифты, шкалы кеглей и интервалов, полоса набора. Остаётся понять, по какому правилу браузер расставляет элементы друг относительно друга до всякой раскладки. Этот порядок называется нормальным потоком, а управляет им свойство <code>display</code>.</p>

<h3>Нормальный поток</h3>
<p>Браузер укладывает элементы в том порядке, в котором они стоят в разметке, и делает это по двум направлениям. По блочной оси элементы следуют друг за другом: каждый начинается с новой строки и занимает всю доступную ширину. По инлайн-оси элементы выстраиваются в строку один за другим и переносятся на следующую строку, когда место кончилось.</p>
<p>Это и есть нормальный поток – раскладка по умолчанию, в которой текст читается сверху вниз, а строка набирается по направлению письма. Flexbox, Grid, обтекание и позиционирование – все способы отступить от этого порядка, и каждый из них стоит дороже: чем больше раскладка полагается на поток, тем меньше в ней ломается при изменении содержимого. Поэтому рабочее правило такое: сначала поток, затем раскладка, и только потом позиционирование.</p>

<h3>Внешняя и внутренняя роль</h3>
<p>Свойство <code>display</code> задаёт элементу сразу две вещи. Внешняя роль отвечает на вопрос, как элемент ведёт себя среди соседей: начинает новую строку или встаёт в строку рядом с ними. Внутренняя роль отвечает на вопрос, по каким правилам раскладываются его собственные потомки.</p>
<p>Современная запись называет обе роли явно, и из неё видно устройство привычных значений.</p>
<pre><code>.card {
  display: block flow;        /* то же, что display: block */
}

.tag {
  display: inline flow-root;  /* то же, что display: inline-block */
}

.row {
  display: block flex;        /* то же, что display: flex */
}</code></pre>
<p>Привычные односложные значения остаются основными: их понимают все браузеры, и в проекте пишут именно их. Запись из двух слов полезна как способ думать: <code>inline-block</code> перестаёт быть отдельной сущностью и оказывается элементом, который снаружи строчный, а внутри – блочный контейнер.</p>

<h3>Блочные и строчные элементы</h3>
<p>Блочный элемент занимает всю доступную ширину, начинается с новой строки и принимает все свойства блочной модели: размеры, внутренние и внешние отступы по обеим осям. Так ведут себя <code>div</code>, <code>p</code>, <code>h1</code>, <code>section</code>, <code>figure</code>, <code>ul</code>.</p>
<p>Строчный элемент ведёт себя как слово в строке. Он занимает столько места, сколько требует его содержимое, и переносится на следующую строку вместе с текстом. Так ведут себя <code>span</code>, <code>a</code>, <code>em</code>, <code>strong</code>, <code>code</code>, <code>abbr</code>, <code>q</code>.</p>
<p>У строчного элемента есть два ограничения, которые объясняют большую часть недоумений в начале работы.</p>
<ul class="parts">
  <li><code class="parts__tag">размеры</code>Свойства <code>inline-size</code> и <code>block-size</code> к нему не применяются вообще: размер строчного элемента задаёт его содержимое.</li>
  <li><code class="parts__tag">отступы</code>Внешние отступы по блочной оси не применяются, а внутренние применяются, но строку не раздвигают: залитая область наезжает на соседние строки.</li>
</ul>
<p>Отсюда классическая ошибка. Ссылке меню задают внутренние отступы, чтобы по ней было удобнее попасть пальцем, и получают залитый прямоугольник, который перекрывает соседний текст, а высота строки остаётся прежней. Свойства записаны верно, но элемент для них не тот.</p>

<h3>Строчно-блочные элементы</h3>
<p>Значение <code>inline-block</code> решает эту задачу. Элемент остаётся в строке и переносится вместе с текстом, но внутри становится блочным контейнером: размеры применяются, внутренние и внешние отступы учитываются в раскладке, строка раздвигается под его высоту. При этом сам элемент на строки не разрывается – он переносится целиком.</p>
<pre><code>.menu__item {
  display: inline-block;      /* пункты встают в строку */
}

.menu__link {
  display: inline-block;      /* отступы учтены в раскладке */
  padding-block: 0.5rem;
  padding-inline: 0.75rem;
}</code></pre>
<p>У такой строки есть особенность, которую полезно знать заранее. Строчно-блочные элементы стоят в строке как слова, а перевод строки между тегами в разметке браузер считает пробелом. Поэтому между пунктами меню появляется зазор около четверти кегля, которого нет ни в одном правиле таблицы стилей. Бороться с ним помогали разные уловки, но правильный ответ – другая раскладка: в Flexbox и Grid этого пробела нет, а расстояние задаёт свойство <code>gap</code>. Горизонтальное меню в проекте собирают именно так, и это разбирается в шаге «Flexbox: оси и выравнивание»; здесь важно другое – откуда вообще берётся строка и почему отступы ссылки начали работать.</p>

<h3>Элемент списка</h3>
<p>Пункт списка отличается от блочного элемента одним: у него значение <code>display: list-item</code>, и поэтому браузер рисует перед ним маркер. Отсюда два следствия. Во-первых, маркер убирают свойством <code>list-style: none</code>, а не отрицательными отступами. Во-вторых, он исчезает и сам по себе, если пункту задали другое отображение, например <code>inline-block</code>.</p>
<p>Убирая маркеры, стоит помнить о цене: в браузере Safari список без маркеров перестаёт восприниматься программами чтения с экрана как список, и пользователь не слышит, сколько в нём пунктов. Поэтому у навигационного списка со снятыми маркерами оставляют явную роль: <code>&lt;ul class="menu__list" role="list"&gt;</code>.</p>

<h3>Скрытие элемента</h3>
<p>Спрятать элемент можно пятью разными способами, и они дают пять разных результатов. Выбор зависит от того, что должно остаться: место в раскладке, доступ с клавиатуры, чтение программой экранного доступа.</p>
<ul class="parts">
  <li><code class="parts__tag">display</code>Значение <code>none</code> убирает элемент и из потока, и из дерева доступности вместе со всеми потомками. Место не занимает, с клавиатуры недостижим, программой чтения не читается.</li>
  <li><code class="parts__tag">hidden</code>Атрибут разметки действует так же, но живёт в HTML, а не в таблице стилей, и любое правило с другим значением <code>display</code> его отменяет.</li>
  <li><code class="parts__tag">visibility</code>Значение <code>hidden</code> оставляет место в раскладке, но убирает элемент из дерева доступности. Отдельному потомку видимость можно вернуть значением <code>visible</code>.</li>
  <li><code class="parts__tag">opacity</code>Значение <code>0</code> делает элемент прозрачным и не убирает ничего: он занимает место, принимает нажатия и читается программой чтения с экрана. Как способ скрытия почти всегда ошибка.</li>
  <li><code class="parts__tag">aria-hidden</code>Атрибут убирает элемент только из дерева доступности, оставляя его на экране. Им помечают декоративные знаки, которые незачем озвучивать.</li>
</ul>

<h3>Доступное скрытие</h3>
<p>Есть содержимое, которое нужно убрать с экрана, но оставить тем, кто страницу не видит. Служебная ссылка на основное содержание, уточнение к ссылке «Подробнее», подпись к полю, заголовок раздела, понятный зрячему по оформлению. Значение <code>display: none</code> здесь не подходит: оно убирает элемент из дерева доступности, а ссылка нужна именно тем, кто перемещается по странице с клавиатуры.</p>
<p>Поэтому для такого случая есть отдельный приём. Элемент оставляют в потоке, но сжимают до одного пикселя и обрезают его содержимое.</p>
<pre><code>.visually-hidden {
  position: absolute;      /* не оставляет пустого места в потоке */
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;        /* содержимое обрезано по границе блока */
  clip-path: inset(50%);
  white-space: nowrap;     /* текст не разворачивает блок переносами */
}</code></pre>
<p>Разбор по строкам таков. Абсолютное позиционирование выносит элемент из потока, чтобы на его месте не оставалось пустой строки; подробно позиционирование разбирается в шаге «Позиционирование». Размер в один пиксель, а не в ноль, оставлен намеренно: элемент нулевого размера часть браузеров пропускает при озвучивании. Свойство <code>overflow</code> обрезает содержимое по границе блока, а <code>clip-path</code> делает то же надёжнее. Запрет переноса не даёт длинному тексту развернуть блок обратно.</p>
<p>Служебную ссылку принято возвращать на экран, когда на неё попал фокус с клавиатуры: иначе зрячий пользователь клавиатуры не поймёт, где он находится. Это оформление состояния, и оно разбирается в шаге «Состояния интерактивных элементов».</p>

<h3>Контекст форматирования блока</h3>
<p>Контекст форматирования блока – это изолированная область раскладки. Внутри неё элементы живут по обычным правилам потока, но с внешним миром она ведёт себя как единое целое: внешние отступы её содержимого не схлопываются с отступами снаружи, вынесенные обтеканием элементы считаются её собственными, и сама она не наезжает на чужое обтекание.</p>
<p>Такую область создают корневой элемент документа, значение <code>display: flow-root</code>, любое значение <code>overflow</code>, кроме <code>visible</code>, элементы Flexbox и Grid, ячейки таблиц, абсолютно позиционированные элементы и многоколоночные блоки. Из всего этого списка <code>flow-root</code> – единственное значение, которое создаёт контекст и не меняет больше ничего.</p>
<pre><code>section {
  display: flow-root;   /* высота раздела учитывает обтекание */
}</code></pre>
<p>До появления этого значения ту же задачу решали побочными эффектами: ставили <code>overflow: hidden</code>, из-за чего пропадали всплывающие подсказки, или дописывали пустой элемент после обтекания – приём, известный как clearfix. Сейчас оба способа остались только в старом коде.</p>
<pre><code>/* так делали до flow-root */
.clearfix::after {
  content: "";
  display: block;
  clear: both;
}</code></pre>

<h3>Обтекание</h3>
<p>Свойство <code>float</code> выносит элемент из нормального потока и прижимает его к началу или концу строки. Соседние блоки занимают его место, но строки текста в них укорачиваются на ширину вынесенного элемента, и получается обтекание. Элемент при этом становится блочным контейнером, поэтому размеры к нему применяются даже без <code>display</code>. Ширину он получает по своему содержимому, и её задают явно: иначе она меняется вслед за текстом заметки.</p>
<p>Сторону задают логическими значениями, как и всё остальное в проекте: <code>inline-start</code> и <code>inline-end</code> вместо <code>left</code> и <code>right</code>. Тогда при письме справа налево заметка сама переходит на другую сторону.</p>
<pre><code>.sidenote {
  float: inline-end;              /* у конца строки */
  inline-size: 18rem;
  max-inline-size: 45%;
  margin-inline-start: 1.5rem;    /* отступ от обтекающего текста */
}</code></pre>
<p>Поскольку вынесенный элемент из потока ушёл, родитель его высоту не считает: заметка легко выходит за нижнюю границу раздела и наезжает на следующий. Поэтому обтекание всегда идёт в паре с контекстом форматирования у родителя. Остановить обтекание на отдельном элементе можно свойством <code>clear</code> со значением <code>inline-start</code>, <code>inline-end</code> или <code>both</code>: такой элемент опустится ниже вынесенного блока.</p>
<p>О назначении этого свойства стоит сказать прямо. Долгое время обтеканием собирали всю раскладку страницы – колонки, сетки, меню, – потому что других средств не было. Сейчас для раскладки есть Flexbox и Grid, и у обтекания осталась единственная работа, которую больше никто не делает: обтекание текстом картинки, врезки или заметки на поле. Форму обтекания при этом можно задать по контуру изображения свойством <code>shape-outside</code>.</p>

<h3>Значение display: contents</h3>
<p>Значение <code>contents</code> убирает собственный блок элемента, оставляя его потомков на странице: для раскладки они становятся прямыми потомками его родителя. Это нужно, когда обёртка понадобилась в разметке по смыслу, но мешает раскладке – например, пункт списка, содержимое которого должно участвовать в сетке родителя.</p>
<p>Платить за это приходится тем, что вместе с блоком исчезает всё, что к блоку относится: фон, рамка, внутренние отступы, обрезка содержимого. Кроме того, в некоторых браузерах у элемента пропадает его роль в дереве доступности, поэтому на таблицах и списках значение применяют с осторожностью.</p>

<h3>Многоколоночная вёрстка</h3>
<p>Свойства многоколоночной вёрстки разливают содержимое одного блока по нескольким колонкам, и браузер сам решает, где его разрезать. Это по-прежнему поток, только разложенный в несколько полос.</p>
<pre><code>.glossary {
  columns: 16rem 2;          /* минимум 16rem, не больше двух колонок */
  column-gap: 2.5rem;
  column-rule: 1px solid var(--color-surface);
}

.glossary li {
  break-inside: avoid;       /* пункт не разрывается между колонками */
}</code></pre>
<p>Приём уместен для длинного списка, словаря терминов, перечня ссылок в подвале – там, где порядок важен, а точное место каждого пункта нет. Для раскладки страницы он не годится: управлять тем, что попадёт в какую колонку, нельзя, а высокая колонка читается плохо, потому что глаз должен возвращаться к началу блока.</p>

<table class="rubric">
  <caption>Значения свойства display</caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Поведение</th></tr>
  </thead>
  <tbody>
    <tr><td><code>block</code></td><td>новая строка, вся доступная ширина, все свойства блочной модели</td></tr>
    <tr><td><code>inline</code></td><td>место в строке, размеры и блочные отступы не применяются</td></tr>
    <tr><td><code>inline-block</code></td><td>место в строке, внутри блочный контейнер</td></tr>
    <tr><td><code>list-item</code></td><td>блочное поведение и маркер перед содержимым</td></tr>
    <tr><td><code>flow-root</code></td><td>блочное поведение и контекст форматирования</td></tr>
    <tr><td><code>none</code></td><td>элемент убран из потока и из дерева доступности</td></tr>
    <tr><td><code>contents</code></td><td>блок убран, потомки остались</td></tr>
    <tr><td><code>flex</code>, <code>grid</code></td><td>раскладка потомков по своим правилам</td></tr>
  </tbody>
</table>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>display</code></td><td>поведение элемента среди соседей и раскладку его потомков</td></tr>
    <tr><td><code>visibility</code></td><td>видимость элемента с сохранением его места</td></tr>
    <tr><td><code>clip-path</code></td><td>видимую область элемента</td></tr>
    <tr><td><code>float</code></td><td>вынос элемента к началу или концу строки</td></tr>
    <tr><td><code>clear</code></td><td>запрет обтекания для отдельного элемента</td></tr>
    <tr><td><code>shape-outside</code></td><td>контур, по которому идёт обтекание</td></tr>
    <tr><td><code>columns</code>, <code>column-gap</code></td><td>число колонок и расстояние между ними</td></tr>
    <tr><td><code>break-inside</code></td><td>запрет разрыва элемента между колонками</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Область нажатия у ссылки – внутренними отступами вместе с <code>display: inline-block</code>, иначе отступы в раскладке не учтутся. Строку из пунктов меню – отображением пунктов, а в проекте – раскладкой Flexbox. Скрытие служебного текста – приёмом доступного скрытия, а не <code>display: none</code>. Декоративный знак – атрибутом <code>aria-hidden</code>, а не скрытием. Обтекание – свойством <code>float</code> с логическим значением и ограниченной инлайн-шириной, вместе с <code>display: flow-root</code> у родителя. Для раскладки страницы обтекание не используют.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>строчному элементу заданы размеры, и правило ничего не меняет;</li>
    <li>ссылке заданы внутренние отступы, а строка под них не раздвинулась;</li>
    <li>маркеры списка убраны отрицательным отступом вместо <code>list-style: none</code>;</li>
    <li>у навигационного списка со снятыми маркерами не оставлена роль <code>list</code>;</li>
    <li>служебная ссылка скрыта через <code>display: none</code> и пропала для программ чтения с экрана;</li>
    <li>элемент скрыт через <code>opacity: 0</code> и продолжает принимать нажатия;</li>
    <li>обтекание не ограничено контекстом форматирования и наехало на следующий раздел;</li>
    <li>у вынесенного блока не ограничена инлайн-ширина, и она скачет вслед за содержимым;</li>
    <li>сторона обтекания задана значением <code>right</code>, и при <code>dir="rtl"</code> заметка осталась справа;</li>
    <li>контекст форматирования создан через <code>overflow: hidden</code>, и вместе с ним обрезано лишнее;</li>
    <li>раскладка страницы собрана обтеканием вместо Flexbox и Grid.</li>
  </ul>
</div>
`,

  task: [
    'Разберитесь с отображением элементов: строка и блок, доступное скрытие, обтекание и контекст форматирования.',
    'Во вкладке `style.css` выстройте пункты меню в строку, чтобы навигация занимала одну строку. Ссылкам меню задайте строчно-блочное отображение и внутренние отступы по обеим осям: у строчного элемента блочные отступы в раскладке не учитываются, поэтому область нажатия появляется только после `display: inline-block`. Служебную ссылку «Перейти к основному содержанию» скройте доступно: с экрана она уходит, в потоке документа и в дереве доступности остаётся, и `display: none` здесь не подходит. Если класса `visually-hidden` в разметке нет, добавьте его этой ссылке. Вынесите на поле заметку: добавьте в раздел перед его последним абзацем элемент `<aside class="sidenote">` с коротким текстом, задайте ему `float: inline-end`, ограниченную инлайн-ширину и внешний отступ от текста, чтобы абзац её обтекал. Разделу, в котором стоит заметка, задайте `display: flow-root`: без контекста форматирования обтекание выйдет за его нижнюю границу. Сторону обтекания задавайте логическим значением: страница измеряется и при письме справа налево.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'menuRow',
      label: 'Пункты меню выстроены в строку',
      test: async c => {
        const m = await c.measure(1280);
        const rects = navItems(m).map(el => el.getBoundingClientRect()).filter(r => r.height > 0);
        if (rects.length < 2) return false;
        if (!rects.every(r => Math.abs(r.top - rects[0].top) <= 3)) return false;
        return new Set(rects.map(r => Math.round(r.left))).size === rects.length;
      },
      where: c => cssLine(c, /\.menu__item|inline-block/i) ?? (c.html.q('nav li') ? null : htmlLine(c, /<header\b/i)) ?? lastLine(c),
      hints: [
        'Пункты списка блочные, поэтому каждый начинается с новой строки и навигация занимает столько строк, сколько в ней пунктов. Чтобы пункты встали рядом, им нужно отображение, при котором элемент остаётся в строке.',
        'Задайте пунктам меню `display: inline-block`: элемент остаётся в строке, как слово, но внутри становится блочным контейнером. Маркеры при этом исчезают сами, потому что у пункта больше нет значения `list-item`.',
        'Образец: `.menu__item { display: inline-block; }` и, если маркеры остались, `.menu__list { list-style: none; padding-inline-start: 0; }`'
      ]
    },
    {
      id: 'linkBox',
      label: 'У ссылок меню есть внутренние отступы по обеим осям, учтённые в раскладке',
      test: async c => {
        const m = await c.measure(1280);
        const links = navLinks(m);
        if (!links.length) return false;
        return links.every(a => {
          const cs = m.cs(a);
          if ((cs.display || '').trim() === 'inline') return false;
          const top = px(cs, 'padding-block-start');
          const bottom = px(cs, 'padding-block-end');
          if (top <= 0 || bottom <= 0 || px(cs, 'padding-inline-start') <= 0) return false;
          return a.getBoundingClientRect().height >= top + bottom + 8;
        });
      },
      where: c => cssLine(c, /\.menu__link|padding-block/i) ?? cssLine(c, /\bnav\b/) ?? lastLine(c),
      hints: [
        'По ссылке меню попадают мышью и пальцем, поэтому ей нужна область нажатия крупнее самих букв. Её задают внутренними отступами, но у строчного элемента отступы по блочной оси строку не раздвигают: залитая область наезжает на соседние строки, а высота остаётся прежней.',
        'Задайте ссылке `display: inline-block` и внутренние отступы по обеим осям, `padding-block` и `padding-inline`, значениями из шкалы интервалов. Проверка измеряет высоту ссылки: она должна вырасти на величину отступов.',
        'Образец: `.menu__link { display: inline-block; padding-block: var(--space-2xs); padding-inline: var(--space-xs); }`'
      ]
    },
    {
      id: 'visuallyHidden',
      label: 'Служебная ссылка скрыта доступно: убрана с экрана, но осталась в дереве доступности',
      test: async c => {
        const m = await c.measure(1280);
        const el = skipLink(m);
        if (!el) return false;
        if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return false;
        const cs = m.cs(el);
        if ((cs.display || '').trim() === 'none') return false;
        if ((cs.visibility || '').trim() === 'hidden') return false;
        if (parseFloat(cs.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        if (r.width > 4 || r.height > 4) return false;
        const clipped = /inset|rect|circle|polygon|path/i.test(cs.clipPath || '') ||
          ((cs.overflow || '').trim() && (cs.overflow || '').trim() !== 'visible');
        return Boolean(clipped);
      },
      where: c => cssLine(c, /\.visually-hidden|clip-path/i) ??
        (c.html.q('header > a[href^="#"], body > a[href^="#"]') ? null : htmlLine(c, /<header\b/i)) ?? lastLine(c),
      hints: [
        'Ссылка на основное содержание нужна тем, кто ходит по странице с клавиатуры: она позволяет перескочить навигацию. Зрячему пользователю мыши она не нужна, поэтому её убирают с экрана – но только с экрана. Значение `display: none` убрало бы её и из дерева доступности вместе со всей пользой.',
        'Добавьте ссылке класс `visually-hidden`, если его нет, и опишите приём доступного скрытия: элемент сжат до одного пикселя, его содержимое обрезано, перенос строки запрещён, а абсолютное позиционирование не оставляет на его месте пустой строки. Размер в один пиксель, а не в ноль, оставлен намеренно: нулевой элемент часть браузеров пропускает при озвучивании.',
        'Образец: `.visually-hidden { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }`'
      ]
    },
    {
      id: 'floatWrap',
      label: 'Заметка вынесена к концу строки, и текст её обтекает',
      test: async c => {
        const ltr = await c.measure(1280);
        const fl = floated(ltr);
        if (!fl) return false;
        const parent = fl.parentElement;
        const box = contentEdges(ltr, parent);
        const r = fl.getBoundingClientRect();
        if (r.width < 80 || r.width > (box.right - box.left) * 0.6) return false;
        const after = nextVisible(fl);
        if (!after) return false;
        const ar = after.getBoundingClientRect();
        if (!(ar.top < r.bottom - 4 && ar.top >= r.top - 4)) return false;
        if (box.right - r.right > 8) return false;
        const rtl = await c.measure(1280, { dir: 'rtl' });
        const fl2 = floated(rtl);
        if (!fl2) return false;
        return fl2.getBoundingClientRect().left - contentEdges(rtl, fl2.parentElement).left <= 8;
      },
      where: c => cssLine(c, /\.sidenote|float/i) ??
        (c.html.q('aside') ? null : htmlLine(c, /<\/main\s*>/i)) ?? lastLine(c),
      hints: [
        'Заметка на поле – короткое уточнение, которое не прерывает основной текст: она стоит сбоку, а абзац её обтекает. Это единственная работа, которая осталась у свойства `float`: раскладку страницы собирают Flexbox и Grid.',
        'Добавьте в раздел перед его последним абзацем элемент `<aside class="sidenote">` и задайте ему `float: inline-end`, ограниченную инлайн-ширину и внешний отступ со стороны текста. Вынесенный блок сжимается по своему содержимому, поэтому без явного ограничения его ширина зависит от длины текста и может занять большую часть строки. Сторону задайте логическим значением: проверка измеряет страницу и при письме справа налево, и значение `right` в правом измерении оставит заметку справа.',
        'Образец: `.sidenote { float: inline-end; inline-size: 18rem; max-inline-size: 45%; margin-inline-start: var(--space-m); padding-inline: var(--space-s); }`'
      ]
    },
    {
      id: 'flowRoot',
      label: 'Раздел с заметкой образует контекст форматирования: обтекание не выходит за его границы',
      test: async c => {
        const m = await c.measure(1280);
        const fl = floated(m);
        if (!fl) return false;
        const parent = fl.parentElement;
        const cs = m.cs(parent);
        const display = (cs.display || '').trim();
        const overflow = (cs.overflow || '').trim();
        const bfc = display === 'flow-root' || (Boolean(overflow) && overflow !== 'visible');
        if (!bfc) return false;
        return fl.getBoundingClientRect().bottom <= contentEdges(m, parent).bottom + 1;
      },
      where: c => cssLine(c, /flow-root/i) ?? cssLine(c, /\.sidenote/) ?? lastLine(c),
      hints: [
        'Вынесенный обтеканием элемент ушёл из потока, поэтому родитель не считает его высоту своей. Если заметка выше окружающего текста, она выходит за нижнюю границу раздела и наезжает на следующий.',
        'Задайте разделу, в котором стоит заметка, `display: flow-root`. Это значение создаёт контекст форматирования блока – изолированную область раскладки, которая считает вынесенные элементы своими, – и больше ничего не меняет. Тот же результат даёт любое значение `overflow`, кроме `visible`, но вместе с ним появляется обрезка содержимого.',
        'Образец: `main section { display: flow-root; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    /* Служебная ссылка: класс доступного скрытия или сама ссылка */
    const skip = c.html.q('header > a[href^="#"]') || c.html.q('body > a[href^="#"]');
    if (skip) {
      if (!skip.classList.contains('visually-hidden')) {
        html = addClassToAnchor(html, (skip.getAttribute('href') || '').trim(), 'visually-hidden');
      }
    } else {
      const main = c.html.q('main');
      const id = main?.id || 'content';
      if (main && !main.id) html = html.replace(/<main\b/i, `<main id="${id}"`);
      html = addSkipLink(html, id);
    }

    /* Заметка на поле перед последним абзацем раздела */
    if (!c.html.q('.sidenote')) {
      const index = sidenoteIndex(c.html.doc);
      if (index >= 0) html = insertBeforeParagraph(html, index, SIDENOTE);
    }

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);

    const rules = flowRules({
      listSel: c.html.q('.menu__list') ? '.menu__list' : 'header nav ul',
      itemSel: c.html.q('.menu__item') ? '.menu__item' : 'header nav li',
      linkSel: c.html.q('.menu__link') ? '.menu__link' : 'header nav a',
      rootSel: c.html.q('main section') ? 'main section' : 'main'
    });
    css = `${css.replace(/\s*$/, '')}\n\n${rules}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Что произойдёт, если строчному элементу задать `inline-size`?',
      options: [
        'Свойство не применится',
        'Элемент займёт всю строку',
        'Строка под ним станет выше',
        'Браузер сочтёт это ошибкой'
      ],
      correct: 0,
      explain: 'Размеры применяются только к блочным контейнерам. Чтобы размеры и отступы элемента учитывались в раскладке, его переводят в `inline-block`.'
    },
    {
      q: 'Чем `visibility: hidden` отличается от `display: none`?',
      options: [
        'Элемент сохраняет своё место',
        'Элемент остаётся в дереве доступности',
        'Элемент продолжает принимать нажатия',
        'Правило действует только на текст'
      ],
      correct: 0,
      explain: 'Элемент со значением `visibility: hidden` не виден и не читается программами чтения с экрана, но продолжает занимать место в раскладке. Значение `display: none` убирает его и из потока, и из дерева доступности.'
    },
    {
      q: 'Почему служебную ссылку нельзя скрыть через `display: none`?',
      options: [
        'Она исчезнет и для скринридера',
        'Она перестанет занимать место в потоке',
        'Браузер отменит у неё переход по якорю',
        'Соседние элементы сдвинутся вверх'
      ],
      correct: 0,
      explain: 'Значение `display: none` убирает элемент из дерева доступности, а ссылка нужна именно тем, кто идёт по странице с клавиатуры и через программу чтения с экрана. Поэтому её скрывают только визуально.'
    },
    {
      q: 'Зачем разделу с вынесенным блоком задают `display: flow-root`?',
      options: [
        'Высота раздела учтёт вынесенный блок',
        'Вынесенный блок вернётся в нормальный поток',
        'Текст перестанет обтекать вынесенный блок',
        'Внешние отступы соседних разделов сложатся'
      ],
      correct: 0,
      explain: 'Вынесенный обтеканием блок не участвует в подсчёте высоты родителя, пока родитель не образует контекст форматирования. Значение `flow-root` создаёт его и больше ничего не меняет.'
    },
    {
      q: 'Откуда берётся зазор между строчно-блочными пунктами меню?',
      options: [
        'Из пробелов между тегами в разметке',
        'Из внешних отступов, заданных пунктам',
        'Из внутренних отступов самого списка',
        'Из свойства `column-gap` у контейнера'
      ],
      correct: 0,
      explain: 'Строчно-блочные элементы стоят в строке как слова, и перевод строки между тегами браузер считает пробелом. В Flexbox и Grid этого зазора нет, а расстояние задаёт свойство `gap`.'
    }
  ],

  passScore: 0.8
};
