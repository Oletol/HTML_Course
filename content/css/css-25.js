/* ==================================================================
   Шаг css-25 · Состояния интерактивных элементов
   Модуль «CSS: раскладка и интерфейс», первый шаг блока
   «Состояния и движение». Продолжает оба файла шага css-24
   (starter: previous для HTML и CSS).

   Что делает студент:
   – помечает ссылку на текущий раздел атрибутом aria-current
     и добавляет в форму недоступное действие с атрибутом
     aria-disabled;
   – задаёт обычное состояние строки меню, от которого
     считаются остальные;
   – описывает наведение внутри условия (hover: hover), чтобы
     подсветка не залипала после касания;
   – задаёт одно кольцо фокуса на всё интерактивное
     по :focus-visible и подсветку строки формы по :focus-within;
   – описывает нажатие :active, посещённую ссылку :visited
     в пределах разрешённых свойств и цель перехода :target;
   – оформляет недоступное действие и снимает у него отклик
     на наведение.

   Проверки измеряют отрисованную страницу при 1280 пикселях
   там, где состояние видно без действий посетителя: текущий
   пункт меню и недоступная кнопка. Остальные состояния на
   странице не воспроизвести, и для них читается таблица
   стилей: где лежит правило наведения, какие свойства
   допущены в :visited, одно ли правило держит кольцо фокуса.

   Разметка приходит из шага css-24: строка меню с классами
   по БЭМ, форма со строкой согласия и переключателем,
   раздел вопросов с details, ссылка «Наверх».
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, htmlLine, lastLine, addToHead, STYLE_LINK } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';
import { flexRules } from './css-14.js';
import { wrapRules } from './css-15.js';
import { gridRules, faqSel } from './css-16.js';
import { areaRules, wideSel } from './css-17.js';
import { positionRules } from './css-18.js';
import { mediaRules } from './css-19.js';
import { containerRules, formSel } from './css-20.js';
import { fluidRules } from './css-21.js';
import { imageRules } from './css-22.js';
import { fieldRules } from './css-23.js';
import { controlRules } from './css-24.js';

/* ---------- Элементы отрисованной страницы ---------- */

const num = (cs, prop) => parseFloat(cs?.[prop]) || 0;

const formIn = m => m.q('#signup form') || m.q('main form') || m.q('form');

const inForm = (m, sel) => {
  const f = formIn(m);
  if (!f) return [];
  try { return [...f.querySelectorAll(sel)]; } catch { return []; }
};

/* Ссылки строки меню: по классу БЭМ, запасной вариант – по месту */
const menuLinks = m => {
  const list = m.qa('.menu__link');
  return list.length ? list : m.qa('header nav a');
};

/* ---------- Чтение таблицы стилей ---------- */

const declMap = r => Object.fromEntries(r.decls.map(d => [d.prop.toLowerCase(), d.value.trim()]));

const zeroed = v => /^(none|hidden|0|0px|0rem|0em)$/i.test(String(v ?? '').trim());

/* Кольцо фокуса задано и не отменено */
function ringOn(d) {
  if ('outline' in d) return !zeroed(d.outline) && !/\b(none|hidden)\b/i.test(d.outline);
  return ['outline-style', 'outline-width', 'outline-color'].some(p => p in d && !zeroed(d[p]));
}

/* Селектор без состояний и псевдоэлементов – чтобы сверить его
   с элементом отрисованной страницы: состояние на ней не
   воспроизвести, а принадлежность элемента – проверить можно */
const STATE_PSEUDO = /:(hover|active|focus-visible|focus-within|focus|visited|link|any-link|target|disabled|enabled|checked|indeterminate|user-invalid|invalid|read-only)\b/gi;

const bare = sel => String(sel)
  .replace(/::[a-z-]+(\([^)]*\))?/gi, '')
  .replace(STATE_PSEUDO, '')
  .trim() || '*';

const matchesAny = (list, sel) => {
  const b = bare(sel);
  return list.some(el => { try { return el.matches(b); } catch { return false; } });
};

/* Правило лежит внутри медиазапроса с условием «есть указатель» */
const inHoverMedia = rule => (rule.context || [])
  .some(p => /@media[^{]*\bhover\s*:\s*hover/i.test(p));

/* Свойства, которые браузер допускает в :visited: только краска */
const PAINT_ONLY = /^(color|background-color|border-color|border-(block|inline)-(start|end)-color|border-(top|right|bottom|left)-color|border-(block|inline)-color|outline-color|column-rule-color|text-decoration-color|text-emphasis-color|caret-color)$/i;

/* ---------- Разметка: состояния, которые приходят из HTML ---------- */

/* Ссылка на текущий раздел: состояние попадает в дерево
   доступности атрибутом aria-current, класс об этом молчит */
function addCurrent(html) {
  if (/\baria-current\s*=/i.test(html)) return html;
  const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav\s*>/i);
  if (!nav) return html;
  const seg = nav[0].replace(/<a\b([^>]*)>/i, (whole, attrs) => `<a${attrs} aria-current="page">`);
  return html.slice(0, nav.index) + seg + html.slice(nav.index + nav[0].length);
}

/* Недоступное действие: кнопка очистки формы, пока очищать
   нечего. Атрибут aria-disabled сообщает о состоянии и
   оставляет кнопку в обходе с клавиатуры; само действие
   в готовой форме блокирует сценарий. */
const RESET_ROW = pad => [
  `${pad}<p>`,
  `${pad}  <button type="reset" aria-disabled="true">Очистить форму</button>`,
  `${pad}</p>`
].join('\n');

function addUnavailable(html) {
  if (/\baria-disabled\s*=/i.test(html)) return html;
  const m = /([ \t]*)<button\b[^>]*type\s*=\s*["']submit["'][^>]*>[\s\S]*?<\/button\s*>/i.exec(html) ||
    /([ \t]*)<button\b[^>]*>[\s\S]*?<\/button\s*>/i.exec(html);
  if (!m) return html;
  const pad = m[1] || '          ';
  const at = m.index + m[0].length;
  return `${html.slice(0, at)}\n${RESET_ROW(pad)}${html.slice(at)}`;
}

/* ---------- Правильный вариант ---------- */

function stateRules(sels, form) {
  const link = sels.linkSel;
  return [
    '@layer base {',
    '  :root {',
    '    /* Цвета состояний выведены из основного цвета, а не',
    '       заданы отдельными значениями: меняется акцент –',
    '       меняются вместе с ним наведение и нажатие */',
    '    --accent-hover: color-mix(in oklab, var(--color-accent) 82%, var(--color-text));',
    '    --accent-active: color-mix(in oklab, var(--color-accent) 64%, var(--color-text));',
    '    --state-surface: color-mix(in oklab, var(--color-accent) 12%, transparent);',
    '    --state-off: color-mix(in oklab, var(--color-text) 45%, transparent);',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Обычное состояние – тоже состояние: от него считаются',
    '     остальные. В строке меню подчёркивание снято: роль',
    '     указателя на ссылку здесь выполняет место в навигации. */',
    `  ${link} {`,
    '    color: var(--color-accent);',
    '    text-decoration: none;',
    '  }',
    '',
    '  /* Кольцо фокуса – одно на всю страницу, а не своё у каждого',
    '     блока: правило перечисляет то, что получает фокус.',
    '     Селектор :where() оставляет вес нулевым, поэтому правило',
    '     компонента перебивает его без !important. Состояние',
    '     :focus-visible, а не :focus: браузер сам решает, нужна',
    '     ли подсветка, и после нажатия мышью её не рисует. */',
    '  :where(a, button, summary, input, select, textarea, [tabindex]):focus-visible {',
    '    outline: var(--ring-width) solid var(--color-accent);',
    '    outline-offset: var(--ring-offset);',
    '  }',
    '',
    '  /* Фокус внутри строки формы: подпись отмечает поле,',
    '     с которым работают. Селектор :focus-within смотрит',
    '     не на сам элемент, а на то, есть ли фокус внутри него. */',
    `  ${form} p:focus-within label {`,
    '    color: var(--color-accent);',
    '  }',
    '',
    '  /* Наведение описано внутри условия hover: hover. На экране',
    '     без указателя состояние :hover остаётся на элементе',
    '     после касания, и подсветка залипает до нажатия в другом',
    '     месте. Правила наведения, записанные в прошлых шагах,',
    '     переносятся в этот же блок. */',
    '  @media (hover: hover) {',
    `    ${link}:hover,`,
    '    main a:hover {',
    '      color: var(--accent-hover);',
    '      text-decoration: underline;',
    '    }',
    '',
    '    .to-top:hover {',
    '      background-color: var(--accent-hover);',
    '    }',
    '',
    '    summary:hover {',
    '      color: var(--color-accent);',
    '    }',
    '  }',
    '',
    '  /* Нажатие – отклик на само действие: оно длится, пока',
    '     кнопка прижата, и в условии hover не нуждается, потому',
    '     что касание вызывает его тоже */',
    `  ${link}:active,`,
    '  main a:active {',
    '    color: var(--accent-active);',
    '  }',
    '',
    '  .to-top:active {',
    '    background-color: var(--accent-active);',
    '  }',
    '',
    `  ${form} button:active {`,
    '    background-color: var(--accent-active);',
    '  }',
    '',
    '  /* Посещённая ссылка: браузер допускает к ней только краску –',
    '     цвет текста, фона, рамки и кольца, – и ни одного свойства',
    '     раскладки. Иначе страница могла бы по размеру ссылки',
    '     прочитать историю посещений чужих адресов. */',
    '  main a:visited {',
    '    color: color-mix(in oklab, var(--color-accent) 55%, var(--color-text));',
    '  }',
    '',
    '  /* Ссылка на текущий раздел: состояние задано в разметке',
    '     атрибутом aria-current, и программа чтения с экрана',
    '     его называет. Различие несёт не только цвет: подложка',
    '     и подчёркивание видны и при дальтонизме, и в режиме',
    '     принудительных цветов. */',
    `  ${link}[aria-current="page"] {`,
    '    color: var(--color-text);',
    '    background-color: var(--state-surface);',
    '    border-radius: var(--radius-s);',
    '    text-decoration: underline;',
    '    text-decoration-thickness: 2px;',
    '    text-underline-offset: 0.2em;',
    '  }',
    '',
    '  /* Цель перехода: :target выбирает элемент, чей id совпал',
    '     с частью адреса после решётки. Это единственный способ',
    '     показать стилями, куда именно привела ссылка. */',
    '  main :target {',
    '    outline: var(--ring-width) dashed var(--color-accent);',
    '    outline-offset: var(--space-2xs);',
    '  }',
    '',
    '  /* Недоступное действие помечено атрибутом aria-disabled,',
    '     а не disabled: кнопка остаётся в обходе с клавиатуры,',
    '     её находят, читают и узнают причину отказа. Выключенная',
    '     атрибутом disabled кнопка из обхода выпадает, и о ней',
    '     посетитель не узнаёт вовсе. */',
    `  ${form} button[aria-disabled="true"] {`,
    '    color: var(--state-off);',
    '    border-color: var(--state-off);',
    '    background-color: transparent;',
    '    cursor: not-allowed;',
    '  }',
    '',
    '  /* У недоступного действия нет отклика ни на наведение,',
    '     ни на нажатие: отклик обещает результат, которого',
    '     не будет */',
    '  @media (hover: hover) {',
    `    ${form} button[aria-disabled="true"]:hover {`,
    '      background-color: transparent;',
    '    }',
    '  }',
    '',
    `  ${form} button[aria-disabled="true"]:active {`,
    '    background-color: transparent;',
    '  }',
    '',
    '  /* Ожидание ответа: состояние задаёт сценарий атрибутом',
    '     aria-busy, оформить его – задача стилей */',
    `  ${form} [aria-busy="true"] {`,
    '    cursor: progress;',
    '  }',
    '}'
  ].join('\n');
}

export { stateRules };

export default {
  title: 'Состояния интерактивных элементов',
  files: ['html', 'css'],

  theory: `
<h2>Состояния интерактивных элементов</h2>
<p class="lead">Ссылка, кнопка и поле отличаются от текста тем, что отвечают на действие. Пока посетитель ведёт к элементу указатель, нажимает, уходит и возвращается, элемент успевает побывать в нескольких состояниях, и каждое из них нужно нарисовать: без отклика непонятно, работает ли элемент вообще, а без кольца фокуса страницей нельзя пользоваться с клавиатуры. До этого шага состояния описывались по месту – у поля в одном шаге, у флажка в другом. Здесь они собираются в систему: один набор правил на всю страницу.</p>

<h3>Семь состояний</h3>
<table class="rubric">
  <caption>Состояния и то, о чём каждое сообщает</caption>
  <thead>
    <tr><th scope="col">Состояние</th><th scope="col">Что сообщает</th><th scope="col">Чем задаётся</th></tr>
  </thead>
  <tbody>
    <tr><td>обычное</td><td>элемент есть, с ним можно работать</td><td>правило компонента</td></tr>
    <tr><td>наведение</td><td>указатель над элементом</td><td><code>:hover</code></td></tr>
    <tr><td>фокус</td><td>элемент выбран клавиатурой</td><td><code>:focus-visible</code></td></tr>
    <tr><td>нажатие</td><td>действие идёт прямо сейчас</td><td><code>:active</code></td></tr>
    <tr><td>текущее, выбранное</td><td>это уже выбрано</td><td><code>aria-current</code>, <code>:checked</code></td></tr>
    <tr><td>недоступное</td><td>действие сейчас невозможно</td><td><code>:disabled</code>, <code>aria-disabled</code></td></tr>
    <tr><td>ожидание</td><td>ответ ещё не пришёл</td><td><code>aria-busy</code></td></tr>
  </tbody>
</table>
<p>Первые четыре состояния браузер определяет сам и даёт к ним псевдоклассы. Последние три он не знает: о том, что раздел текущий, действие недоступно, а ответ ещё идёт, браузеру сообщает разметка. Поэтому такое состояние живёт в атрибуте, а не только в классе: класс виден стилям, а атрибут <code>aria-</code> виден ещё и дереву доступности.</p>

<h3>Обычное состояние</h3>
<p>Обычное состояние – тоже состояние, и описывать его нужно первым: остальные считаются от него. Пока у строки меню не задан цвет и снятое подчёркивание, остальным правилам нечего менять.</p>
<pre><code>.menu__link {
  color: var(--color-accent);
  text-decoration: none;
}</code></pre>
<p>Снимать подчёркивание можно не везде. В строке меню ссылку выдаёт её место, и подчёркивание не нужно. В тексте абзаца оно единственный признак ссылки, который работает без цвета, – там его оставляют.</p>

<h3>Наведение держат за условием</h3>
<p>Состояние <code>:hover</code> рассчитано на указатель. На экране без указателя браузер всё равно его применяет – после касания – и снимает только при нажатии в другом месте. Подсветка остаётся на элементе, которого посетитель уже не касается, и выглядит как ошибка.</p>
<pre><code>@media (hover: hover) {
  .menu__link:hover {
    color: var(--accent-hover);
    text-decoration: underline;
  }
}</code></pre>
<p>Условие <code>(hover: hover)</code> проверяет не ширину окна, а основное устройство ввода: правило работает там, где указатель есть, и выключено там, где его нет. Все правила наведения в проекте лежат внутри одного такого блока – в том числе те, что были написаны для поля и кнопки в прошлых шагах.</p>
<p>Наведение не может быть единственным состоянием. Оно недоступно ни клавиатуре, ни касанию, поэтому важное – подсказку, пояснение, вторую половину меню – на нём не держат.</p>

<h3>Фокус</h3>
<p>Фокус отличается от наведения тем, что от него зависит работоспособность страницы. Посетитель, который ведёт страницу с клавиатуры, видит только одно: где он находится. Если кольцо снято, страница для него превращается в набор невидимых переходов.</p>
<ul class="parts">
  <li><code class="parts__tag">:focus</code>Срабатывает всегда, в том числе после нажатия мышью. Кольцо появляется там, где его не ждут, и авторы начинают его снимать.</li>
  <li><code class="parts__tag">:focus-visible</code>Срабатывает там, где браузер считает подсветку нужной: при работе с клавиатуры. Это рабочее состояние для кольца фокуса.</li>
  <li><code class="parts__tag">:focus-within</code>Срабатывает у элемента, внутри которого есть фокус. Им подсвечивают строку формы или карточку целиком, а не само поле.</li>
</ul>
<p>Кольцо задают одним правилом на всю страницу: оно перечисляет то, что получает фокус, а не повторяется у каждого компонента.</p>
<pre><code>:where(a, button, summary, input, select, textarea, [tabindex]):focus-visible {
  outline: var(--ring-width) solid var(--color-accent);
  outline-offset: var(--ring-offset);
}</code></pre>
<p>Селектор <code>:where()</code> оставляет вес правила нулевым, поэтому отдельный компонент при необходимости перебивает его обычным правилом, без <code>!important</code>. Свойство <code>outline</code> выбрано не случайно: оно не входит в поток и соседей не сдвигает, а <code>outline-offset</code> отодвигает кольцо от края, чтобы оно не слилось с рамкой.</p>
<pre><code>form p:focus-within label {
  color: var(--color-accent);
}</code></pre>

<h3>Нажатие</h3>
<p>Состояние <code>:active</code> держится, пока кнопка мыши прижата или палец касается экрана. Это отклик на само действие, а не на подготовку к нему, и в условии <code>hover</code> он не нуждается: касание вызывает его тоже. Отличие делают заметным, но небольшим – цвет на ступень темнее, а не другой.</p>
<pre><code>.menu__link:active {
  color: var(--accent-active);
}</code></pre>
<p>Цвета состояний удобно не задавать значениями, а выводить из основного цвета: тогда смена акцента в палитре меняет вместе с ним наведение и нажатие.</p>
<pre><code>:root {
  --accent-hover: color-mix(in oklab, var(--color-accent) 82%, var(--color-text));
  --accent-active: color-mix(in oklab, var(--color-accent) 64%, var(--color-text));
}</code></pre>

<h3>Ссылка: посещённая и цель перехода</h3>
<p>У ссылки есть два состояния, которых нет больше ни у чего. Посещённую ссылку выбирает <code>:visited</code>, и браузер допускает к ней только краску: цвет текста, фона, рамки и кольца. Ни размер, ни начертание, ни фоновая картинка в этом состоянии не меняются, и прочитать вычисленный стиль посещённой ссылки сценарий тоже не может. Ограничение не прихоть: иначе страница измеряла бы свои ссылки и узнавала, какие чужие адреса посетитель уже открывал.</p>
<pre><code>main a:visited {
  color: color-mix(in oklab, var(--color-accent) 55%, var(--color-text));
}</code></pre>
<p>Второе состояние – цель перехода. Селектор <code>:target</code> выбирает элемент, чей <code>id</code> совпал с частью адреса после решётки, и это единственный способ показать стилями, куда именно привела ссылка.</p>
<pre><code>main :target {
  outline: var(--ring-width) dashed var(--color-accent);
  outline-offset: var(--space-2xs);
}</code></pre>
<p>Порядок правил для ссылки имеет значение: у <code>:link</code>, <code>:visited</code>, <code>:hover</code> и <code>:active</code> одинаковый вес, поэтому побеждает последнее записанное. В этом порядке они не перекрывают друг друга: посещённая ссылка откликается на наведение, а нажатие видно у любой.</p>

<h3>Недоступное действие</h3>
<p>Недоступность показывают двумя разными способами, и выбор между ними – не вопрос вкуса.</p>
<table class="rubric">
  <caption>Два способа пометить недоступное действие</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что происходит</th><th scope="col">Когда подходит</th></tr>
  </thead>
  <tbody>
    <tr><td><code>disabled</code></td><td>элемент не получает фокус и выпадает из обхода; нажать его браузер не даёт</td><td>поле, которое пока не нужно заполнять</td></tr>
    <tr><td><code>aria-disabled="true"</code></td><td>элемент остаётся в обходе и читается как недоступный; действие блокирует сценарий</td><td>кнопка, у отказа которой есть причина</td></tr>
  </tbody>
</table>
<p>Выключенная атрибутом <code>disabled</code> кнопка исчезает для клавиатуры целиком: посетитель до неё не доходит и не узнаёт ни что она есть, ни почему не работает. Атрибут <code>aria-disabled</code> этого не делает – он сообщает состояние и оставляет кнопку на месте, – но и нажатие не блокирует: это работа сценария.</p>
<pre><code>form button[aria-disabled="true"] {
  color: var(--state-off);
  border-color: var(--state-off);
  background-color: transparent;
  cursor: not-allowed;
}</code></pre>
<p>У недоступного действия отклика быть не должно: ни наведение, ни нажатие ничего не меняют. Отклик обещает результат, которого не будет.</p>
<p>Состояние ожидания устроено так же: сценарий ставит <code>aria-busy="true"</code>, пока ответ не пришёл, а таблица стилей решает, как это выглядит – обычно сменой указателя на <code>progress</code>.</p>

<h3>Доступность</h3>
<p>К состояниям применимы три требования, и проверяются они глазами, а не инструментом.</p>
<ol>
  <li><strong>Не только цвет.</strong> Разницу между обычным и выбранным состоянием нужно видеть при дальтонизме и в режиме принудительных цветов. Поэтому к цвету добавляют подчёркивание, подложку или начертание.</li>
  <li><strong>Контраст не ниже 3:1.</strong> Кольцо фокуса, рамка и подложка – это границы элемента управления, а не текст, и предел для них свой.</li>
  <li><strong>Кольцо не снимают.</strong> Запись <code>outline: none</code> допустима только там, где кольцо тут же задано заново другим свойством.</li>
</ol>

<h3>Чего не делать</h3>
<table class="rubric">
  <caption>Приёмы и их последствия</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что ломается</th></tr>
  </thead>
  <tbody>
    <tr><td><code>outline: none</code> без замены</td><td>страница непригодна для работы с клавиатуры</td></tr>
    <tr><td><code>pointer-events: none</code> для блокировки</td><td>элемент остаётся в обходе, но не отвечает ни на что</td></tr>
    <tr><td><code>:hover</code> без <code>:focus-visible</code></td><td>состояние видно мыши и не видно клавиатуре</td></tr>
    <tr><td><code>cursor: pointer</code> у всего подряд</td><td>указатель перестаёт отличать нажимаемое от текста</td></tr>
    <tr><td>класс вместо <code>aria-current</code></td><td>текущий раздел виден глазами и не виден диктору</td></tr>
  </tbody>
</table>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>@media (hover: hover)</code></td><td>наведение только там, где есть указатель</td></tr>
    <tr><td><code>:focus-visible</code></td><td>кольцо фокуса при работе с клавиатуры</td></tr>
    <tr><td><code>:focus-within</code></td><td>подсветку блока, внутри которого фокус</td></tr>
    <tr><td><code>:active</code></td><td>отклик на нажатие</td></tr>
    <tr><td><code>:visited</code></td><td>цвет посещённой ссылки</td></tr>
    <tr><td><code>:target</code></td><td>выделение цели перехода</td></tr>
    <tr><td><code>aria-current="page"</code></td><td>ссылку на текущий раздел</td></tr>
    <tr><td><code>aria-disabled="true"</code></td><td>недоступное действие, остающееся в обходе</td></tr>
    <tr><td><code>color-mix()</code> в токене</td><td>цвет состояния, выведенный из основного</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Обычное состояние – правилом компонента, до всех остальных. Наведение – внутри <code>@media (hover: hover)</code>. Фокус – одним правилом <code>:focus-visible</code> на всю страницу, через <code>:where()</code> с нулевым весом. Подсветку строки формы – по <code>:focus-within</code> на строке, а не на поле. Нажатие – по <code>:active</code>, без условия <code>hover</code>. Цвета состояний – токенами через <code>color-mix()</code> от акцента. Текущий раздел и недоступное действие – атрибутами <code>aria-current</code> и <code>aria-disabled</code> в разметке, а не классами. Посещённую ссылку – только краской.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>кольцо фокуса снято записью <code>outline: none</code> и не задано заново;</li>
    <li>наведение описано без условия <code>(hover: hover)</code> и залипает после касания;</li>
    <li>использован <code>:focus</code> вместо <code>:focus-visible</code>, и кольцо появляется от мыши;</li>
    <li>текущий раздел отмечен только классом, без <code>aria-current</code>;</li>
    <li>выбранное состояние отличается от обычного одним цветом;</li>
    <li>в правиле <code>:visited</code> заданы начертание или размер – браузер их не применит;</li>
    <li>кнопка выключена атрибутом <code>disabled</code> там, где нужно объяснить причину отказа;</li>
    <li>у недоступного действия сохранился отклик на наведение;</li>
    <li>нажатие не описано, и между наведением и результатом нет отклика;</li>
    <li><code>cursor: pointer</code> задан тексту, который ничего не делает.</li>
  </ul>
</div>
`,

  task: [
    'Соберите состояния страницы в систему: обычное, наведение за условием указателя, одно кольцо фокуса на всё интерактивное, нажатие, текущий раздел, посещённая ссылка, цель перехода и недоступное действие.',
    'Во вкладке `index.html` добавьте первой ссылке строки меню атрибут `aria-current="page"`, а в форму после кнопки отправки – строку с кнопкой `<button type="reset" aria-disabled="true">Очистить форму</button>`: атрибут `aria-disabled` оставляет кнопку в обходе с клавиатуры, в отличие от `disabled`. Во вкладке `style.css` в слое `base` объявите токены цветов состояний через `color-mix()` от акцентного цвета. В слое `components` задайте обычное состояние ссылки меню – цвет и снятое подчёркивание. Правила наведения для ссылок соберите внутри `@media (hover: hover)`. Задайте одно правило кольца фокуса по `:focus-visible` для ссылок, кнопок, `summary` и полей – через `:where()`, чтобы вес остался нулевым, – и подсветку строки формы по `:focus-within`. Опишите нажатие `:active`, посещённую ссылку `:visited` (в этом состоянии браузер применяет только цвет текста, фона, рамки и кольца) и цель перехода `:target`. Ссылке с `aria-current` задайте отличие не только цветом: подложку и подчёркивание. Недоступной кнопке задайте приглушённый цвет, указатель `not-allowed` и снимите у неё отклик на наведение и нажатие. Проверки измеряют страницу при 1280 пикселях и читают таблицу стилей там, где состояние без действий посетителя не воспроизвести.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'navState',
      label: 'Ссылка на текущий раздел помечена атрибутом `aria-current` и отличается от остальных не только цветом, а цель перехода выделена селектором `:target`',
      test: async c => {
        const m = await c.measure(1280);
        const links = menuLinks(m);
        if (links.length < 2) return false;

        const cur = links.find(a => (a.getAttribute('aria-current') || '').toLowerCase() === 'page');
        const other = links.find(a => a !== cur);
        if (!cur || !other) return false;

        const a = m.cs(cur);
        const b = m.cs(other);
        if (!a || !b) return false;

        /* Различие не только в цвете текста: подложка,
           подчёркивание или начертание видны и без цвета */
        const beyondColor =
          (a.textDecorationLine || '') !== (b.textDecorationLine || '') ||
          (a.textDecorationThickness || '') !== (b.textDecorationThickness || '') ||
          a.backgroundColor !== b.backgroundColor ||
          (a.backgroundImage || 'none') !== (b.backgroundImage || 'none') ||
          a.fontWeight !== b.fontWeight ||
          num(a, 'borderBottomWidth') !== num(b, 'borderBottomWidth');
        if (!beyondColor) return false;

        /* Состояние описано по атрибуту, а не по классу */
        const byAttr = c.css.rules.some(r => r.decls.length > 0 && r.selectors.some(s => /\[aria-current/i.test(s)));
        const targeted = c.css.rules.some(r => r.decls.length > 0 && r.selectors.some(s => /:target\b/i.test(s)));
        return byAttr && targeted;
      },
      where: c => cssLine(c, /\[aria-current/) ??
        (c.html.q('[aria-current]') ? null : htmlLine(c, /<nav\b/i)) ?? lastLine(c),
      hints: [
        'О том, что раздел текущий, браузер не знает: класс в разметке виден стилям и не виден программе чтения с экрана. Состояние элемента должно попадать и в оформление, и в дерево доступности.',
        'Добавьте первой ссылке строки меню атрибут `aria-current="page"` и опишите её в таблице стилей по этому атрибуту, а не по классу. Отличие задайте не одним цветом: добавьте подложку и подчёркивание, иначе при дальтонизме и в режиме принудительных цветов текущий пункт сравняется с остальными. Отдельным правилом выделите цель перехода – элемент, выбранный селектором `:target`.',
        'Образец: `<a class="menu__link" href="#section-1" aria-current="page">` в разметке и `.menu__link[aria-current="page"] { background-color: var(--state-surface); text-decoration: underline; text-decoration-thickness: 2px; }` в слое `components`.'
      ]
    },
    {
      id: 'linkStates',
      label: 'Наведение для ссылок описано внутри `@media (hover: hover)`, нажатие задано селектором `:active`, а посещённая ссылка – только свойствами краски',
      test: async c => {
        const m = await c.measure(1280);
        const anchors = m.qa('a');
        if (!anchors.length) return false;

        /* Все правила наведения, подходящие к ссылке, – за условием */
        const hover = c.css.rules.filter(r => r.decls.length > 0 &&
          r.selectors.some(s => /:hover/i.test(s) && matchesAny(anchors, s)));
        if (!hover.length) return false;
        if (!hover.every(inHoverMedia)) return false;

        /* Нажатие описано отдельно и условия hover не требует */
        const active = c.css.rules.some(r => r.decls.length > 0 && !inHoverMedia(r) &&
          r.selectors.some(s => /:active/i.test(s) && matchesAny(anchors, s)));
        if (!active) return false;

        /* Посещённая ссылка: браузер применит только краску */
        const visited = c.css.rules.filter(r => r.decls.length > 0 && r.selectors.some(s => /:visited/i.test(s)));
        return visited.length > 0 &&
          visited.every(r => r.decls.every(d => PAINT_ONLY.test(d.prop.trim())));
      },
      where: c => cssLine(c, /@media[^{]*hover\s*:\s*hover/i) ?? cssLine(c, /:hover/) ?? lastLine(c),
      hints: [
        'Состояние `:hover` рассчитано на указатель, но браузер применяет его и после касания – и снимает только при нажатии в другом месте. Подсветка остаётся на элементе, которого посетитель уже не касается.',
        'Соберите правила наведения для ссылок внутри `@media (hover: hover)`: условие проверяет устройство ввода, а не ширину окна. Нажатие опишите отдельным правилом по `:active` вне этого блока – касание вызывает его тоже. Посещённой ссылке задайте только цвет: в состоянии `:visited` браузер применяет цвет текста, фона, рамки и кольца и не применяет ни размер, ни начертание.',
        'Образец: `@media (hover: hover) { .menu__link:hover, main a:hover { color: var(--accent-hover); text-decoration: underline; } }`, затем `.menu__link:active, main a:active { color: var(--accent-active); }` и `main a:visited { color: color-mix(in oklab, var(--color-accent) 55%, var(--color-text)); }`'
      ]
    },
    {
      id: 'focusSystem',
      label: 'Кольцо фокуса задано одним правилом `:focus-visible` для ссылок, кнопок и раскрывающихся блоков, а строка формы подсвечивается по `:focus-within`',
      test: async c => {
        const m = await c.measure(1280);
        const link = m.q('main a') || m.q('a');
        const button = inForm(m, 'button')[0] || m.q('button');
        const summary = m.q('summary');
        if (!link || !button) return false;

        const rings = c.css.rules.filter(r => r.selectors.some(s => /:focus-visible/i.test(s)) && ringOn(declMap(r)));
        if (!rings.length) return false;

        /* Одно правило держит и ссылку, и кнопку: кольцо задано
           системой, а не повторено у каждого компонента */
        const together = rings.some(r =>
          r.selectors.some(s => /:focus-visible/i.test(s) && matchesAny([link], s)) &&
          r.selectors.some(s => /:focus-visible/i.test(s) && matchesAny([button], s)) &&
          (!summary || r.selectors.some(s => /:focus-visible/i.test(s) && matchesAny([summary], s))));
        if (!together) return false;

        /* Кольцо нигде не снято без замены */
        const stripped = c.css.rules.some(r => r.decls.some(d =>
          /^outline(-(style|width))?$/i.test(d.prop.trim()) && zeroed(d.value) &&
          !r.decls.some(o => /^outline(-(style|width|color|offset))?$/i.test(o.prop.trim()) && !zeroed(o.value))));
        if (stripped) return false;

        /* Фокус внутри блока подсвечивает блок, а не поле */
        return c.css.rules.some(r => r.decls.length > 0 && r.selectors.some(s => /:focus-within/i.test(s)));
      },
      where: c => cssLine(c, /:focus-visible/) ?? cssLine(c, /outline/) ?? lastLine(c),
      hints: [
        'Посетитель, который ведёт страницу с клавиатуры, видит только одно – где он сейчас находится. Кольцо фокуса, заданное у одного компонента и забытое у другого, оставляет часть страницы невидимой.',
        'Задайте одно правило кольца на всю страницу: перечислите в `:where()` ссылки, кнопки, `summary` и поля и добавьте `:focus-visible`. Селектор `:where()` оставляет вес нулевым, поэтому отдельный компонент при необходимости перебьёт правило без `!important`. Берите `:focus-visible`, а не `:focus`: иначе кольцо появится и после нажатия мышью. Отдельным правилом подсветите строку формы по `:focus-within` – оно срабатывает у блока, внутри которого есть фокус.',
        'Образец: `:where(a, button, summary, input, select, textarea, [tabindex]):focus-visible { outline: var(--ring-width) solid var(--color-accent); outline-offset: var(--ring-offset); }` и `#signup form p:focus-within label { color: var(--color-accent); }`'
      ]
    },
    {
      id: 'unavailable',
      label: 'Недоступное действие помечено атрибутом `aria-disabled`, остаётся в обходе с клавиатуры, приглушено, с указателем `not-allowed` и без отклика на наведение',
      test: async c => {
        const m = await c.measure(1280);
        const off = inForm(m, 'button[aria-disabled="true"]')[0];
        const on = inForm(m, 'button:not([aria-disabled="true"])')[0];
        if (!off || !on) return false;

        /* Атрибут disabled убрал бы кнопку из обхода с клавиатуры */
        if (off.hasAttribute('disabled')) return false;

        const a = m.cs(off);
        const b = m.cs(on);
        if (!a || !b) return false;

        if ((a.cursor || '').trim() !== 'not-allowed') return false;

        /* Недоступная кнопка выглядит иначе доступной */
        const apart = a.backgroundColor !== b.backgroundColor ||
          a.color !== b.color ||
          a.borderTopColor !== b.borderTopColor ||
          (a.backgroundImage || 'none') !== (b.backgroundImage || 'none') ||
          num(a, 'opacity') !== num(b, 'opacity');
        if (!apart) return false;

        /* Отклик на наведение у недоступного действия снят */
        return c.css.rules.some(r => r.decls.length > 0 &&
          r.selectors.some(s => /\[aria-disabled/i.test(s) && /:hover/i.test(s)));
      },
      where: c => cssLine(c, /\[aria-disabled/) ??
        (c.html.q('[aria-disabled]') ? null : htmlLine(c, /type\s*=\s*["']submit["']/i)) ?? lastLine(c),
      hints: [
        'Кнопка, выключенная атрибутом `disabled`, выпадает из обхода с клавиатуры целиком: посетитель до неё не доходит и не узнаёт ни что она есть, ни почему не работает. Для действия, у отказа которого есть причина, это неподходящий способ.',
        'Добавьте в форму после кнопки отправки строку с кнопкой `<button type="reset" aria-disabled="true">Очистить форму</button>`: атрибут сообщает состояние и оставляет кнопку в обходе, а само действие в готовой форме блокирует сценарий. В таблице стилей задайте ей приглушённый цвет текста и рамки, прозрачный фон и `cursor: not-allowed`, а отклик на наведение и нажатие снимите: он обещает результат, которого не будет.',
        'Образец: `#signup form button[aria-disabled="true"] { color: var(--state-off); border-color: var(--state-off); background-color: transparent; cursor: not-allowed; }` и внутри `@media (hover: hover)` – `#signup form button[aria-disabled="true"]:hover { background-color: transparent; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');
    html = addCurrent(html);
    html = addUnavailable(html);

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules(),
        containerRules(faqSel(c), formSel(c)), fluidRules(), imageRules(),
        fieldRules(formSel(c)), controlRules(formSel(c)));
    }
    return { html, css: stackCss(css, stateRules(sels, formSel(c))) };
  },

  quiz: [
    {
      q: 'Зачем правила наведения держат внутри `@media (hover: hover)`?',
      options: [
        'После касания подсветка залипает на элементе',
        'На узком экране наведение не нужно показывать',
        'Условие ускоряет отрисовку страницы на телефоне',
        'Без условия состояние `:hover` перебивает фокус'
      ],
      correct: 0,
      explain: 'Браузер применяет `:hover` и после касания, а снимает только при нажатии в другом месте. Условие проверяет устройство ввода, а не ширину окна.'
    },
    {
      q: 'Чем `:focus-visible` отличается от `:focus`?',
      options: [
        'Срабатывает там, где браузер считает подсветку нужной',
        'Срабатывает у блока, внутри которого есть фокус',
        'Работает только у ссылок, кнопок и полей',
        'Не требует свойства `outline-offset`'
      ],
      correct: 0,
      explain: 'Состояние `:focus` появляется и после нажатия мышью, поэтому кольцо начинают снимать. Для блока с фокусом внутри есть отдельный селектор `:focus-within`.'
    },
    {
      q: 'Какие свойства браузер применит в правиле `:visited`?',
      options: [
        'Только цвет текста, фона, рамки и кольца',
        'Любые, кроме влияющих на размер элемента',
        'Все, кроме фоновой картинки и тени',
        'Те же, что и в обычном состоянии ссылки'
      ],
      correct: 0,
      explain: 'Иначе страница измеряла бы свои ссылки и узнавала историю посещений чужих адресов. Вычисленный стиль посещённой ссылки закрыт и для сценария.'
    },
    {
      q: 'Что даёт `aria-disabled="true"` вместо атрибута `disabled`?',
      options: [
        'Кнопка остаётся в обходе с клавиатуры',
        'Браузер сам блокирует нажатие по кнопке',
        'Кнопка перестаёт отправлять значение формы',
        'Состояние применяется без правил в стилях'
      ],
      correct: 0,
      explain: 'Посетитель доходит до кнопки и узнаёт, что она недоступна. Само действие при этом приходится блокировать сценарием.'
    },
    {
      q: 'Почему выбранное состояние не показывают одним цветом?',
      options: [
        'Разница пропадает при дальтонизме',
        'Цвет наследуется потомками элемента',
        'Цвет меняется вместе с тёмной темой',
        'Контраст цвета нельзя измерить заранее'
      ],
      correct: 0,
      explain: 'В режиме принудительных цветов оттенок тоже теряется. Поэтому к цвету добавляют подчёркивание, подложку или начертание.'
    }
  ],

  passScore: 0.8
};
