/* ==================================================================
   Шаг css-07 · Пользовательские свойства и темы
   Модуль «CSS: оформление». Продолжает оба файла шага css-06
   (starter: previous для HTML и CSS).

   Что делает студент:
   – выносит цвета шага css-06 в токены на :root в слое base;
   – заменяет литеральные значения цвета в правилах на var(--токен);
   – объявляет color-scheme: light dark;
   – применяет акцентный токен к заголовку страницы и ссылкам;
   – добавляет @media (prefers-color-scheme: dark) и переопределяет
     в нём токены, не трогая правила компонентов.

   Проверки по результату измеряют страницу дважды: в светлой и в
   тёмной теме (c.measure(1280, { theme: 'light' | 'dark' })). Окно
   результата имитирует prefers-color-scheme переписыванием условий
   @media, поэтому тема задаётся явно в каждой проверке, а не берётся
   из настроек окна.

   Помощники измерения цвета (over, backdrop, luminance, readable)
   повторяют шаг css-06; когда они понадобятся третьему шагу, их
   место – в shared.js.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { contrast, NAMED } from '../../js/colors.js';
import {
  linked, syntax, cssLine, htmlLine, addToHead, STYLE_LINK,
  rulesFor, inLayer, rgbOf, computedColor, addClassToParagraph
} from './shared.js';

const lastLine = c => ({ file: 'css', line: Math.max(1, c.css.text.split('\n').length) });

/* Порог контраста уровня AA для основного текста */
const AA = 4.5;

/* ---------- Цвет на отрисованной странице ---------- */

const WHITE = { r: 255, g: 255, b: 255, a: 1 };

/* Цвет, вычисленный браузером, в виде { r, g, b, a }. Записи rgb()
   разбираются строкой, остальные (oklab, oklch, color()) – отрисовкой
   на холсте 1x1: вернуть их в каналы иначе нельзя. */
function rgbAny(m, value) {
  const direct = rgbOf(value);
  if (direct) return direct;
  const v = String(value ?? '').trim();
  if (!v || /^(transparent|none)$/i.test(v)) return null;
  try {
    const canvas = m.doc.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = v;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, a: a / 255 };
  } catch { return null; }
}

/* Цвет в виде строки для сравнения значений между собой */
const colorKey = col => (col ? `${Math.round(col.r)} ${Math.round(col.g)} ${Math.round(col.b)} ${col.a.toFixed(2)}` : null);

/* Наложение полупрозрачного цвета на цвет под ним */
function over(top, bottom) {
  const a = top.a + bottom.a * (1 - top.a);
  if (!a) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = k => (top[k] * top.a + bottom[k] * bottom.a * (1 - top.a)) / a;
  return { r: mix('r'), g: mix('g'), b: mix('b'), a };
}

/* Непрозрачный фон под элементом: фоны элемента и его предков */
function backdrop(m, el) {
  const stack = [];
  for (let node = el; node; node = node.parentElement) {
    const cs = m.cs(node);
    const c = cs ? rgbAny(m, cs.backgroundColor) : null;
    if (!c || c.a === 0) continue;
    stack.push(c);
    if (c.a >= 1) break;
  }
  return stack.reduceRight((under, top) => over(top, under), WHITE);
}

/* Относительная яркость цвета */
function luminance({ r, g, b }) {
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/* Контраст текста элемента с фоном, который под ним получился */
function readable(m, el) {
  const cs = m.cs(el);
  const fg = cs ? rgbAny(m, cs.color) : null;
  return fg ? contrast(fg, backdrop(m, el)) : 0;
}

/* Отрисован ли элемент: у содержимого video и audio вычисленных
   значений нет, и в проверку цвета такие элементы не попадают */
const shown = (m, el) => Boolean(el && m.cs(el) && m.cs(el).color);

const area = (m, tag) => m.q(`body > ${tag}`) || m.q(tag);
const colorOf = (m, el) => (shown(m, el) ? colorKey(rgbAny(m, m.cs(el).color)) : null);

/* ---------- Токены ---------- */

/* Селектор, которым объявляют токены всей страницы */
const ROOT_SEL = /^(:root|html|html:root|:where\(:root\)|:root:where\(html\))$/i;
const isRootRule = r => (r?.selectors || []).some(s => ROOT_SEL.test(s.trim()));

/* Имена объявленных пользовательских свойств */
const tokenNames = c => [...new Set(c.css.decls.filter(d => d.prop.startsWith('--')).map(d => d.prop))];

/* Токены, объявленные на :root в слое base */
const baseTokens = c => c.css.rules
  .filter(r => isRootRule(r) && inLayer(r, 'base'))
  .flatMap(r => r.decls.filter(d => d.prop.startsWith('--')));

/* Вычисленные значения токенов, которые браузер понимает как цвет.
   Значения берутся с корневого элемента, поэтому в тёмной теме
   возвращаются уже переопределённые цвета. */
function tokenColors(c, m) {
  const cs = m.cs(m.doc.documentElement);
  const out = new Set();
  for (const name of tokenNames(c)) {
    const raw = (cs.getPropertyValue(name) || '').trim();
    if (!raw) continue;
    const value = computedColor(m, raw);
    const resolved = value ? colorKey(rgbAny(m, value)) : null;
    if (resolved) out.add(resolved);
  }
  return out;
}

/* ---------- Литеральный цвет в значении ---------- */

/* Значение без обращений к токенам, адресов и строк */
function withoutTokens(value) {
  let s = String(value ?? '');
  let prev;
  do { prev = s; s = s.replace(/var\(\s*--[^()]*\)/gi, ' T '); } while (s !== prev);
  return s.replace(/url\([^)]*\)/gi, ' U ').replace(/"[^"]*"|'[^']*'/g, ' S ');
}

const HEX = /#[0-9a-fA-F]{3,8}\b/;

/* Остался ли в значении цвет, записанный напрямую, а не токеном */
function hasLiteralColor(value) {
  const s = withoutTokens(value);
  if (HEX.test(s)) return true;
  if (/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/i.test(s)) return true;
  return s.split(/[\s,()/]+/).filter(Boolean)
    .some(t => t.toLowerCase() !== 'transparent' && Object.hasOwn(NAMED, t.toLowerCase()));
}

/* Объявления цвета и фона в правилах оформления: без токенов на :root */
const COLOR_PROP = /^(color|background|background-color|background-image)$/i;
const colorDecls = c => c.css.decls.filter(d =>
  COLOR_PROP.test(d.prop.trim()) && !d.rule?.prelude?.startsWith('@') && !isRootRule(d.rule));

/* ---------- Тёмная тема ---------- */

const DARK_QUERY = /prefers-color-scheme\s*:\s*dark/i;
const inDark = d => (d.context || []).some(p => DARK_QUERY.test(p));
const darkTokenDecls = c => c.css.decls.filter(d => d.prop.startsWith('--') && inDark(d));

/* ---------- Правильный вариант ---------- */

const TOKEN_RULES = [
  '@layer base {',
  '  /* Токены страницы: роль, а не внешний вид */',
  '  :root {',
  '    /* Светлая и тёмная схема поддерживаются обе */',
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
  '  /* Тёмная тема переопределяет только токены */',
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
  '}'
].join('\n');

const COMPONENT_RULES = [
  '@layer components {',
  '  /* Акцент: заголовок страницы и ссылки основного содержимого */',
  '  h1 {',
  '    color: var(--color-accent);',
  '  }',
  '',
  '  main a {',
  '    color: var(--color-accent);',
  '  }',
  '',
  '  /* Шапка: градиент из двух токенов */',
  '  header {',
  '    background-image: linear-gradient(to bottom, var(--color-surface), var(--color-bg));',
  '  }',
  '',
  '  .lead {',
  '    background-color: var(--color-surface);',
  '  }',
  '',
  '  /* Оттенок заметки вычисляется из её цвета */',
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
  '}'
].join('\n');

/* Правила предыдущих шагов без цвета – основа, если таблица стилей
   пустая или с ошибками */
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
    '}',
    '',
    '@layer base {',
    '  body {',
    '    font-family: "PT Sans", Arial, sans-serif;',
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
    ''
  ].join('\n');
}

/* Убрать из таблицы стилей объявления цвета и фона: их место занимают
   правила на токенах. Комментарии при разборе заменяются пробелами с
   сохранением переводов строки, поэтому номера строк совпадают с
   исходным текстом и строки можно удалять по номеру. */
function stripColorDecls(css, decls) {
  const drop = new Set();
  for (const d of decls) {
    const height = String(d.raw ?? '').split('\n').length;
    for (let i = 0; i < height; i++) drop.add(d.line + i);
  }
  const kept = css.split('\n').filter((_, i) => !drop.has(i + 1));
  let out = kept.join('\n');
  let prev;
  do {
    prev = out;
    out = out.replace(/^[ \t]*[^{}\n]+\{[ \t]*\n(?:[ \t]*(?:\/\*[^\n]*\*\/[ \t]*)?\n)*[ \t]*\}[ \t]*\n?/gm, '');
  } while (out !== prev);
  return out.replace(/\n{3,}/g, '\n\n');
}

/* Абзац для класса note, если класс из шага 3 потерялся */
function noteTarget(doc) {
  return [...doc.querySelectorAll('main section p')].find(p =>
    !p.classList.length && !p.hasAttribute('style') && !p.closest('blockquote, form, figure, details, table'));
}

export default {
  title: 'Пользовательские свойства и темы',
  files: ['html', 'css'],

  theory: `
<h2>Пользовательские свойства и темы</h2>
<p class="lead">В предыдущем шаге каждый цвет был записан в том правиле, где он понадобился. Пока цветов пять, это терпимо; когда их тридцать и к ним добавляется вторая тема, менять оформление становится нечем. Пользовательские свойства превращают разрозненные значения в словарь проекта: цвет объявляется один раз под осмысленным именем, а правила ссылаются на это имя.</p>

<h3>Объявление и чтение</h3>
<p>Пользовательское свойство – это обычное объявление CSS, имя которого начинается с двух дефисов. Значением может быть что угодно: цвет, размер, шрифтовой стек, список значений.</p>
<pre><code>@layer base {
  :root {
    --color-bg: #FBFBFD;
    --color-text: #14161E;
  }

  body {
    color: var(--color-text);
    background-color: var(--color-bg);
  }
}</code></pre>
<ul class="parts">
  <li><code class="parts__tag">--color-bg</code>Имя свойства. Регистр учитывается: <code>--Color-Bg</code> – другое свойство.</li>
  <li><code class="parts__tag">:root</code>Селектор корневого элемента, то есть <code>html</code>. Объявленное здесь свойство доступно всей странице.</li>
  <li><code class="parts__tag">var(--color-bg)</code>Чтение значения. Функция <code>var()</code> подставляет значение свойства на месте значения любого другого свойства.</li>
  <li><code class="parts__tag">var(--color-bg, #FFF)</code>Запас на случай, когда свойство не объявлено: второй аргумент используется вместо него.</li>
</ul>

<h3>Переменная, которая живёт в каскаде</h3>
<p>Пользовательские свойства не похожи на переменные препроцессоров, которые подставляются до того, как браузер увидит стили. Это полноправные свойства CSS, и ведут они себя соответственно.</p>
<table class="rubric">
  <caption>Три следствия, которые важны на практике</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что это даёт</th></tr>
  </thead>
  <tbody>
    <tr><td>значение наследуется</td><td>объявленное на <code>:root</code> доступно каждому элементу страницы</td></tr>
    <tr><td>значение подчиняется каскаду</td><td>переобъявление на предке меняет всё его поддерево, а не страницу целиком</td></tr>
    <tr><td>значение вычисляется браузером</td><td>одно изменение на <code>:root</code> перерисовывает все правила, которые его читают</td></tr>
  </tbody>
</table>
<p>Второе следствие отвечает за варианты блоков. Карточка с классом-модификатором переобъявляет токен у себя, и всё её содержимое перекрашивается, хотя правила внутренних элементов не менялись.</p>
<pre><code>.card {
  --card-accent: var(--color-accent);
  border-inline-start: 4px solid var(--card-accent);
}

.card--warning {
  --card-accent: var(--color-note);
}</code></pre>

<h3>Токены – словарь проекта</h3>
<p>Пользовательское свойство, которое описывает решение дизайна, а не случайное значение, называют токеном. Токены составляют словарь: правила перестают содержать значения и состоят из ссылок на решения.</p>
<table class="rubric">
  <caption>Группы токенов небольшого проекта</caption>
  <thead>
    <tr><th scope="col">Группа</th><th scope="col">Примеры имён</th><th scope="col">Что описывает</th></tr>
  </thead>
  <tbody>
    <tr><td>цвет</td><td><code>--color-bg</code>, <code>--color-text</code>, <code>--color-accent</code>, <code>--color-surface</code></td><td>палитру и её роли</td></tr>
    <tr><td>типографика</td><td><code>--font-base</code>, <code>--size-text</code>, <code>--leading-text</code></td><td>шрифтовые стеки, кегли, интерлиньяж</td></tr>
    <tr><td>пространство</td><td><code>--space-2</code>, <code>--space-4</code>, <code>--radius</code></td><td>шкалу отступов и скруглений</td></tr>
  </tbody>
</table>
<p>Имя токена описывает роль значения, а не его вид: <code>--color-accent</code>, а не <code>--color-blue</code>. Иначе в тёмной теме акцент становится светло-голубым, и имя начинает врать. По той же причине роли разделяют: фон страницы и фон приподнятого блока – два разных токена, даже если сейчас цвета у них близки.</p>
<p>Токены типографики и пространства разбираются в следующих шагах; здесь собирается цветовая группа, потому что именно она меняется в теме.</p>

<h3>Производные цвета</h3>
<p>Часть палитры не нужно задавать вручную: оттенки вычисляются из основного цвета, и тогда тема задаётся меньшим числом значений.</p>
<pre><code>.note {
  color: var(--color-note);
  background-color: color-mix(in oklab, var(--color-note) 8%, transparent);
}</code></pre>
<p>Функция <code>color-mix()</code> смешивает два цвета в заданной пропорции. Смесь с <code>transparent</code> даёт тот же цвет с нужной плотностью, поэтому фон заметки получается из её цвета текста и меняется вместе с ним. Пространство <code>oklab</code> указано потому, что смешивание в нём не даёт грязных промежуточных оттенков, в отличие от <code>srgb</code>.</p>
<p>Так же устроены и ряды оттенков одного тона: запись <code>oklch()</code> принимает светлоту, насыщенность и тон по отдельности, а значит, тон можно держать в токене и менять только светлоту.</p>

<h3>Тёмная тема</h3>
<p>Операционная система сообщает браузеру, какую схему предпочитает пользователь, а браузер – странице, через медиапризнак <code>prefers-color-scheme</code>. В теме меняются значения токенов, а правила компонентов остаются прежними.</p>
<pre><code>@layer base {
  :root {
    color-scheme: light dark;

    --color-bg: #FBFBFD;
    --color-text: #14161E;
    --color-accent: #1A40E7;
  }

  @media (prefers-color-scheme: dark) {
    :root {
      --color-bg: #14161E;
      --color-text: #F3F5FE;
      --color-accent: #A9BCFF;
    }
  }
}</code></pre>
<p>Свойство <code>color-scheme</code> решает отдельную задачу. Поля формы, полосы прокрутки, выпадающие списки и системные цвета рисует сам браузер, и таблица стилей до них не достаёт. Значение <code>light dark</code> сообщает браузеру, что страница поддерживает обе схемы, и он перекрашивает эти элементы сам. Без него в тёмной теме остаются белые поля ввода и светлая полоса прокрутки.</p>
<p>Есть и запись без медиазапроса – функция <code>light-dark()</code>, которая принимает два значения и выбирает одно по действующей схеме. Она короче, но работает только при объявленном <code>color-scheme</code> и поддерживается браузерами недавно, поэтому в курсе тема строится на медиазапросе. Переключатель темы в окне результата имитирует именно <code>prefers-color-scheme</code>.</p>

<div class="callout callout--code">
  <strong class="callout__title">Чего токен не умеет</strong>
  <p>Функция <code>var()</code> подставляет только значение. Имя свойства, селектор и условие медиазапроса токеном не задаются: запись <code>@media (min-width: var(--bp))</code> не работает. Поэтому контрольные точки адаптивности в токенах не хранят – это ограничение разбирается в шаге о медиазапросах.</p>
</div>

<h3>Контраст в двух темах</h3>
<p>Тема – это не инверсия светлой палитры. Пара «текст и фон» проверяется в каждой теме отдельно, и тёмная требует внимания к двум вещам.</p>
<ul class="parts">
  <li><code class="parts__tag">акцент</code>Насыщенный цвет, читаемый на белом, на тёмном фоне почти не виден: контраст синего <code>#1A40E7</code> с чёрным около 1,4:1. В тёмной теме акцент берут светлее.</li>
  <li><code class="parts__tag">белый текст</code>Чистый белый на чёрном даёт избыточный контраст 21:1 и заметное мерцание тонких штрихов. Для тёмной темы берут очень светлый серый, а не <code>#FFF</code>, и фон чуть светлее чёрного.</li>
</ul>
<p>Ссылки проверяются отдельно: цвет ссылки должен отличаться не только от фона, но и от окружающего текста, иначе ссылка перестаёт быть заметной. Требование уровня AA для такой пары – 3:1 между цветом ссылки и цветом текста, если ссылка ничем больше не выделена.</p>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>токены объявлены в правиле <code>body</code>, а не на <code>:root</code>, и недоступны элементам вне <code>body</code>;</li>
    <li>в <code>var()</code> забыты дефисы: <code>var(color-bg)</code> не ссылается ни на что, объявление отбрасывается;</li>
    <li>имя токена описывает цвет, а не роль, и после сборки тёмной темы противоречит значению;</li>
    <li>в тёмной теме переопределены правила компонентов, а не токены: правил становится вдвое больше;</li>
    <li>не объявлено <code>color-scheme</code>, и поля формы остаются светлыми на тёмной странице;</li>
    <li>акцентный цвет в тёмной теме оставлен прежним и не проходит порог контраста.</li>
  </ul>
</div>
`,

  task: [
    'Соберите цветовые токены страницы и тёмную тему: правила оформления должны ссылаться на токены, а тема – менять только их значения.',
    'Во вкладке `style.css` объявите в слое `base` правило для `:root`: не меньше пяти цветовых токенов с именами по роли и объявление `color-scheme: light dark`. Замените в правилах оформления все записанные напрямую цвета на `var(--токен)` – у `body`, заметки `.note`, шапки `header` и подвала `footer`. Акцентным токеном задайте цвет заголовка `h1` и ссылок в `main`, проверив контраст с фоном. Затем добавьте `@media (prefers-color-scheme: dark)` и переопределите в нём токены так, чтобы в тёмной теме читались основной текст, заметка, ссылки и подвал.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'tokens',
      label: 'В слое `base` у `:root` объявлено не меньше пяти цветовых токенов, и `body` читает их через `var()`',
      test: async c => {
        const declared = baseTokens(c);
        if (declared.length < 5) return false;
        const names = new Set(declared.map(d => d.prop));
        const uses = c.css.decls.filter(d => /^(color|background-color)$/i.test(d.prop.trim()) &&
          d.rule?.selectors?.some(s => /^body$/i.test(s.trim())) &&
          [...names].some(n => new RegExp(`var\\(\\s*${n}\\b`).test(d.value)));
        if (uses.length < 2) return false;
        const m = await c.measure(1280, { theme: 'light' });
        const colors = tokenColors(c, m);
        return colors.size >= 3 && readable(m, m.q('body')) >= AA;
      },
      where: c => cssLine(c, /:root\b/) ?? cssLine(c, /@layer\s+base\s*\{/i) ?? lastLine(c),
      hints: [
        'Токены объявляются один раз для всей страницы – в правиле `:root` внутри слоя `base`. Имя начинается с двух дефисов и описывает роль цвета: фон страницы, цвет текста, акцент, фон приподнятого блока.',
        'После объявления токена правило перестаёт содержать само значение: вместо `color: #14161E;` у `body` пишется `color: var(--color-text);`. Два объявления `body` – цвет текста и фон – должны читать токены. Проверьте дефисы в `var()`: без них ссылка не работает.',
        'Образец: `:root { --color-bg: #FBFBFD; --color-text: #14161E; --color-accent: #1A40E7; --color-surface: #E7EAFD; --color-note: #8A1C1C; }`, затем `body { color: var(--color-text); background-color: var(--color-bg); }`.'
      ]
    },
    {
      id: 'colorScheme',
      label: 'У `:root` объявлено `color-scheme: light dark` – браузер перекрашивает поля формы и полосы прокрутки',
      test: async c => {
        const ruled = c.css.rules.filter(isRootRule)
          .some(r => r.decls.some(d => d.prop.toLowerCase() === 'color-scheme'));
        if (!ruled) return false;
        const m = await c.measure(1280, { theme: 'light' });
        const value = (m.cs(m.doc.documentElement).colorScheme || '').toLowerCase();
        return /light/.test(value) && /dark/.test(value);
      },
      where: c => cssLine(c, /color-scheme\s*:/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Поля формы, полосы прокрутки и выпадающие списки рисует сам браузер, и правила таблицы стилей до них не достают.',
        'Объявление `color-scheme` сообщает браузеру, какие схемы поддерживает страница; оба ключевых слова перечисляются через пробел и пишутся в том же правиле `:root`, где объявлены токены.',
        'Образец: `color-scheme: light dark;` первой строкой в правиле `:root`.'
      ]
    },
    {
      id: 'accent',
      label: 'Акцентный токен задаёт цвет заголовка `h1` и ссылок в `main`, контраст с фоном не ниже 4,5:1',
      test: async c => {
        const m = await c.measure(1280, { theme: 'light' });
        const colors = tokenColors(c, m);
        const body = m.q('body');
        const h1 = m.q('h1');
        const links = m.qa('main a').filter(a => shown(m, a));
        if (!body || !h1 || !links.length) return false;
        const text = colorOf(m, body);
        const heading = colorOf(m, h1);
        if (!colors.has(heading) || heading === text || readable(m, h1) < AA) return false;
        return links.every(a => {
          const own = colorOf(m, a);
          return colors.has(own) && own !== text && readable(m, a) >= AA;
        });
      },
      where: c => cssLine(c, /\bmain\s+a\b/i) ?? cssLine(c, /\bh1\b/i) ?? cssLine(c, /--color-accent/) ?? lastLine(c),
      hints: [
        'Акцентный цвет страницы задаётся токеном и применяется там, где нужно выделение: заголовок `h1` и ссылки основного содержимого.',
        'Правила пишутся в слое `components`: одно для `h1`, другое для `main a`, значение в обоих – `var()` с именем акцентного токена. Акцент должен отличаться от цвета основного текста, иначе выделения не видно, и давать с фоном контраст не ниже 4,5:1.',
        'Образец: `h1 { color: var(--color-accent); }` и `main a { color: var(--color-accent); }`.'
      ]
    },
    {
      id: 'tokensOnly',
      label: 'В правилах оформления не осталось цветов, записанных напрямую – только токены',
      test: c => {
        const decls = colorDecls(c);
        if (!decls.length) return false;
        if (decls.some(d => hasLiteralColor(d.value))) return false;
        return decls.filter(d => /var\(\s*--/.test(d.value)).length >= 4;
      },
      where: c => {
        const bad = colorDecls(c).find(d => hasLiteralColor(d.value));
        return bad ? { file: 'css', line: bad.line } : cssLine(c, /var\(\s*--/) ?? lastLine(c);
      },
      hints: [
        'Цвет, записанный прямо в правиле, темой не управляется: при переключении схемы он останется прежним. Все объявления `color`, `background-color` и `background-image` вне правила `:root` должны ссылаться на токены.',
        'Отмеченная строка содержит значение, записанное напрямую. Перенесите это значение в токен на `:root` и подставьте вместо него `var()`. Градиент в шапке собирается из двух токенов; ключевые слова `currentColor` и `transparent` остаются как есть, они не привязаны к палитре.',
        'Было: `header { background-image: linear-gradient(to bottom, #E7EAFD, #FBFBFD); }`. Стало: `header { background-image: linear-gradient(to bottom, var(--color-surface), var(--color-bg)); }`.'
      ]
    },
    {
      id: 'darkTokens',
      label: 'В `@media (prefers-color-scheme: dark)` переопределены токены, и страница становится тёмной',
      test: async c => {
        if (darkTokenDecls(c).length < 3) return false;
        const light = await c.measure(1280, { theme: 'light' });
        const dark = await c.measure(1280, { theme: 'dark' });
        const lightBody = light.q('body');
        const darkBody = dark.q('body');
        if (!lightBody || !darkBody) return false;
        const gap = luminance(backdrop(light, lightBody)) - luminance(backdrop(dark, darkBody));
        return gap > 0.3 && readable(dark, darkBody) >= AA;
      },
      where: c => cssLine(c, /prefers-color-scheme/i) ?? cssLine(c, /:root\b/) ?? lastLine(c),
      hints: [
        'Тёмная тема – это блок `@media (prefers-color-scheme: dark)`, в котором правило `:root` объявляет те же токены с другими значениями. Правила компонентов при этом не дублируются.',
        'Переопределить нужно по меньшей мере фон страницы, цвет текста и акцент: фон – тёмный, текст – очень светлый серый, акцент – светлее исходного. Чистый белый текст на чёрном фоне не берут: контраст 21:1 утомляет при чтении.',
        'Образец: `@media (prefers-color-scheme: dark) { :root { --color-bg: #14161E; --color-text: #F3F5FE; --color-accent: #A9BCFF; } }`.'
      ]
    },
    {
      id: 'darkReadable',
      label: 'В тёмной теме читаются основной текст, заметка, ссылки и подвал',
      test: async c => {
        if (darkTokenDecls(c).length < 3) return false;
        const m = await c.measure(1280, { theme: 'dark' });
        const footer = area(m, 'footer');
        const parts = [m.q('body'), m.q('h1'), m.q('.note'), footer, ...m.qa('main a')];
        if (footer) parts.push(...footer.querySelectorAll('a'));
        return parts.filter(el => shown(m, el)).every(el => readable(m, el) >= AA);
      },
      where: c => cssLine(c, /prefers-color-scheme/i) ?? lastLine(c),
      hints: [
        'Переключите тему в окне результата на тёмную и посмотрите на страницу целиком: подвал, заметка и ссылки окрашены своими токенами, и каждый из них нужно проверить отдельно.',
        'Чаще всего не проходят три места: заметка, у которой цвет текста остался тёмно-красным; подвал, собранный в обратной схеме и в тёмной теме слившийся с фоном; акцент ссылок, оставленный насыщенным. Для каждого из них в тёмной теме задаётся своё значение токена.',
        'Образец: в блоке тёмной темы `--color-note: #FFB4A9;`, `--color-footer-bg: #0B0C12;`, `--color-footer-text: #F3F5FE;`.'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    if (!c.html.q('.note')) {
      const target = noteTarget(c.html.doc);
      if (target) html = addClassToParagraph(html, [...c.html.doc.querySelectorAll('p')].indexOf(target), 'note');
    }

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    else css = stripColorDecls(css, colorDecls(c));
    css = `${css.replace(/\s*$/, '')}\n\n${TOKEN_RULES}\n\n${COMPONENT_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Почему токены объявляют на `:root`, а не в правиле `body`?',
      options: [
        'Значение наследуется всей страницей, включая `html`',
        'В правиле `body` пользовательские свойства запрещены',
        'Селектор `:root` имеет более высокую специфичность',
        'Иначе браузер не сможет вычислить значение в `var()`'
      ],
      correct: 0,
      explain: 'Пользовательское свойство наследуется, поэтому объявленное на корневом элементе доступно каждому элементу страницы. В правиле `body` оно тоже работает, но элементы вне `body` его не получат.'
    },
    {
      q: 'Что произойдёт при записи `color: var(--color-text, #14161E)`, если токен не объявлен?',
      options: [
        'Будет использовано второе значение',
        'Объявление будет отброшено целиком',
        'Цвет достанется от родителя по наследству',
        'Браузер сообщит об ошибке в консоли'
      ],
      correct: 0,
      explain: 'Второй аргумент `var()` – запасное значение: оно подставляется, когда свойство не объявлено. Без запаса объявление с неизвестным токеном отбрасывается.'
    },
    {
      q: 'Почему токен называют `--color-accent`, а не `--color-blue`?',
      options: [
        'Имя описывает роль, а не конкретный цвет',
        'Имена цветов CSS нельзя использовать в токенах',
        'Так короче и привычнее для таблицы стилей',
        'Иначе токен не удастся переопределить в теме'
      ],
      correct: 0,
      explain: 'В тёмной теме акцент станет светлым, и имя `--color-blue` начнёт противоречить значению. Имя по роли остаётся верным при любой палитре.'
    },
    {
      q: 'Что меняет блок `@media (prefers-color-scheme: dark)` в правильно собранной теме?',
      options: [
        'Значения токенов на `:root`',
        'Правила всех компонентов страницы',
        'Настройку схемы в операционной системе',
        'Значение свойства `color-scheme` у страницы'
      ],
      correct: 0,
      explain: 'Правила компонентов читают токены, поэтому теме достаточно переобъявить их значения. Медиапризнак сообщает предпочтение системы, но не меняет его.'
    },
    {
      q: 'Зачем странице объявление `color-scheme: light dark`?',
      options: [
        'Браузер перекрашивает поля и полосы прокрутки',
        'Оно включает блок тёмной темы в таблице стилей',
        'Без него функция `var()` не читает токены темы',
        'Оно задаёт тёмный фон и светлый цвет текста сразу'
      ],
      correct: 0,
      explain: 'Элементы, которые рисует браузер, таблице стилей недоступны. Объявление сообщает ему, что страница поддерживает обе схемы, и он подбирает для них системные цвета.'
    }
  ],

  passScore: 0.8
};
