/* ==================================================================
   Шаг css-06 · Цвет и фон
   Модуль «CSS: оформление». Продолжает оба файла шага css-05
   (starter: previous для HTML и CSS).

   Что делает студент:
   – задаёт у body фон страницы рядом с цветом текста в слое base;
   – выделяет заметку .note фоном с альфа-каналом;
   – даёт шапке фон-градиент через background-image;
   – собирает подвал в обратной схеме: тёмный фон, светлый текст,
     читаемая ссылка (currentColor);
   – убирает из разметки оставшиеся атрибуты style с цветом.

   Проверки по результату сравнивают вычисленные браузером цвета и
   считают контраст. Фон под элементом собирается из фонов самого
   элемента и его предков (функция backdrop): полупрозрачные слои
   накладываются друг на друга, под всеми – белое полотно окна.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { contrast } from '../../js/colors.js';
import {
  linked, syntax, cssLine, htmlLine, addToHead, STYLE_LINK,
  rulesFor, inLayer, rgbOf, addClassToParagraph
} from './shared.js';

const lastLine = c => ({ file: 'css', line: Math.max(1, c.css.text.split('\n').length) });

/* Порог контраста уровня AA для основного текста */
const AA = 4.5;

const BG_PROP = /^background(-color)?$/;

/* ---------- Цвет на отрисованной странице ---------- */

const WHITE = { r: 255, g: 255, b: 255, a: 1 };

/* Наложение полупрозрачного цвета на цвет под ним */
function over(top, bottom) {
  const a = top.a + bottom.a * (1 - top.a);
  if (!a) return { r: 0, g: 0, b: 0, a: 0 };
  const mix = k => (top[k] * top.a + bottom[k] * bottom.a * (1 - top.a)) / a;
  return { r: mix('r'), g: mix('g'), b: mix('b'), a };
}

/* Непрозрачный фон под элементом: фоны элемента и его предков,
   наложенные друг на друга; под всеми – белое полотно окна */
function backdrop(m, el) {
  const stack = [];
  for (let node = el; node; node = node.parentElement) {
    const cs = m.cs(node);
    const c = cs ? rgbOf(cs.backgroundColor) : null;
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
  const fg = cs ? rgbOf(cs.color) : null;
  return fg ? contrast(fg, backdrop(m, el)) : 0;
}

const area = (m, tag) => m.q(`body > ${tag}`) || m.q(tag);

/* ---------- Разметка ---------- */

/* Объявления цвета и фона в атрибуте style */
const COLOR_DECL = /^(color|background(-color|-image|-repeat|-position|-size|-attachment)?)\s*:/i;

const inlineColored = c => c.html.qa('[style]').filter(el =>
  (el.getAttribute('style') || '').split(';').some(d => COLOR_DECL.test(d.trim())));

/* Абзац для класса note, если класс из шага 3 потерялся */
function noteTarget(doc) {
  return [...doc.querySelectorAll('main section p')].find(p =>
    !p.classList.length && !p.hasAttribute('style') && !p.closest('blockquote, form, figure, details, table'));
}

/* Убрать из атрибутов style цвет и фон; опустевший атрибут – целиком */
function stripColorStyles(html) {
  return html.replace(/\s*style\s*=\s*(["'])([^"']*)\1/gi, (whole, q, value) => {
    const kept = value.split(';').map(d => d.trim()).filter(Boolean).filter(d => !COLOR_DECL.test(d));
    return kept.length ? ` style="${kept.join('; ')};"` : '';
  });
}

/* ---------- Правильный вариант ---------- */

const BASE_RULES = [
  '@layer base {',
  '  /* Цвет текста и фон страницы задаются парой */',
  '  body {',
  '    background-color: #FBFBFD;',
  '  }',
  '}'
].join('\n');

const COMPONENT_RULES = [
  '@layer components {',
  '  /* Шапка: градиент – это изображение, а не цвет */',
  '  header {',
  '    background-image: linear-gradient(to bottom, #E7EAFD, #FBFBFD);',
  '  }',
  '',
  '  /* Фон первого абзаца перенесён из атрибута style */',
  '  .lead {',
  '    background-color: #E7EAFD;',
  '  }',
  '',
  '  /* Заметка: альфа-канал 8 %, сквозь фон видна страница */',
  '  .note {',
  '    background-color: rgb(138 28 28 / 8%);',
  '  }',
  '',
  '  /* Подвал: обратная схема, контраст около 16:1 */',
  '  footer {',
  '    color: #F3F5FE;',
  '    background-color: #14161E;',
  '  }',
  '',
  '  /* Ссылка подвала берёт вычисленный цвет текста */',
  '  footer a {',
  '    color: currentColor;',
  '  }',
  '}'
].join('\n');

/* Если таблица стилей пустая или с ошибками – начать с правил прошлых шагов */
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
    '    color: #14161E;',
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
    '  .note {',
    '    color: #8A1C1C;',
    '  }',
    '}',
    ''
  ].join('\n');
}

export default {
  title: 'Цвет и фон',
  files: ['html', 'css'],

  theory: `
<h2>Цвет и фон</h2>
<p class="lead">Цвет в CSS задают два разных свойства: <code>color</code> отвечает за текст, <code>background-color</code> – за фон. Значения у них одинаковые, а поведение разное: цвет текста наследуется, фон – нет. К этой паре добавляются прозрачность, градиенты и фоновые изображения, а также единственное требование, которое проверяется измерением, – контраст.</p>

<h3>Два свойства, одна палитра</h3>
<p>В модуле HTML цвет задавался атрибутом <code>style</code> у отдельных элементов. В таблице стилей он задаётся правилом и действует на все элементы, которые выбирает селектор.</p>
<pre><code>@layer base {
  body {
    color: #14161E;
    background-color: #FBFBFD;
  }
}</code></pre>
<table class="rubric">
  <caption>Чем отличаются color и background-color</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Наследование</th><th scope="col">Начальное значение</th></tr>
  </thead>
  <tbody>
    <tr><td><code>color</code></td><td>наследуется потомками</td><td>чёрный цвет системной палитры</td></tr>
    <tr><td><code>background-color</code></td><td>не наследуется</td><td><code>transparent</code>: сквозь элемент виден фон предка</td></tr>
  </tbody>
</table>
<p>Отсюда главное правило работы с цветом: фон и цвет текста задаются вместе. Если задан только фон, цвет текста достанется от предка, и на новом фоне он может оказаться нечитаемым. Обратная ошибка такая же: светлый текст без тёмного фона исчезает на белой странице.</p>

<h3>Запись цвета и альфа-канал</h3>
<p>Способы записи разбирались в модуле HTML; в таблице стилей к каждому из них добавляется четвёртое значение – альфа-канал, то есть плотность цвета.</p>
<ul class="parts">
  <li><code class="parts__tag">#1A40E7</code>Шестнадцатеричная запись: по две цифры на красный, зелёный и синий канал.</li>
  <li><code class="parts__tag">#1A40E71A</code>Та же запись с альфа-каналом: две последние цифры задают плотность, <code>00</code> – полная прозрачность, <code>FF</code> – плотный цвет.</li>
  <li><code class="parts__tag">rgb(26 64 231 / 10%)</code>Функциональная запись: каналы через пробел, альфа-канал после косой черты в процентах или долях единицы.</li>
  <li><code class="parts__tag">hsl(229 81% 50%)</code>Тон, насыщенность, светлота. Удобна, когда из одного тона нужен ряд оттенков: меняется только светлота.</li>
  <li><code class="parts__tag">transparent</code>Полностью прозрачный цвет. Это не «нет фона», а фон с нулевой плотностью.</li>
  <li><code class="parts__tag">currentColor</code>Вычисленное значение свойства <code>color</code> этого элемента. Фон, рамка или ссылка повторяют цвет текста, и при его смене менять их не нужно.</li>
</ul>
<p>Полупрозрачный фон отличается от плотного тем, что зависит от того, на чём он лежит: один и тот же <code>rgb(26 64 231 / 10%)</code> на белой странице даст бледно-голубой оттенок, а на тёмной – едва заметный тёмный. Это свойство и используют для выделения заметок: блок остаётся связанным с фоном страницы.</p>

<h3>Современная запись</h3>
<p>Записи <code>rgb()</code> и <code>hsl()</code> описывают цвет так, как его смешивает экран, а не так, как его видит человек: в <code>hsl()</code> два цвета с одинаковой светлотой выглядят разными по яркости. Современные функции устроены иначе.</p>
<table class="rubric">
  <caption>Функции, которые пригодятся при сборке палитры</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что делает</th></tr>
  </thead>
  <tbody>
    <tr><td><code>oklch(50% 0.24 265)</code></td><td>светлота, насыщенность и тон в перцептивной модели: равная светлота даёт равную видимую яркость</td></tr>
    <tr><td><code>color-mix(in oklab, #1A40E7 20%, white)</code></td><td>смешивает два цвета в заданной пропорции: из одного акцента получается ряд оттенков</td></tr>
  </tbody>
</table>
<p>Обе записи поддерживаются современными браузерами и особенно полезны вместе с пользовательскими свойствами: палитра описывается одним акцентным цветом, а остальные оттенки вычисляются из него. Этот приём разбирается в следующем шаге.</p>

<h3>Прозрачность элемента и прозрачность цвета</h3>
<table class="rubric">
  <caption>Альфа-канал и свойство opacity</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что становится прозрачным</th></tr>
  </thead>
  <tbody>
    <tr><td><code>background-color: rgb(20 22 30 / 50%)</code></td><td>только фон; текст и вложенные блоки остаются плотными</td></tr>
    <tr><td><code>opacity: 0.5</code></td><td>элемент целиком вместе с текстом, изображениями и потомками</td></tr>
  </tbody>
</table>
<p>Для выделения блока нужен альфа-канал, а не <code>opacity</code>: иначе вместе с фоном побледнеет текст и контраст упадёт. Свойство <code>opacity</code> уместно там, где элемент действительно должен исчезать целиком, например при переходах.</p>

<h3>Фон: не только цвет</h3>
<p>Фон элемента – это слой, у которого кроме цвета есть изображение и правила его размещения.</p>
<table class="rubric">
  <caption>Свойства группы background</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Назначение</th></tr>
  </thead>
  <tbody>
    <tr><td><code>background-color</code></td><td>цвет, который лежит под изображением</td></tr>
    <tr><td><code>background-image</code></td><td>изображение: файл в <code>url()</code> или градиент</td></tr>
    <tr><td><code>background-repeat</code></td><td>повторять изображение или нет: <code>repeat</code>, <code>no-repeat</code>, <code>repeat-x</code></td></tr>
    <tr><td><code>background-position</code></td><td>положение изображения: <code>center</code>, <code>top right</code>, значения в процентах</td></tr>
    <tr><td><code>background-size</code></td><td>размер: <code>cover</code> заполняет блок с обрезкой, <code>contain</code> вписывает изображение целиком</td></tr>
  </tbody>
</table>
<pre><code>header {
  background-image: linear-gradient(to bottom, #E7EAFD, #FBFBFD);
}

.cover {
  background-color: #14161E;
  background-image: url("assets/img/globe.svg");
  background-repeat: no-repeat;
  background-position: center;
  background-size: cover;
}</code></pre>
<p>Градиент – это изображение, которое браузер рисует сам, поэтому он задаётся свойством <code>background-image</code>, а не <code>background-color</code>. Функция <code>linear-gradient()</code> принимает направление (<code>to bottom</code>, <code>180deg</code>) и список цветов, а <code>radial-gradient()</code> строит градиент от центра. Цвет фона под изображением виден, пока изображение не загрузилось, и просвечивает в прозрачных местах рисунка.</p>

<div class="callout callout--code">
  <strong class="callout__title">Сокращённая запись</strong>
  <p>Строка <code>background: #FBFBFD;</code> задаёт не только цвет: она сбрасывает все свойства группы к начальным значениям. Правило <code>background-image</code>, написанное выше, после неё перестанет действовать. Пока группа свойств не выучена целиком, надёжнее писать полные имена: <code>background-color</code> и <code>background-image</code>.</p>
</div>

<h3>Контраст</h3>
<p>Пара «текст и фон» проверяется числом: отношением яркостей от 1:1, когда цвета совпадают, до 21:1, когда это чёрное на белом. Требования описаны в стандарте WCAG.</p>
<table class="rubric">
  <caption>Минимальный контраст текста и фона</caption>
  <thead>
    <tr><th scope="col">Что оценивается</th><th scope="col">Уровень AA</th><th scope="col">Уровень AAA</th></tr>
  </thead>
  <tbody>
    <tr><td>основной текст</td><td>4,5:1</td><td>7:1</td></tr>
    <tr><td>крупный текст: от 24 px или от 19 px полужирный</td><td>3:1</td><td>4,5:1</td></tr>
    <tr><td>границы полей, значки, элементы управления</td><td>3:1</td><td>3:1</td></tr>
  </tbody>
</table>
<p>Контраст считается по итоговым цветам, а не по написанным в правилах: если фон полупрозрачный, в расчёт идёт результат наложения. Проверить пару можно в инструментах разработчика: рядом с цветом текста браузер показывает контраст и отмечает, проходит ли он уровень AA.</p>
<p>Отдельного внимания требует блок с обратной схемой – светлый текст на тёмном фоне. Такому блоку цвет текста задают явно, и вместе с ним – цвет ссылок: ссылка берёт цвет из стилей браузера, а не из цвета текста вокруг, и на тёмном фоне синяя ссылка оказывается нечитаемой. Значение <code>currentColor</code> решает это одной строкой. Подвал страницы – не блок БЭМ, а область страницы, поэтому правило для него записывается от тега.</p>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>задан фон без цвета текста: на тёмном блоке остаётся тёмный текст, доставшийся по наследству;</li>
    <li>вместо альфа-канала использовано <code>opacity</code>, и вместе с фоном побледнел текст;</li>
    <li>градиент записан в <code>background-color</code>: правило не действует, потому что значение не является цветом;</li>
    <li>сокращённая запись <code>background</code> стоит после <code>background-image</code> и сбрасывает изображение;</li>
    <li>в блоке с обратной схемой не задан цвет ссылок;</li>
    <li>цвет остался в атрибуте <code>style</code>: правило из таблицы стилей его не перекроет.</li>
  </ul>
</div>
`,

  task: [
    'Соберите цветовую схему страницы: фон страницы, выделенная заметка, градиент в шапке и подвал в обратной схеме.',
    'Во вкладке `style.css` задайте в слое `base` фон страницы: у `body` рядом с цветом текста добавьте `background-color`, контраст между ними – не ниже 4,5:1. Дальше в слое `components`: абзацу с классом `note` задайте фон с альфа-каналом, чтобы сквозь заметку просвечивал фон страницы; шапке `header` задайте фон-градиент через `background-image`; подвалу `footer` задайте тёмный фон и светлый цвет текста, а ссылке в подвале – цвет, который на этом фоне читается. Во вкладке `index.html` уберите оставшиеся атрибуты `style` с цветом и фоном, перенеся оформление в правила таблицы стилей.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'pageColors',
      label: 'У `body` в слое `base` задан фон страницы, контраст с цветом текста не ниже 4,5:1',
      test: async c => {
        const ruled = c.css.rules.some(r => inLayer(r, 'base') &&
          r.selectors.some(s => /^(body|html|:root)$/i.test(s.trim())) &&
          r.decls.some(d => BG_PROP.test(d.prop.toLowerCase())));
        if (!ruled) return false;
        const m = await c.measure(1280);
        const body = m.q('body');
        if (!body) return false;
        const own = rgbOf(m.cs(body).backgroundColor);
        const root = rgbOf(m.cs(m.doc.documentElement).backgroundColor);
        const painted = (own && own.a > 0) || (root && root.a > 0);
        return painted && readable(m, body) >= AA;
      },
      where: c => cssLine(c, /background(-color)?\s*:/i) ?? cssLine(c, /@layer\s+base\s*\{/i) ?? lastLine(c),
      hints: [
        'Фон страницы задаётся свойством `background-color` у `body` – в том же правиле слоя `base`, где уже задан цвет текста.',
        'Начальное значение фона – `transparent`, поэтому без этого объявления страница остаётся белой, каким бы ни был цвет текста. Контраст считается между цветом текста и получившимся фоном: светлому фону нужен тёмный текст.',
        'Образец: `body { color: #14161E; background-color: #FBFBFD; }` внутри `@layer base { … }`.'
      ]
    },
    {
      id: 'noteTint',
      label: 'У заметки `.note` фон задан с альфа-каналом, и текст заметки читается на нём',
      test: async c => {
        const ruled = rulesFor(c, /\.note\b/).some(r => r.decls.some(d => BG_PROP.test(d.prop.toLowerCase())));
        if (!ruled) return false;
        const m = await c.measure(1280);
        const note = m.q('.note');
        if (!note) return false;
        const bg = rgbOf(m.cs(note).backgroundColor);
        if (!bg || !(bg.a > 0 && bg.a < 1)) return false;
        return readable(m, note) >= AA;
      },
      where: c => cssLine(c, /\.note\b/) ?? htmlLine(c, /class\s*=\s*["'][^"']*\bnote\b/i) ?? lastLine(c),
      hints: [
        'Класс `note` появился в шаге 3, и у него уже есть правило с цветом текста. Теперь к нему добавляется фон, записанный с альфа-каналом, чтобы сквозь заметку просвечивал фон страницы.',
        'Альфа-канал дописывается после косой черты: `rgb(26 64 231 / 10%)`. В шестнадцатеричной записи для него добавляются две последние цифры: `#1A40E71A`. Плотный цвет проверку не пройдёт, полностью прозрачный тоже. Если абзаца с классом `note` на странице нет, верните его.',
        'Образец: `.note { background-color: rgb(138 28 28 / 8%); }` в слое `components`.'
      ]
    },
    {
      id: 'headerGradient',
      label: 'У шапки страницы фон-градиент, заданный через `background-image`',
      test: async c => {
        const m = await c.measure(1280);
        const header = area(m, 'header');
        if (!header) return false;
        return /gradient\(/i.test(m.cs(header).backgroundImage || '');
      },
      where: c => cssLine(c, /background-image\s*:/i) ?? cssLine(c, /\bheader\b/i) ?? lastLine(c),
      hints: [
        'Градиент – это изображение, а не цвет, поэтому он задаётся свойством `background-image` у элемента `header`.',
        'Функция `linear-gradient()` принимает направление и список цветов: сначала `to bottom` или угол в градусах, затем цвета через запятую. Заголовок в шапке должен остаться читаемым, поэтому крайние цвета берут близкими по светлоте.',
        'Образец: `header { background-image: linear-gradient(to bottom, #E7EAFD, #FBFBFD); }`'
      ]
    },
    {
      id: 'footerInverted',
      label: 'Подвал собран в обратной схеме: тёмный фон и светлый текст, контраст не ниже 4,5:1',
      test: async c => {
        const m = await c.measure(1280);
        const footer = area(m, 'footer');
        const body = m.q('body');
        if (!footer || !body) return false;
        const fg = rgbOf(m.cs(footer).color);
        if (!fg) return false;
        const bg = backdrop(m, footer);
        return luminance(bg) < luminance(backdrop(m, body)) &&
          luminance(fg) > luminance(bg) && contrast(fg, bg) >= AA;
      },
      where: c => cssLine(c, /\bfooter\b/i) ?? lastLine(c),
      hints: [
        'Подвал – не блок БЭМ, а область страницы, поэтому правило записывается от тега `footer`. В нём нужны два объявления: тёмный фон и светлый цвет текста.',
        'Цвет текста от фона не зависит: если задать только фон, текст останется тёмным и сольётся с ним. Фон подвала должен быть темнее фона страницы, а контраст пары – не ниже 4,5:1.',
        'Образец: `footer { color: #F3F5FE; background-color: #14161E; }`'
      ]
    },
    {
      id: 'footerLink',
      label: 'Ссылка в подвале читается на его фоне',
      test: async c => {
        const m = await c.measure(1280);
        const footer = area(m, 'footer');
        if (!footer) return false;
        const links = [...footer.querySelectorAll('a')];
        if (!links.length) return false;
        return links.every(a => readable(m, a) >= AA);
      },
      where: c => cssLine(c, /footer\s+a\b/i) ?? cssLine(c, /\bfooter\b/i) ?? htmlLine(c, /<footer\b/i),
      hints: [
        'Ссылка берёт цвет из стилей браузера, а не из цвета текста вокруг: на тёмном фоне подвала он почти не виден. Ссылке нужно собственное правило с цветом.',
        'Чтобы цвет ссылки совпал с цветом текста подвала, значение записывается ключевым словом `currentColor`: оно подставляет вычисленное значение свойства `color` этого элемента. Можно задать и отдельный светлый цвет, если его контраст с фоном не ниже 4,5:1.',
        'Образец: `footer a { color: currentColor; }`'
      ]
    },
    {
      id: 'noInlineColor',
      label: 'В разметке нет атрибутов `style` с цветом и фоном – оформление перенесено в таблицу стилей',
      test: c => inlineColored(c).length === 0,
      where: c => htmlLine(c, /style\s*=\s*["'][^"']*(color|background)/i) ?? htmlLine(c, /<body\b/i),
      hints: [
        'В разметке остались атрибуты `style` с цветом или фоном. Такое объявление перекрывает правила таблицы стилей, и поменять цвет можно будет только в самой разметке.',
        'Каждое объявление из атрибута переносится в правило: если у элемента есть класс, правило пишется по классу, если нет – подходит селектор по тегу. Опустевший атрибут `style` удаляется целиком.',
        'Было: `<p class="lead" style="background-color: rgb(231 234 253);">`. Стало: `<p class="lead">` в разметке и `.lead { background-color: #E7EAFD; }` в таблице стилей.'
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
    html = stripColorStyles(html);

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    css = `${css.replace(/\s*$/, '')}\n\n${BASE_RULES}\n\n${COMPONENT_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Чем `background-color: rgb(20 22 30 / 50%)` отличается от `opacity: 0.5`?',
      options: [
        'Альфа-канал делает прозрачным только фон',
        'Альфа-канал делает прозрачным только текст',
        'Это две разные записи одного эффекта',
        'Свойство `opacity` действует лишь на фон'
      ],
      correct: 0,
      explain: 'Альфа-канал в значении цвета относится к самому фону, а `opacity` делает прозрачным элемент целиком: вместе с фоном бледнеет текст и всё вложенное содержимое.'
    },
    {
      q: 'Почему фон, заданный элементу, не достаётся его потомкам?',
      options: [
        'Свойство `background-color` не наследуется',
        'Потомки всегда перекрывают фон предка',
        'Фон задан раньше в порядке каскада',
        'У потомков есть собственный фон браузера'
      ],
      correct: 0,
      explain: 'Начальное значение фона – `transparent`: своего фона у потомка нет, сквозь него виден фон предка. Наследуется цвет текста, а не фон.'
    },
    {
      q: 'Почему градиент задают в `background-image`, а не в `background-color`?',
      options: [
        'Градиент – это изображение, а не цвет',
        'Цвет фона не принимает функции',
        'Иначе градиент не будет наследоваться',
        'Так значение записывается короче'
      ],
      correct: 0,
      explain: 'Функция `linear-gradient()` возвращает изображение, которое браузер рисует сам. Свойство `background-color` принимает только одно значение цвета.'
    },
    {
      q: 'Что подставляет ключевое слово `currentColor`?',
      options: [
        'Вычисленный цвет текста этого элемента',
        'Цвет фона ближайшего предка элемента',
        'Цвет ссылок из стилей браузера',
        'Последний цвет, заданный в таблице стилей'
      ],
      correct: 0,
      explain: 'Значение `currentColor` равно вычисленному значению свойства `color` элемента, поэтому фон, рамка или ссылка повторяют цвет текста и при его смене правятся сами.'
    },
    {
      q: 'Какой контраст основного текста и фона требует уровень AA?',
      options: [
        'Не ниже 4,5:1',
        'Не ниже 2:1',
        'Не ниже 10:1',
        'Не ниже 21:1'
      ],
      correct: 0,
      explain: 'Для основного текста уровень AA требует 4,5:1, для крупного достаточно 3:1. Контраст 21:1 – предельный случай, чёрное на белом.'
    }
  ],

  passScore: 0.8
};
