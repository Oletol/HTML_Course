/* ==================================================================
   Шаг css-05 · Сброс стилей и методология БЭМ
   Модуль «CSS: оформление». Продолжает оба файла шага css-04
   (starter: previous для HTML и CSS).

   Что делает студент:
   – объявляет слой reset первым: @layer reset, base, components;
   – пишет короткий сброс: box-sizing, внешние отступы, изображения;
   – размечает навигацию по БЭМ: блок, элементы, модификатор;
   – оформляет блок селекторами по классам в слое components
     и убирает правило nav a с комбинатором по тегам.

   Проверки по результату смотрят вычисленные браузером значения
   (box-sizing, внешние отступы, display), разбор БЭМ-классов идёт
   по разметке навигации, а соответствие классов и селекторов –
   по тому, какие элементы выбирают правила на отрисованной странице.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import {
  linked, syntax, cssLine, htmlLine, addToHead, STYLE_LINK,
  pick, inLayer, selectorSkeleton, hasCombinator
} from './shared.js';

const lastLine = c => ({ file: 'css', line: Math.max(1, c.css.text.split('\n').length) });

/* ---------- Разбор БЭМ-классов ---------- */

const BLOCK = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const ELEM = /^([a-z][a-z0-9]*(?:-[a-z0-9]+)*)__([a-z0-9]+(?:-[a-z0-9]+)*)$/;
const MOD = /^([a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?)--([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/* Блок, элементы и модификатор навигации; null – разметка не по БЭМ */
function bemNav(html) {
  const nav = html.q('nav');
  if (!nav) return null;
  const list = nav.querySelector('ul, ol');
  const items = list ? [...list.children].filter(el => el.tagName === 'LI') : [];
  const links = [...nav.querySelectorAll('a')];
  const hosts = [nav, list].filter(Boolean);
  const blocks = [...new Set(hosts.flatMap(el => [...el.classList]))].filter(c => BLOCK.test(c));
  for (const block of blocks) {
    const elemOf = el => [...el.classList].find(c => { const m = c.match(ELEM); return m && m[1] === block; });
    if (!list || !elemOf(list)) continue;
    if (!items.length || !items.every(elemOf)) continue;
    if (!links.length || !links.every(elemOf)) continue;
    const mod = [...nav.querySelectorAll('*')].flatMap(el => [...el.classList])
      .find(c => { const m = c.match(MOD); return m && (m[1] === block || m[1].startsWith(`${block}__`)); });
    return { block, mod: mod || null, links };
  }
  return null;
}

/* Селектор ссылок навигации, составленный из тегов с комбинатором */
const navTagSelector = s => {
  const sk = selectorSkeleton(s);
  return !sk.includes('.') && hasCombinator(sk) &&
    /(^|[\s>+~])nav([\s>+~]|$)/i.test(sk) && /(^|[\s>+~])a([\s>+~:[]|$)/i.test(sk);
};

const navTagRule = c => c.css.rules.find(r => r.decls.length > 0 && r.selectors.some(navTagSelector));

/* ---------- Правильный вариант ---------- */

/* Добавить класс открывающему тегу: всем вхождениям или только первому */
function addClass(html, tag, cls, which = 'all') {
  const re = new RegExp(`<${tag}\\b([^>]*)>`, 'gi');
  let n = -1;
  return html.replace(re, (whole, attrs) => {
    n++;
    if (which === 'first' && n !== 0) return whole;
    const has = attrs.match(/\sclass\s*=\s*(["'])(.*?)\1/i);
    if (has) {
      if (new RegExp(`(^|\\s)${cls}(\\s|$)`).test(has[2])) return whole;
      return `<${tag}${attrs.replace(has[0], ` class="${`${has[2].trim()} ${cls}`.trim()}"`)}>`;
    }
    return `<${tag} class="${cls}"${attrs}>`;
  });
}

/* Разметить навигацию по БЭМ, не затрагивая остальную страницу */
function bemMarkup(html) {
  const m = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav\s*>/i);
  if (!m) return html;
  let seg = m[0];
  seg = addClass(seg, 'nav', 'menu', 'first');
  seg = addClass(seg, 'ul', 'menu__list', 'first');
  seg = addClass(seg, 'li', 'menu__item');
  seg = addClass(seg, 'a', 'menu__link');
  seg = seg.replace(/<a\b([^>]*?)class\s*=\s*(["'])([^"']*)\2/i,
    (whole, pre, q, value) => /menu__link--/.test(value) ? whole : `<a${pre}class=${q}${value} menu__link--current${q}`);
  return html.slice(0, m.index) + seg + html.slice(m.index + m[0].length);
}

/* Объявить порядок слоёв со слоем reset в начале */
function layerOrderLine(css) {
  if (/@layer\s+[^;{]*;/i.test(css)) return css.replace(/@layer\s+[^;{]*;/i, '@layer reset, base, components;');
  const lead = css.match(/^\s*\/\*[\s\S]*?\*\/[ \t]*\n?/);
  const at = lead ? lead[0].length : 0;
  return `${css.slice(0, at).replace(/\s*$/, '')}\n\n@layer reset, base, components;\n${css.slice(at)}`;
}

/* Убрать правила, которые выбирают ссылки навигации по тегам:
   из группы – только такой селектор, правило целиком – если других нет */
function dropNavTagRules(css, rules) {
  let out = css;
  for (const r of rules) {
    if (!r.selectors.some(navTagSelector)) continue;
    const at = out.indexOf(r.prelude);
    if (at < 0) continue;
    const keep = r.selectors.filter(s => !navTagSelector(s));
    if (keep.length) {
      out = out.slice(0, at) + keep.join(',\n') + out.slice(at + r.prelude.length);
      continue;
    }
    const open = out.indexOf('{', at);
    let depth = 0, end = open;
    for (; end < out.length; end++) {
      if (out[end] === '{') depth++;
      if (out[end] === '}' && --depth === 0) break;
    }
    /* вместе с правилом убирается комментарий, который стоял перед ним */
    let from = at;
    const head = out.slice(0, at).replace(/\s*$/, '');
    if (head.endsWith('*/')) {
      const start = head.lastIndexOf('/*');
      if (start >= 0) from = start;
    }
    const lineStart = out.lastIndexOf('\n', from - 1) + 1;
    if (!out.slice(lineStart, from).trim()) from = lineStart;
    out = out.slice(0, from) + out.slice(end + 1).replace(/^[ \t]*\n/, '');
  }
  return out.replace(/\n{3,}/g, '\n\n');
}

const RESET_RULES = [
  '@layer reset {',
  '  /* Размеры блока считаются по его внешней границе */',
  '  *,',
  '  *::before,',
  '  *::after {',
  '    box-sizing: border-box;',
  '  }',
  '',
  '  /* Внешние отступы задаёт таблица стилей, а не браузер */',
  '  body {',
  '    margin: 0;',
  '  }',
  '',
  '  :where(h1, h2, h3, h4, p, ul, ol, figure, blockquote) {',
  '    margin-block: 0;',
  '  }',
  '',
  '  /* Медиа не выходит за ширину родителя */',
  '  :where(img, video, iframe) {',
  '    display: block;',
  '    max-width: 100%;',
  '  }',
  '',
  '  /* Поля формы наследуют шрифт страницы */',
  '  :where(input, button, textarea, select) {',
  '    font: inherit;',
  '  }',
  '}'
].join('\n');

const COMPONENT_RULES = [
  '@layer components {',
  '  /* Блок «меню»: оформление не зависит от того, где блок стоит */',
  '  .menu__list {',
  '    list-style: none;',
  '    padding-inline-start: 0;',
  '  }',
  '',
  '  .menu__link {',
  '    color: #1A40E7;',
  '    font-weight: 700;',
  '    text-decoration: none;',
  '  }',
  '',
  '  /* Модификатор: ссылка на текущий раздел */',
  '  .menu__link--current {',
  '    color: #14161E;',
  '    text-decoration: underline;',
  '  }',
  '}'
].join('\n');

/* Если таблица стилей пустая или с ошибками – начать с правил прошлых шагов */
function baseCss(title) {
  return [
    `/* ${title} – основная таблица стилей */`,
    '',
    '@layer base, components;',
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
    '}',
    ''
  ].join('\n');
}

export default {
  title: 'Сброс стилей и методология БЭМ',
  files: ['html', 'css'],

  theory: `
<h2>Сброс стилей и методология БЭМ</h2>
<p class="lead">Страница без таблицы стилей выглядит не никак, а так, как её оформил браузер. Сброс стилей снимает это оформление и делает исходное состояние предсказуемым. БЭМ отвечает на другой вопрос: как назвать классы, чтобы таблица стилей не превращалась в набор селекторов, привязанных к структуре разметки.</p>

<h3>Таблица стилей браузера</h3>
<p>У каждого браузера есть собственная таблица стилей (user-agent stylesheet). Именно она делает заголовок крупным и полужирным, добавляет отступы абзацам и маркеры спискам. Её правила стоят в самом низу каскада, поэтому любое авторское правило их перекрывает, но пока такого правила нет, действуют они.</p>
<table class="rubric">
  <caption>Оформление, которое добавляет браузер</caption>
  <thead>
    <tr><th scope="col">Элемент</th><th scope="col">Что задано по умолчанию</th></tr>
  </thead>
  <tbody>
    <tr><td><code>body</code></td><td>внешний отступ около 8 px со всех сторон</td></tr>
    <tr><td><code>h1</code>–<code>h6</code>, <code>p</code></td><td>внешние отступы сверху и снизу, свой размер шрифта</td></tr>
    <tr><td><code>ul</code>, <code>ol</code></td><td>внутренний отступ слева и маркеры пунктов</td></tr>
    <tr><td><code>img</code></td><td>строчное отображение: под картинкой остаётся щель</td></tr>
    <tr><td><code>input</code>, <code>button</code></td><td>системный шрифт, не наследуется от страницы</td></tr>
  </tbody>
</table>
<p>Различия между браузерами сегодня невелики, но умолчания мешают считать размеры: пока не известно, какой отступ пришёл от браузера, а какой задан автором, предсказать раскладку нельзя.</p>

<h3>Сброс и нормализация</h3>
<ul class="parts">
  <li><code class="parts__tag">reset</code>Полный сброс. Обнуляет оформление у всех элементов: заголовок перестаёт отличаться от абзаца, список теряет маркеры. Всё оформление пишется заново.</li>
  <li><code class="parts__tag">normalize</code>Нормализация. Сохраняет разумные умолчания и выравнивает только расхождения между браузерами. Так устроена библиотека Normalize.css.</li>
  <li><code class="parts__tag">свой сброс</code>Современная практика. Несколько правил, которые решают известные проблемы: модель размеров, внешние отступы, медиа, шрифт полей формы. Пишется один раз и переносится из проекта в проект.</li>
</ul>

<h3>Слой reset</h3>
<p>Сброс помещается в отдельный каскадный слой, и этот слой объявляется первым. Тогда любое правило из <code>base</code> и <code>components</code> перекрывает сброс независимо от веса селекторов.</p>
<pre><code>@layer reset, base, components;</code></pre>
<p>Внутри сброса селекторы пишутся через <code>:where()</code>: его вес всегда нулевой, поэтому правило со сбросом не придётся перебивать более тяжёлым селектором даже внутри одного слоя.</p>
<pre><code>@layer reset {
  /* Размеры блока считаются по его внешней границе */
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  /* Внешние отступы задаёт таблица стилей, а не браузер */
  body {
    margin: 0;
  }

  :where(h1, h2, h3, h4, p, ul, ol, figure, blockquote) {
    margin-block: 0;
  }

  /* Медиа не выходит за ширину родителя */
  :where(img, video, iframe) {
    display: block;
    max-width: 100%;
  }

  /* Поля формы наследуют шрифт страницы */
  :where(input, button, textarea, select) {
    font: inherit;
  }
}</code></pre>
<p>Объявление <code>box-sizing: border-box</code> включает рамку и внутренние отступы в заданную ширину, и блок шириной 300 px остаётся шириной 300 px. Подробно модель размеров рассматривается в шаге «Блочная модель и логические свойства», там же – логические свойства <code>margin-block</code> и <code>padding-inline</code>. После сброса страница становится плотной: отступы между частями задаются осознанно, а не достаются от браузера.</p>

<h3>БЭМ: блок, элемент, модификатор</h3>
<p>БЭМ – методология именования классов, предложенная в Яндексе. Страница рассматривается как набор независимых блоков, у каждого блока – свои части и свои варианты оформления.</p>
<ul class="parts">
  <li><code class="parts__tag">block</code>Блок. Самостоятельная часть интерфейса: меню, карточка, форма записи. Блок можно перенести в другое место страницы, и он не изменится.</li>
  <li><code class="parts__tag">block__element</code>Элемент. Часть блока, которая вне него не существует: пункт меню, заголовок карточки. Отделяется двумя подчёркиваниями.</li>
  <li><code class="parts__tag">block--modifier</code>Модификатор. Вариант блока или элемента: текущий пункт, компактная карточка. Отделяется двумя дефисами и ставится рядом с базовым классом, а не вместо него.</li>
</ul>
<pre><code>&lt;nav class="menu"&gt;
  &lt;ul class="menu__list"&gt;
    &lt;li class="menu__item"&gt;
      &lt;a class="menu__link menu__link--current" href="#about"&gt;О проекте&lt;/a&gt;
    &lt;/li&gt;
    &lt;li class="menu__item"&gt;
      &lt;a class="menu__link" href="#join"&gt;Как принять участие&lt;/a&gt;
    &lt;/li&gt;
  &lt;/ul&gt;
&lt;/nav&gt;</code></pre>
<pre><code>@layer components {
  .menu__list {
    list-style: none;
    padding-inline-start: 0;
  }

  .menu__link {
    color: #1A40E7;
    text-decoration: none;
  }

  .menu__link--current {
    text-decoration: underline;
  }
}</code></pre>

<h3>Что это даёт</h3>
<table class="rubric">
  <caption>Селектор по структуре и селектор по классу БЭМ</caption>
  <thead>
    <tr><th scope="col">Было</th><th scope="col">Стало</th><th scope="col">Что изменилось</th></tr>
  </thead>
  <tbody>
    <tr><td><code>nav ul li a</code></td><td><code>.menu__link</code></td><td>вес 0, 1, 0 вместо 0, 0, 4: правило легко перекрыть модификатором</td></tr>
    <tr><td><code>header nav a</code></td><td><code>.menu__link</code></td><td>блок можно перенести в подвал, оформление сохранится</td></tr>
    <tr><td><code>.menu a.active</code></td><td><code>.menu__link--current</code></td><td>по имени класса видно, частью какого блока он является</td></tr>
  </tbody>
</table>
<p>Плоские селекторы из одного класса дают почти одинаковый вес у всех правил, и каскад перестаёт быть источником неожиданностей: порядок правил и слои решают всё. Цена – длинные имена классов в разметке.</p>

<h3>Правила записи</h3>
<ul>
  <li>в селекторах блока нет тегов и вложенности: <code>.menu__link</code>, а не <code>.menu li a</code>;</li>
  <li>уровень элемента один: <code>.menu__link</code>, а не <code>.menu__item__link</code>, даже если ссылка лежит внутри пункта;</li>
  <li>модификатор не используется в одиночку: в разметке стоят оба класса, <code>menu__link</code> и <code>menu__link--current</code>;</li>
  <li>имена отражают назначение, а не вид: <code>--current</code>, а не <code>--blue</code>;</li>
  <li>блок не задаёт себе внешние отступы: расстояние до соседей – забота того, кто блок разместил.</li>
</ul>

<div class="callout callout--code">
  <strong class="callout__title">Класс и состояние</strong>
  <p>Модификатор описывает оформление, а не смысл. Текущий пункт меню нужно отметить и для программ чтения с экрана: <code>&lt;a class="menu__link menu__link--current" href="#about" aria-current="page"&gt;</code>. Атрибут <code>aria-current</code> сообщает, что это ссылка на текущий раздел; класс об этом не говорит ничего.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>слой <code>reset</code> объявлен после <code>base</code>: сброс перекрывает собственные правила страницы;</li>
    <li>в разметке стоит только модификатор, без базового класса: <code>class="menu__link--current"</code>;</li>
    <li>два подчёркивания использованы как разделитель слов: <code>menu__link__big</code>;</li>
    <li>после сброса отступы не восстановлены, и текст слипается;</li>
    <li>классы БЭМ добавлены, а старые селекторы с комбинатором по тегам остались в файле.</li>
  </ul>
</div>
`,

  task: [
    'Уберите оформление браузера и перепишите навигацию по методологии БЭМ.',
    'Во вкладке `style.css` объявите порядок слоёв `@layer reset, base, components;`: слой сброса идёт первым. В слое `reset` задайте всем элементам и псевдоэлементам `box-sizing: border-box`, уберите внешний отступ у `body`, обнулите внешние отступы заголовков и абзацев, а изображения сделайте блочными и ограничьте их ширину. Во вкладке `index.html` разметьте навигацию по БЭМ: класс блока у `nav`, классы вида `блок__элемент` у списка, пунктов и ссылок, а у одной ссылки – модификатор `блок__элемент--модификатор` рядом с базовым классом. В слое `components` оформите список и ссылки селекторами по этим классам, а правило `nav a` из прошлого шага удалите.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'layerOrder',
      label: 'Порядок слоёв объявлен со сбросом в начале: `@layer reset, base, components;`',
      test: c => {
        const kids = c.css.tree.children;
        const i = kids.findIndex(k => k.type === 'at-statement' && /^@layer\b/i.test(k.prelude));
        if (i < 0) return false;
        const before = kids.slice(0, i).every(k => k.type === 'at-statement' && /^@(import|charset)\b/i.test(k.prelude));
        const names = kids[i].prelude.replace(/^@layer/i, '').split(',').map(s => s.trim().toLowerCase());
        const r = names.indexOf('reset'), b = names.indexOf('base'), co = names.indexOf('components');
        return before && r === 0 && b > r && co > b;
      },
      where: c => cssLine(c, /@layer\s+[^;{]*;/i) ?? { file: 'css', line: 1 },
      hints: [
        'Порядок слоёв объявляется одной строкой до всех правил. Слой сброса в этом списке стоит первым: тогда правила `base` и `components` его перекрывают.',
        'Имена перечисляются через запятую от раннего к позднему, строка заканчивается точкой с запятой. Строка из шага 3 дополняется, а не дублируется.',
        'Было: `@layer base, components;`. Стало: `@layer reset, base, components;`'
      ]
    },
    {
      id: 'resetBox',
      label: 'В слое `reset` задано `box-sizing: border-box` для всех элементов и псевдоэлементов',
      test: async c => {
        const ruled = c.css.rules.some(r => inLayer(r, 'reset') &&
          r.selectors.some(s => /\*/.test(s)) &&
          r.decls.some(d => d.prop.toLowerCase() === 'box-sizing' && /border-box/i.test(d.value)));
        if (!ruled) return false;
        const m = await c.measure(1280);
        const els = [m.q('body'), m.q('main'), m.q('main p'), m.q('main img')].filter(Boolean);
        return els.length >= 3 && els.every(el => m.cs(el).boxSizing === 'border-box');
      },
      where: c => cssLine(c, /box-sizing/i) ?? cssLine(c, /@layer\s+reset\s*\{/i) ?? lastLine(c),
      hints: [
        'Нужно правило внутри блока `@layer reset { … }` со свойством `box-sizing` и значением `border-box`, селектор которого выбирает все элементы.',
        'Универсальный селектор записывается звёздочкой. Псевдоэлементы перечисляются отдельно через запятую: `*::before` и `*::after`.',
        'Образец: `*,` `*::before,` `*::after {` на отдельных строках, затем `box-sizing: border-box;` и `}`.'
      ]
    },
    {
      id: 'resetMargins',
      label: 'В слое `reset` обнулены внешние отступы: у `body` со всех сторон, у заголовков и абзацев сверху и снизу',
      test: async c => {
        const ruled = c.css.rules.some(r => inLayer(r, 'reset') &&
          r.decls.some(d => /^margin(-block(-start|-end)?|-top|-bottom)?$/.test(d.prop.toLowerCase())));
        if (!ruled) return false;
        const m = await c.measure(1280);
        const body = m.cs('body');
        if (!body) return false;
        const zeroAll = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'].every(p => parseFloat(body[p]) === 0);
        const block = el => { const cs = el && m.cs(el); return Boolean(cs) && parseFloat(cs.marginTop) === 0 && parseFloat(cs.marginBottom) === 0; };
        const heading = m.q('main h2') || m.q('h1');
        return zeroAll && block(m.q('main p')) && block(heading);
      },
      where: c => cssLine(c, /margin/i) ?? cssLine(c, /@layer\s+reset\s*\{/i) ?? lastLine(c),
      hints: [
        'Нужны правила в слое `reset`: у `body` внешний отступ убирается целиком, у заголовков и абзацев – сверху и снизу.',
        'Свойство `margin: 0` обнуляет все четыре стороны, `margin-block: 0` – только верхнюю и нижнюю. Группу элементов удобно перечислить внутри `:where()`: такое правило перекроет любой класс.',
        'Образец: `body { margin: 0; }` и `:where(h1, h2, h3, p, ul, ol) { margin-block: 0; }` внутри `@layer reset { … }`.'
      ]
    },
    {
      id: 'resetMedia',
      label: 'Изображения в слое `reset` стали блочными и не выходят за ширину родителя',
      test: async c => {
        const ruled = c.css.rules.some(r => inLayer(r, 'reset') &&
          r.decls.some(d => d.prop.toLowerCase() === 'max-width'));
        if (!ruled) return false;
        const m = await c.measure(1280);
        /* Иллюстрация основной части, а если её там нет – любая на странице:
           страницы приходят из модуля HTML, где img размечали до появления main */
        const img = m.q('main img') || m.q('img');
        if (!img) return false;
        const cs = m.cs(img);
        return cs.display === 'block' && cs.maxWidth !== 'none';
      },
      where: c => cssLine(c, /max-width/i) ?? cssLine(c, /@layer\s+reset\s*\{/i) ?? lastLine(c),
      hints: [
        'Нужно правило в слое `reset` для изображений с двумя объявлениями: блочное отображение и ограничение ширины.',
        'Изображение по умолчанию строчное, из-за этого под ним остаётся щель. Ограничение `max-width: 100%` не даёт картинке выйти за ширину родителя, даже если у неё большой атрибут `width`.',
        'Образец: `:where(img, video, iframe) { display: block; max-width: 100%; }`'
      ]
    },
    {
      id: 'bemMarkup',
      label: 'Навигация размечена по БЭМ: класс блока у `nav`, классы `блок__элемент` у списка, пунктов и ссылок',
      test: c => Boolean(bemNav(c.html)),
      where: c => htmlLine(c, /<nav\b/i) ?? htmlLine(c, /<header\b/i),
      hints: [
        'У `nav` нужен класс блока без подчёркиваний, например `menu`, а у списка, каждого пункта и каждой ссылки – классы с именем этого блока и двумя подчёркиваниями.',
        'Имя элемента строится от имени блока, а не от вложенности: ссылка внутри пункта – это `menu__link`, а не `menu__item__link`. Если на странице нет `nav`, верните навигацию из модуля HTML.',
        'Образец: `<nav class="menu">`, внутри `<ul class="menu__list">`, затем `<li class="menu__item">` и `<a class="menu__link" href="#about">`.'
      ]
    },
    {
      id: 'bemModifier',
      label: 'У одной ссылки есть модификатор рядом с базовым классом, и для него написано правило',
      test: c => {
        const b = bemNav(c.html);
        if (!b || !b.mod) return false;
        const holder = c.html.q(`.${b.mod}`);
        const base = b.mod.split('--')[0];
        if (!holder || !holder.classList.contains(base)) return false;
        return c.css.rules.some(r => r.decls.length > 0 && inLayer(r, 'components') &&
          r.selectors.some(s => s.includes(`.${b.mod}`)));
      },
      where: c => htmlLine(c, /class\s*=\s*["'][^"']*--/i) ?? htmlLine(c, /<nav\b/i),
      hints: [
        'Модификатор – это второй класс у того же элемента: базовый класс остаётся, рядом добавляется имя с двумя дефисами. Для этого класса нужно правило в слое `components`.',
        'Модификатор в одиночку оформления не получит: правило для базового класса к нему уже не применится. Имя отражает назначение, а не цвет.',
        'Образец: `<a class="menu__link menu__link--current" href="#about">` в разметке и `.menu__link--current { text-decoration: underline; }` в слое `components`.'
      ]
    },
    {
      id: 'bemStyles',
      label: 'Блок оформлен селекторами по классам в слое `components`, правило для ссылок навигации по тегам убрано',
      test: async c => {
        const b = bemNav(c.html);
        if (!b) return false;
        const m = await c.measure(1280);
        const own = new RegExp(`\\.${b.block}(__|\\b)`);
        const rules = c.css.rules.filter(r => r.decls.length > 0 && inLayer(r, 'components') &&
          r.selectors.some(s => own.test(s) && !hasCombinator(s)));
        if (rules.length < 2) return false;
        const hits = rules.some(r => r.selectors.some(s => pick(m, s).some(el => el.closest('nav'))));
        return hits && !navTagRule(c);
      },
      where: c => {
        const r = navTagRule(c);
        return r ? { file: 'css', line: r.line } : cssLine(c, /@layer\s+components\s*\{/i) ?? lastLine(c);
      },
      hints: [
        'Нужны хотя бы два правила в слое `components`, селекторы которых состоят из одного класса блока, и эти правила должны выбирать элементы навигации на странице.',
        'Старое правило с комбинатором по тегам, например `nav a`, нужно удалить: его объявления переносятся в правило `.блок__элемент`. Проверьте, что классы в разметке и в селекторах написаны одинаково.',
        'Было: `nav a { text-decoration: none; }`. Стало: `.menu__link { color: #1A40E7; font-weight: 700; text-decoration: none; }` внутри `@layer components { … }`.'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    if (!bemNav(c.html)) html = bemMarkup(html);

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = baseCss(title);
    else css = dropNavTagRules(css, c.css.rules);

    css = layerOrderLine(css);
    css = css.replace(/@layer\s+reset,\s*base,\s*components;[ \t]*\n?/i, m => `${m.replace(/\s*$/, '')}\n\n${RESET_RULES}\n`);
    css = `${css.replace(/\s*$/, '')}\n\n${COMPONENT_RULES}\n`;
    return { html, css };
  },

  quiz: [
    {
      q: 'Почему слой `reset` объявляется первым в списке слоёв?',
      options: [
        'Правила других слоёв его перекрывают',
        'Браузер читает файл сверху вниз',
        'Иначе сброс не действует на теги',
        'В поздних слоях нельзя писать теги'
      ],
      correct: 0,
      explain: 'Порядок слоёв важнее веса селекторов: правило из позднего слоя побеждает правило из раннего. Сброс в первом слое перекрывается любым авторским правилом.'
    },
    {
      q: 'Что означает класс `card__title--small`?',
      options: [
        'Модификатор элемента title блока card',
        'Элемент small внутри элемента title',
        'Блок card, вложенный в блок title',
        'Три класса, записанные одной строкой'
      ],
      correct: 0,
      explain: 'Двойное подчёркивание отделяет элемент от блока, двойной дефис – модификатор от того, что он изменяет. Здесь изменяется элемент title блока card.'
    },
    {
      q: 'Зачем селекторы сброса записывают через `:where()`?',
      options: [
        'Его правила перекрывает любой класс',
        'Он выбирает больше элементов, чем `:is()`',
        'Без него не действуют псевдоэлементы',
        'Он отменяет правила браузера целиком'
      ],
      correct: 0,
      explain: 'Вес `:where()` всегда нулевой, поэтому правило сброса не придётся перебивать более тяжёлым селектором даже внутри одного слоя.'
    },
    {
      q: 'Какое правило БЭМ нарушает селектор `.menu li a`?',
      options: [
        'Селектор блока не опирается на теги',
        'Модификатор используется без блока',
        'Имя элемента пишется без подчёркиваний',
        'Блок не может содержать другие блоки'
      ],
      correct: 0,
      explain: 'Оформление элемента задаётся одним классом: `.menu__link`. Селектор с тегами и вложенностью связывает стили со структурой разметки, и блок перестаёт быть переносимым.'
    },
    {
      q: 'Что делает объявление `box-sizing: border-box`?',
      options: [
        'Включает рамку и отступы в ширину блока',
        'Убирает внешние отступы у всех элементов',
        'Добавляет рамку каждому элементу страницы',
        'Запрещает блокам выходить за родителя'
      ],
      correct: 0,
      explain: 'С этим значением заданная ширина считается по внешней границе блока: рамка и внутренние отступы входят в неё, и блок шириной 300 px остаётся шириной 300 px.'
    }
  ],

  passScore: 0.8
};
