/* ==================================================================
   Шаг css-26 · Переходы, анимация, плавная прокрутка
   Модуль «CSS: раскладка и интерфейс», второй шаг блока
   «Состояния и движение» и последний учебный шаг модуля.
   Продолжает оба файла шага css-25 (starter: previous для
   HTML и CSS).

   Что делает студент:
   – объявляет токены длительности и кривой замедления;
   – задаёт переходы ссылкам, кнопкам и полям в обычном
     состоянии, перечисляя свойства по именам, а не записью all;
   – растягивает во времени появление отметки флажка, сжатой
     свойством scale в шаге css-24;
   – переставляет ползунок переключателя смещением translate
     вместо выравнивания place-content, которое переходу
     не поддаётся;
   – описывает появление раскрытого ответа ключевыми кадрами;
   – включает плавную прокрутку к якорю;
   – выключает движение по условию prefers-reduced-motion.

   Проверки измеряют отрисованную страницу при 1280 пикселях:
   вычисленные transition-property и transition-duration
   в обычном состоянии, переход и смещение ползунка, имя и
   длительность анимации раскрытого ответа. Отказ от движения
   проверяется вторым замером с настройкой motion: 'reduce' –
   окно результата переписывает условие медиазапроса, не
   меняя настроек браузера.

   Разметка приходит из шага css-25 и не меняется: переходы
   и анимация описываются только в таблице стилей.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, lastLine, addToHead, STYLE_LINK } from './shared.js';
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
import { stateRules } from './css-25.js';

/* ---------- Элементы отрисованной страницы ---------- */

const formIn = m => m.q('#signup form') || m.q('main form') || m.q('form');

const inForm = (m, sel) => {
  const f = formIn(m);
  if (!f) return [];
  try { return [...f.querySelectorAll(sel)]; } catch { return []; }
};

const menuLinks = m => {
  const list = m.qa('.menu__link');
  return list.length ? list : m.qa('header nav a');
};

/* Содержимое раскрытого блока: всё, кроме заголовка summary */
function openDetailsBody(m) {
  const open = m.q('details[open]') || m.q('details');
  if (!open) return null;
  return [...open.children].find(el => el.tagName.toLowerCase() !== 'summary') || null;
}

/* ---------- Чтение вычисленных значений ---------- */

/* Длительности в секундах: вычисленное значение – список
   через запятую, по одному сроку на каждое свойство */
const durations = v => String(v ?? '').split(',')
  .map(s => {
    const t = s.trim();
    const n = parseFloat(t);
    if (!isFinite(n)) return 0;
    return /ms$/i.test(t) ? n / 1000 : n;
  });

const props = v => String(v ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);

/* Переход краски: цвет текста, фона, рамки, кольца или линии */
const PAINT_PROP = /^(color|background-color|border-color|border-[a-z-]*color|outline-color|text-decoration-color|fill|stroke)$/;

/* Переход задан в обычном состоянии, перечисляет свойства
   по именам и укладывается в разумный срок */
function transitionOn(cs, test = PAINT_PROP) {
  if (!cs) return false;
  const list = props(cs.transitionProperty);
  if (!list.length || list.includes('all') || list.includes('none')) return false;
  if (!list.some(p => test.test(p))) return false;
  return durations(cs.transitionDuration).some(v => v > 0 && v <= 0.4);
}

const escapeName = n => String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- Правильный вариант ---------- */

function motionRules(form) {
  return [
    '@layer base {',
    '  :root {',
    '    /* Шкала длительностей: короткий срок – на смену краски,',
    '       основной – на перемещение. Дольше 300 мс интерфейс',
    '       кажется медленным, короче 100 – изменение незаметно. */',
    '    --dur-fast: 120ms;',
    '    --dur-base: 200ms;',
    '',
    '    /* Замедление к концу: изменение начинается быстро и',
    '       останавливается плавно – так движение выглядит',
    '       отзывчивым, а не тягучим */',
    '    --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);',
    '  }',
    '',
    '  /* Прокрутку к якорю браузер доводит сам, и сценарий для',
    '     этого не нужен. Свободное место над целью перехода',
    '     задано в шаге позиционирования свойством',
    '     scroll-padding-block-start. */',
    '  :root {',
    '    scroll-behavior: smooth;',
    '  }',
    '}',
    '',
    '@layer components {',
    '  /* Переход задан в обычном состоянии, а не в :hover: тогда',
    '     он работает в обе стороны – и когда указатель приходит,',
    '     и когда уходит. Свойства перечислены по именам: запись',
    '     all втягивает в переход и то, что меняется вместе',
    '     с темой, раскладкой и шириной окна. */',
    '  :where(a, button, summary) {',
    '    transition: color var(--dur-fast) var(--ease-out),',
    '                background-color var(--dur-fast) var(--ease-out),',
    '                text-decoration-color var(--dur-fast) var(--ease-out);',
    '  }',
    '',
    `  ${form} :is(input, select, textarea) {`,
    '    transition: border-color var(--dur-fast) var(--ease-out),',
    '                background-color var(--dur-fast) var(--ease-out);',
    '  }',
    '',
    '  /* Отметка флажка в шаге css-24 сжата свойством scale, а не',
    '     удалена, – именно для того, чтобы её появление можно',
    '     было растянуть во времени. Свойство scale браузер',
    '     считает на этапе композиции, и раскладка при таком',
    '     переходе не пересчитывается. */',
    `  ${form} input:is([type="checkbox"], [type="radio"])::before {`,
    '    transition: scale var(--dur-fast) var(--ease-out);',
    '  }',
    '',
    '  /* Ползунок переключателя переставлен смещением, а не',
    '     выравниванием: у place-content промежуточных значений',
    '     нет – это дискретное свойство, и переход ему не',
    '     поддаётся. Поэтому выравнивание остаётся прежним',
    '     в обоих состояниях, а положение задаёт translate. */',
    `  ${form} input[type="checkbox"][role="switch"]::before {`,
    '    translate: 0;',
    '    transition: translate var(--dur-base) var(--ease-out),',
    '                background-color var(--dur-fast) var(--ease-out);',
    '  }',
    '',
    `  ${form} input[type="checkbox"][role="switch"]:checked {`,
    '    place-content: center start;',
    '  }',
    '',
    '  /* Длина пути равна размеру рамки: дорожка вдвое шире',
    '     рамки, ползунок на столько же уже её внутренней части */',
    `  ${form} input[type="checkbox"][role="switch"]:checked::before {`,
    '    translate: var(--control-size);',
    '  }',
    '',
    '  /* Ключевые кадры описывают ход изменения, а свойство',
    '     animation связывает их с элементом. Кадр to не записан:',
    '     конечные значения берутся из самого правила, и анимация',
    '     ничего не переопределяет после себя. */',
    '  @keyframes reveal {',
    '    from {',
    '      opacity: 0;',
    '      translate: 0 -0.5rem;',
    '    }',
    '  }',
    '',
    '  /* Ответ появляется один раз при раскрытии блока: анимация',
    '     запускается в тот момент, когда к элементу начинает',
    '     подходить селектор */',
    '  details[open] > :not(summary) {',
    '    animation: reveal var(--dur-base) var(--ease-out);',
    '  }',
    '}',
    '',
    '/* Отказ от движения – системная настройка, и включают её не',
    '   из прихоти: от движения на экране бывает дурно, и оно',
    '   мешает удерживать внимание. Один блок выключает движение',
    '   во всём проекте. Длительность не ноль, а одна миллисекунда:',
    '   события transitionend и animationend продолжают приходить,',
    '   и сценарии, которые их ждут, не ломаются. Блок стоит вне',
    '   каскадных слоёв, поэтому перебивает правила внутри них. */',
    '@media (prefers-reduced-motion: reduce) {',
    '  *,',
    '  *::before,',
    '  *::after {',
    '    transition-duration: 1ms !important;',
    '    animation-duration: 1ms !important;',
    '    animation-iteration-count: 1 !important;',
    '  }',
    '',
    '  :root {',
    '    scroll-behavior: auto;',
    '  }',
    '}'
  ].join('\n');
}

export { motionRules };

export default {
  title: 'Переходы, анимация, плавная прокрутка',
  files: ['html', 'css'],

  theory: `
<h2>Переходы, анимация, плавная прокрутка</h2>
<p class="lead">Состояния из прошлого шага сменяются мгновенно: цвет ссылки меняется в тот же кадр, отметка флажка появляется разом, ползунок переключателя перескакивает с одного края дорожки на другой. Движение нужно не для красоты, а чтобы связать два состояния в одно событие: взгляд успевает проследить, что именно изменилось и где. Там, где этой задачи нет, движения быть не должно – и там, где посетитель от движения отказался, его нужно выключить.</p>

<h3>Переход</h3>
<p>Переход превращает смену значения в изменение во времени. Он состоит из четырёх частей, и порядок в краткой записи важен только для двух сроков: первый – длительность, второй – задержка.</p>
<ul class="parts">
  <li><code class="parts__tag">свойство</code>Что именно меняется. Перечисляется по именам: <code>color</code>, <code>background-color</code>, <code>scale</code>.</li>
  <li><code class="parts__tag">длительность</code>Сколько идёт изменение. Без неё перехода нет: по умолчанию срок равен нулю.</li>
  <li><code class="parts__tag">кривая</code>Как распределена скорость внутри срока: быстрее в начале или в конце.</li>
  <li><code class="parts__tag">задержка</code>Сколько браузер ждёт до начала. В интерфейсе нужна редко.</li>
</ul>
<p>Переход задают в обычном состоянии, а не внутри <code>:hover</code>. Правило состояния действует, только пока состояние есть, поэтому переход, записанный в нём, работает на вход и обрывается на выходе: цвет возвращается скачком.</p>
<pre><code>a {
  transition: color var(--dur-fast) var(--ease-out),
              background-color var(--dur-fast) var(--ease-out);
}</code></pre>
<p>Запись <code>transition: all</code> кажется короче, но втягивает в переход всё: смену темы, перестроение сетки при изменении ширины окна, правку размеров из медиазапроса. Страница начинает «плыть» там, где должна перерисоваться сразу, и найти причину по одному слову <code>all</code> невозможно.</p>

<h3>Что поддаётся переходу</h3>
<p>Браузеру нужны промежуточные значения, и считать он умеет не всё.</p>
<table class="rubric">
  <caption>Свойства и переход между значениями</caption>
  <thead>
    <tr><th scope="col">Свойства</th><th scope="col">Переход</th><th scope="col">Чем платим</th></tr>
  </thead>
  <tbody>
    <tr><td><code>opacity</code>, <code>translate</code>, <code>scale</code>, <code>rotate</code></td><td>считается на этапе композиции</td><td>ничем: раскладка не пересчитывается</td></tr>
    <tr><td><code>color</code>, <code>background-color</code>, <code>border-color</code></td><td>считается как цвет</td><td>перерисовкой элемента</td></tr>
    <tr><td><code>inline-size</code>, <code>margin</code>, <code>inset-block-start</code></td><td>считается как длина</td><td>пересчётом раскладки на каждом кадре</td></tr>
    <tr><td><code>display</code>, <code>place-content</code>, <code>text-decoration-line</code></td><td>значение дискретное, перехода нет</td><td>значение переключается скачком</td></tr>
  </tbody>
</table>
<p>Отсюда правило: двигают элемент свойствами <code>translate</code> и <code>scale</code>, а не отступами и размерами. Смещение на 20 пикселей записью <code>translate</code> браузер отдаёт видеокарте, а та же цель через <code>margin-inline-start</code> заставляет его пересчитывать раскладку шестьдесят раз в секунду.</p>
<p>Дискретные свойства в переходе не участвуют – и именно поэтому ползунок переключателя, который в прошлом блоке переставлялся выравниванием <code>place-content</code>, двигать так нельзя. Выравнивание остаётся прежним в обоих состояниях, а положение задаёт смещение.</p>
<pre><code>input[role="switch"]::before {
  translate: 0;
  transition: translate var(--dur-base) var(--ease-out);
}

input[role="switch"]:checked::before {
  translate: var(--control-size);
}</code></pre>

<h3>Длительность и кривая</h3>
<p>Сроки в интерфейсе короткие. Смена краски – около 120 мс, перемещение небольшого элемента – около 200 мс, появление крупного блока – до 300 мс. Дольше 300 мс интерфейс кажется медленным, короче 100 мс изменение незаметно и смысла в переходе нет. Сроки держат в токенах, как кегли и интервалы: одна шкала на весь проект.</p>
<pre><code>:root {
  --dur-fast: 120ms;
  --dur-base: 200ms;
  --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1);
}</code></pre>
<p>Кривая решает, где скорость выше. Замедление к концу – <code>ease-out</code> – подходит почти всему, что появляется и реагирует: изменение начинается резко и мягко останавливается. Разгон <code>ease-in</code> годится тому, что уходит. Линейная скорость выглядит механически, а кривые с отскоком в рабочем интерфейсе отвлекают: элемент, который дрожит после каждого нажатия, мешает работать.</p>

<h3>Анимация ключевыми кадрами</h3>
<p>Переход нужен там, где есть два состояния и смена между ними. Анимация нужна там, где состояний нет: элемент появился и должен себя показать, ответ ещё идёт и индикатор ждёт. Ход изменения описывают ключевые кадры, а свойство <code>animation</code> связывает их с элементом.</p>
<pre><code>@keyframes reveal {
  from {
    opacity: 0;
    translate: 0 -0.5rem;
  }
}

details[open] &gt; :not(summary) {
  animation: reveal var(--dur-base) var(--ease-out);
}</code></pre>
<p>Кадр <code>to</code> здесь не записан: конечные значения браузер берёт из самого правила, и анимация не переопределяет оформление после того, как закончилась. Анимация запускается в тот момент, когда к элементу начинает подходить селектор, – здесь это раскрытие блока.</p>
<p>Повтор задают числом или словом <code>infinite</code>, но бесконечное движение в содержании страницы оправдано редко: его допускают у индикатора ожидания и почти нигде больше. Движение, которое нельзя остановить, – отдельная причина, по которой страницу закрывают.</p>

<h3>Плавная прокрутка</h3>
<p>Переход по ссылке на раздел той же страницы браузер по умолчанию делает прыжком, и посетитель теряет место: непонятно, куда именно страница переместилась. Одно свойство заменяет прыжок прокруткой.</p>
<pre><code>:root {
  scroll-behavior: smooth;
}</code></pre>
<p>Прокрутку доводит сам браузер, сценарий для этого не нужен. Свободное место над целью перехода задано ещё в шаге позиционирования свойством <code>scroll-padding-block-start</code>: без него заголовок раздела оказывается под липкой строкой.</p>

<h3>Отказ от движения</h3>
<p>Движение на экране переносят не все. При расстройствах вестибулярного аппарата от него укачивает по-настоящему, при мигрени оно вызывает приступ, при расстройствах внимания мешает читать. Поэтому в системе есть настройка, и браузер сообщает о ней медиазапросом.</p>
<pre><code>@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    transition-duration: 1ms !important;
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
  }

  :root {
    scroll-behavior: auto;
  }
}</code></pre>
<p>Блок выключает движение во всём проекте разом, поэтому его пишут один раз и больше к нему не возвращаются. Срок задан в одну миллисекунду, а не в ноль: события <code>transitionend</code> и <code>animationend</code> при нулевом сроке не приходят, и сценарии, которые их ждут, перестают работать.</p>
<p>Отказ от движения не означает отказа от обратной связи. Состояния остаются на месте – меняется только то, что они переключаются мгновенно.</p>

<h3>Когда движение уместно</h3>
<p>Движение оправдано тремя задачами: показать связь между двумя состояниями, показать, откуда появился элемент, и показать, что действие принято. Во всех остальных случаях оно только занимает время посетителя. Проверить замысел можно одним вопросом: что перестанет быть понятным, если движение убрать. Если ответа нет, движение лишнее.</p>

<h3>Чего не делать</h3>
<table class="rubric">
  <caption>Приёмы и их последствия</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что ломается</th></tr>
  </thead>
  <tbody>
    <tr><td><code>transition: all</code></td><td>в переход попадают смена темы и перестроение сетки</td></tr>
    <tr><td><code>transition</code> внутри <code>:hover</code></td><td>переход работает на вход и обрывается на выходе</td></tr>
    <tr><td>переход у <code>inline-size</code>, <code>margin</code></td><td>раскладка пересчитывается на каждом кадре</td></tr>
    <tr><td>срок дольше 300 мс в интерфейсе</td><td>интерфейс кажется медленным</td></tr>
    <tr><td>нет блока <code>prefers-reduced-motion</code></td><td>движение остаётся у тех, кто от него отказался</td></tr>
    <tr><td><code>animation-iteration-count: infinite</code> в содержании</td><td>движение нельзя остановить, и страницу закрывают</td></tr>
  </tbody>
</table>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>transition</code></td><td>свойство, срок и кривую перехода</td></tr>
    <tr><td><code>translate</code>, <code>scale</code></td><td>перемещение и размер без пересчёта раскладки</td></tr>
    <tr><td><code>@keyframes</code></td><td>ход изменения по кадрам</td></tr>
    <tr><td><code>animation</code></td><td>связь кадров с элементом</td></tr>
    <tr><td><code>cubic-bezier()</code></td><td>распределение скорости внутри срока</td></tr>
    <tr><td><code>scroll-behavior: smooth</code></td><td>прокрутку к якорю вместо прыжка</td></tr>
    <tr><td><code>prefers-reduced-motion: reduce</code></td><td>отказ от движения во всём проекте</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Сроки и кривую – токенами в слое <code>base</code>. Переход – в обычном состоянии элемента, с перечислением свойств по именам, без <code>all</code>. Перемещение – свойствами <code>translate</code> и <code>scale</code>, а не отступами и размерами. Появление отметки – переходом у <code>scale</code>. Положение ползунка – смещением, потому что выравнивание дискретно. Появление блока – ключевыми кадрами без кадра <code>to</code>. Плавную прокрутку – свойством <code>scroll-behavior</code> на корне. Отказ от движения – одним блоком <code>@media</code> вне каскадных слоёв.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>переход записан внутри <code>:hover</code> и обрывается при уходе указателя;</li>
    <li>вместо перечисления свойств стоит <code>transition: all</code>;</li>
    <li>длительность не задана, и перехода нет при верной записи свойств;</li>
    <li>элемент двигают отступами или размерами вместо <code>translate</code>;</li>
    <li>переход задан дискретному свойству и не работает;</li>
    <li>сроки записаны числами в каждом правиле, а не взяты из шкалы;</li>
    <li>в анимации записан кадр <code>to</code>, и она переопределяет оформление после себя;</li>
    <li>блок <code>prefers-reduced-motion</code> не написан;</li>
    <li>в этом блоке срок задан нулём, и события окончания перестают приходить;</li>
    <li>плавная прокрутка сделана сценарием там, где достаточно одного свойства.</li>
  </ul>
</div>
`,

  task: [
    'Опишите движение: токены сроков и кривой, переходы состояний в обычном правиле, появление отметки флажка, смещение ползунка переключателя, появление раскрытого ответа ключевыми кадрами, плавную прокрутку к якорю и отказ от движения по системной настройке.',
    'Разметка в этом шаге не меняется. Во вкладке `style.css` в слое `base` объявите токены двух длительностей и кривой замедления и задайте на корне плавную прокрутку. В слое `components` задайте переходы в обычном состоянии – ссылкам, кнопкам и `summary` переход цвета и фона, полям формы переход цвета рамки и фона, – перечисляя свойства по именам: запись `all` не подходит. Отметке флажка (слой `::before`) задайте переход свойства `scale`: в шаге css-24 она сжата именно для этого. Ползунку переключателя задайте переход свойства `translate`, оставьте выравнивание `place-content: center start` в обоих состояниях и переставьте ползунок во включённом состоянии смещением `translate` на размер рамки – дискретное выравнивание переходу не поддаётся. Опишите ключевыми кадрами появление раскрытого содержимого `details` – прозрачность и небольшое смещение, без кадра `to`, – и свяжите кадры с элементом свойством `animation`. В конце добавьте блок `@media (prefers-reduced-motion: reduce)` вне каскадных слоёв: сроки перехода и анимации в одну миллисекунду с `!important`, одно повторение и обычная прокрутка. Проверки измеряют страницу при 1280 пикселях и повторяют замер с включённым отказом от движения.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'transitionBase',
      label: 'Переходы заданы в обычном состоянии ссылок, кнопок и полей, перечисляют свойства по именам и укладываются в срок до 300 мс',
      test: async c => {
        const m = await c.measure(1280);
        const link = menuLinks(m)[0] || m.q('main a') || m.q('a');
        const button = inForm(m, 'button')[0] || m.q('button');
        const field = inForm(m, 'input[type="email"], input[type="text"], select, textarea')[0];
        if (!link || !button || !field) return false;

        /* Замер снят без действий посетителя: переход, который
           виден в обычном состоянии, работает в обе стороны */
        if (!transitionOn(m.cs(link))) return false;
        if (!transitionOn(m.cs(button))) return false;
        return transitionOn(m.cs(field));
      },
      where: c => cssLine(c, /transition/) ?? lastLine(c),
      hints: [
        'Правило состояния действует, только пока состояние есть. Переход, записанный внутри `:hover`, работает на вход и обрывается на выходе: цвет возвращается скачком.',
        'Задайте переход в обычном правиле элемента, а не в правиле состояния. Свойства перечислите по именам – `color`, `background-color`, `border-color`: запись `all` втягивает в переход и смену темы, и перестроение сетки при изменении ширины окна. Длительность и кривую возьмите из токенов: около 120 мс на смену краски, замедление к концу. Дольше 300 мс интерфейс кажется медленным.',
        'Образец: `:root { --dur-fast: 120ms; --ease-out: cubic-bezier(0.2, 0.7, 0.3, 1); }` и `:where(a, button, summary) { transition: color var(--dur-fast) var(--ease-out), background-color var(--dur-fast) var(--ease-out); }`'
      ]
    },
    {
      id: 'controlMotion',
      label: 'Появление отметки флажка растянуто переходом свойства `scale`, а ползунок переключателя переставлен смещением `translate`, а не выравниванием',
      test: async c => {
        const m = await c.measure(1280);
        const box = inForm(m, 'input[type="checkbox"]:not([role="switch"])')[0] ||
          inForm(m, 'input[type="radio"]')[0];
        const sw = inForm(m, 'input[type="checkbox"][role="switch"]')[0];
        if (!box || !sw) return false;

        /* Отметка: переход у свойства, которым её прячут */
        const mark = m.cs(box, '::before');
        if (!transitionOn(mark, /^scale$/)) return false;

        /* Ползунок: переход у смещения */
        const slider = m.cs(sw, '::before');
        if (!transitionOn(slider, /^translate$/)) return false;

        /* У включённого переключателя ползунок действительно сдвинут */
        if (sw.checked) {
          const shift = parseFloat(String(slider.translate || '').trim());
          if (!(isFinite(shift) && Math.abs(shift) > 1)) return false;
        }

        /* Положение задано смещением, а не выравниванием */
        return c.css.rules.some(r =>
          r.selectors.some(s => /:checked/i.test(s) && /::before/i.test(s)) &&
          r.decls.some(d => /^translate$/i.test(d.prop.trim())));
      },
      where: c => cssLine(c, /\btranslate\s*:/) ?? cssLine(c, /role\s*=\s*["']?switch/) ?? lastLine(c),
      hints: [
        'У выравнивания `place-content` промежуточных значений нет: это дискретное свойство, и переход ему не поддаётся. Поэтому ползунок, переставленный выравниванием, перескакивает с одного края дорожки на другой.',
        'Отметке флажка (слой `::before`) задайте переход свойства `scale`: в прошлом шаге она сжата свойством `scale`, а не удалена, именно для этого. Ползунку переключателя задайте переход свойства `translate`, оставьте выравнивание `place-content: center start` в обоих состояниях и переставьте ползунок во включённом состоянии смещением на размер рамки: дорожка вдвое шире рамки, и путь ползунка равен её размеру.',
        'Образец: `#signup form input[type="checkbox"]::before { transition: scale var(--dur-fast) var(--ease-out); }`, затем `#signup form input[role="switch"]::before { translate: 0; transition: translate var(--dur-base) var(--ease-out); }` и `#signup form input[role="switch"]:checked::before { translate: var(--control-size); }`'
      ]
    },
    {
      id: 'revealAnimation',
      label: 'Появление раскрытого содержимого описано ключевыми кадрами и связано с элементом свойством `animation` без повторов',
      test: async c => {
        const m = await c.measure(1280);
        const body = openDetailsBody(m);
        if (!body) return false;

        const cs = m.cs(body);
        if (!cs) return false;

        const names = props(cs.animationName).filter(n => n && n !== 'none');
        if (!names.length) return false;
        if (!durations(cs.animationDuration).some(v => v > 0 && v <= 1)) return false;

        /* Движение проходит один раз: повтор в содержании страницы
           остановить нельзя */
        if (props(cs.animationIterationCount).some(v => v !== '1')) return false;

        /* Кадры с этим именем описаны в таблице стилей */
        const text = c.css.clean || c.css.text;
        return names.some(n => new RegExp(`@keyframes\\s+${escapeName(n)}\\b`, 'i').test(text));
      },
      where: c => cssLine(c, /@keyframes/) ?? cssLine(c, /details\[open\]/) ?? lastLine(c),
      hints: [
        'Переход нужен там, где есть два состояния и смена между ними. У содержимого, которого на экране ещё не было, прежнего состояния нет, и переходить не от чего: нужна анимация.',
        'Опишите ключевыми кадрами появление содержимого `details`: в кадре `from` – нулевая прозрачность и небольшое смещение свойством `translate`. Кадр `to` не записывайте: конечные значения браузер возьмёт из самого правила, и анимация не переопределит оформление после себя. Свяжите кадры с элементом свойством `animation`, указав имя, срок и кривую, и оставьте одно повторение.',
        'Образец: `@keyframes reveal { from { opacity: 0; translate: 0 -0.5rem; } }` и `details[open] > :not(summary) { animation: reveal var(--dur-base) var(--ease-out); }`'
      ]
    },
    {
      id: 'reducedMotion',
      label: 'Прокрутка к якорю идёт плавно, а при системном отказе от движения переходы, анимация и плавная прокрутка выключены',
      test: async c => {
        const m = await c.measure(1280);
        const root = m.doc.documentElement;
        if ((m.cs(root).scrollBehavior || '').trim() !== 'smooth') return false;

        /* Второй замер с включённой системной настройкой */
        const quiet = await c.measure(1280, { motion: 'reduce' });
        const link = menuLinks(quiet)[0] || quiet.q('a');
        if (!link) return false;

        const slow = durations(quiet.cs(link).transitionDuration).some(v => v > 0.05);
        if (slow) return false;

        const body = openDetailsBody(quiet);
        if (body && durations(quiet.cs(body).animationDuration).some(v => v > 0.05)) return false;

        return (quiet.cs(quiet.doc.documentElement).scrollBehavior || '').trim() !== 'smooth';
      },
      where: c => cssLine(c, /prefers-reduced-motion/) ?? cssLine(c, /scroll-behavior/) ?? lastLine(c),
      hints: [
        'Движение на экране переносят не все: при расстройствах вестибулярного аппарата от него укачивает, при мигрени оно вызывает приступ. В системе есть настройка на этот счёт, и браузер сообщает о ней медиазапросом.',
        'Задайте на корне `scroll-behavior: smooth` – прокрутку к якорю браузер доведёт сам. В конце таблицы стилей, вне каскадных слоёв, добавьте блок `@media (prefers-reduced-motion: reduce)`: всем элементам и их псевдоэлементам сроки перехода и анимации в одну миллисекунду с `!important`, одно повторение, а на корне – обычная прокрутка. Срок задавайте одной миллисекундой, а не нулём: при нулевом сроке события окончания перехода не приходят. Условие записывайте полностью, вместе со значением `reduce`.',
        'Образец: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { transition-duration: 1ms !important; animation-duration: 1ms !important; animation-iteration-count: 1 !important; } :root { scroll-behavior: auto; } }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules(),
        containerRules(faqSel(c), formSel(c)), fluidRules(), imageRules(),
        fieldRules(formSel(c)), controlRules(formSel(c)), stateRules(sels, formSel(c)));
    }
    return { html, css: stackCss(css, motionRules(formSel(c))) };
  },

  quiz: [
    {
      q: 'Почему переход задают в обычном состоянии, а не в `:hover`?',
      options: [
        'Иначе он не работает при уходе указателя',
        'Иначе длительность считается от нуля',
        'Внутри состояния свойство `transition` не применяется',
        'Правило состояния имеет больший вес'
      ],
      correct: 0,
      explain: 'Правило состояния действует, только пока состояние есть. Переход, записанный в нём, обрывается на выходе, и значение возвращается скачком.'
    },
    {
      q: 'Чем плоха запись `transition: all`?',
      options: [
        'В переход попадает смена темы и раскладки',
        'Браузер применяет её только к цветам',
        'Она не допускает нескольких длительностей',
        'Она не работает в каскадных слоях'
      ],
      correct: 0,
      explain: 'Страница начинает плыть там, где должна перерисоваться сразу, а по одному слову `all` причину не найти.'
    },
    {
      q: 'Почему ползунок переключателя двигают свойством `translate`?',
      options: [
        'Выравнивание переходу не поддаётся',
        'Смещение не зависит от размера рамки',
        'Выравнивание работает только в сетке',
        'Иначе ползунок выйдет за край дорожки'
      ],
      correct: 0,
      explain: 'У `place-content` промежуточных значений нет: это дискретное свойство. Смещение браузер к тому же считает на этапе композиции, без пересчёта раскладки.'
    },
    {
      q: 'Зачем в блоке `prefers-reduced-motion` срок задают в 1 мс, а не в 0?',
      options: [
        'События окончания продолжают приходить',
        'Нулевое значение браузер не применяет',
        'Иначе переход остаётся заметным',
        'Ноль нельзя записать без единицы'
      ],
      correct: 0,
      explain: 'При нулевом сроке `transitionend` и `animationend` не срабатывают, и сценарии, которые их ждут, перестают работать.'
    },
    {
      q: 'Что заменяет сценарий при переходе по ссылке на раздел?',
      options: [
        'Свойство `scroll-behavior` на корне',
        'Свойство `scroll-padding` на корне',
        'Селектор `:target` у раздела',
        'Анимация ключевыми кадрами'
      ],
      correct: 0,
      explain: 'Прокрутку браузер доводит сам. Свойство `scroll-padding-block-start` отвечает за другое – за свободное место над целью перехода.'
    }
  ],

  passScore: 0.8
};
