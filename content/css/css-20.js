/* ==================================================================
   Шаг css-20 · Контейнерные запросы
   Модуль «CSS: раскладка и интерфейс», второй шаг блока
   «Адаптивность». Продолжает оба файла шага css-19
   (starter: previous для HTML и CSS).

   Что делает студент:
   – объявляет карточку частого вопроса контейнером с именем и
     меняет её содержимое по её собственной ширине: на узком окне
     карточка стоит одна в строке и набрана крупнее, на широком
     она делит сетку с соседями и набрана мельче;
   – объявляет форму записи вторым контейнером и ставит подпись
     рядом с полем, когда форме хватает места;
   – задаёт ширину колонки подписей в единицах контейнера, то есть
     долей от его инлайн-размера.

   Проверки измеряют страницу при 480, 860 и 1280 пикселях.
   Пара замеров на широком окне нужна единицам контейнера:
   доля от ширины контейнера сохраняется, а размер в rem – нет.

   Правильный вариант дописывает правила шага к результату
   предыдущих шагов.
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

/* ---------- Измерение ---------- */

const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

const prop = (m, el, name) => (m.cs(el)?.getPropertyValue(name) || '').trim();

/* Карточки частых вопросов и первая из них, открытая по умолчанию */
const cards = m => {
  const list = m.qa('#faq details');
  return (list.length ? list : m.qa('main details')).filter(el => el.getBoundingClientRect().height > 0);
};
const firstCard = m => cards(m)[0] || null;
const cardSummary = m => firstCard(m)?.querySelector('summary') || null;

/* Форма записи */
const formOf = m => m.q('#signup form') || m.q('main form') || m.q('form');

/* Первая строка формы с подписью и полем */
function formRow(m) {
  const form = formOf(m);
  if (!form) return null;
  for (const row of [...form.querySelectorAll('p, div, .field')]) {
    const label = row.querySelector(':scope > label');
    const field = row.querySelector(':scope > input, :scope > select, :scope > textarea');
    if (label && field && label.getBoundingClientRect().height > 0) return { row, label, field };
  }
  return null;
}

/* Элементы стоят в одной строке */
function sideBySide(a, b) {
  if (!a || !b) return false;
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  if (!ra.height || !rb.height) return false;
  const overlap = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
  return overlap >= Math.min(ra.height, rb.height) * 0.5;
}

/* Элементы стоят стопкой */
const stackedPair = (a, b) => {
  if (!a || !b) return false;
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  return rb.top >= ra.bottom - 1;
};

/* Ширина области содержимого элемента по инлайн-оси */
function contentWidth(m, el) {
  const cs = m.cs(el);
  return el.getBoundingClientRect().width -
    px(cs, 'border-left-width') - px(cs, 'border-right-width') -
    px(cs, 'padding-left') - px(cs, 'padding-right');
}

/* ---------- Разбор ---------- */

/* Условия @container, в которых стоит правило */
const containerOf = node => (node.context || []).filter(p => /^@container\b/i.test(p));

const inContainerQuery = node => containerOf(node).length > 0;

/* Правила контейнерного запроса, селекторы которых подходят элементу */
const queryRulesFor = (c, el) => c.css.rules.filter(r => inContainerQuery(r) &&
  r.selectors.some(s => { try { return el.matches(s); } catch { return false; } }));

/* Объявления с единицами контейнера */
const CQ_UNIT = /\d*\.?\d+\s*cq(i|b|w|h|min|max)\b/i;
const cqDecls = c => c.css.decls.filter(d => CQ_UNIT.test(d.value));

/* ---------- Правильный вариант ---------- */

/* Селектор формы записи, взятый из разметки студента */
export function formSel(c) {
  if (c.html.q('#signup form')) return '#signup form';
  if (c.html.q('main form')) return 'main form';
  return 'form';
}

function containerRules(faq, form) {
  return [
    '@layer components {',
    '  /* Карточка вопроса – контейнер. Тип inline-size говорит:',
    '     инлайн-размер карточки задаёт сетка, а не содержимое,',
    '     поэтому его можно измерять и спрашивать о нём. Имя нужно,',
    '     чтобы запрос обращался именно к карточке: без имени он',
    '     попадёт в ближайший контейнер, каким бы он ни был. */',
    `  ${faq} details {`,
    '    container: card / inline-size;',
    '  }',
    '',
    '  /* Вопрос в тесной карточке набран основным кеглем */',
    `  ${faq} summary {`,
    '    font-size: var(--text-base);',
    '  }',
    '',
    '  /* Карточке хватило места – вопрос набран крупнее. Решение',
    '     принимает ширина карточки, а не ширина окна, поэтому на',
    '     узком экране, где карточка стоит одна в строке, кегль',
    '     крупнее, чем на широком, где карточки делят сетку. */',
    '  @container card (width >= 22rem) {',
    `    ${faq} summary {`,
    '      font-size: var(--text-md);',
    '    }',
    '',
    `    ${faq} details p {`,
    '      max-inline-size: 60ch;',
    '    }',
    '  }',
    '',
    '  /* Форма записи – второй контейнер со своим именем и своим',
    '     порогом: он не совпадает с порогом карточки, потому что',
    '     речь о другом содержимом */',
    `  ${form} {`,
    '    container: signup / inline-size;',
    '  }',
    '',
    '  /* Базовое состояние строки формы – подпись над полем:',
    '     в узком контейнере рядом они не помещаются */',
    `  ${form} p {`,
    '    display: grid;',
    '    gap: var(--space-3xs);',
    '  }',
    '',
    '  @container signup (width >= 30rem) {',
    '    /* Колонка подписей – доля инлайн-размера контейнера.',
    '       Единица cqi действует у потомков контейнера, но не',
    '       у самого контейнера: внутри него она сослалась бы',
    '       на контейнер снаружи. */',
    `    ${form} p {`,
    '      grid-template-columns: 30cqi 1fr;',
    '      align-items: center;',
    '      gap: var(--space-s);',
    '    }',
    '  }',
    '}'
  ].join('\n');
}

export { containerRules };

export default {
  title: 'Контейнерные запросы',
  files: ['html', 'css'],

  theory: `
<h2>Контейнерные запросы</h2>
<p class="lead">Медиазапрос знает только ширину окна. Но карточка товара, врезка с цитатой или строка формы живут не в окне, а в том блоке, куда их положили, и один и тот же компонент встречается в широкой колонке содержимого, в узкой боковой панели и в трёхколоночной сетке. Контейнерный запрос спрашивает о размере блока, внутри которого стоит элемент, и позволяет описать компонент один раз – так, что он подстраивается под место, а не под экран.</p>

<h3>Контейнер и его тип</h3>
<p>Спрашивать о размере можно не у любого элемента: браузер должен быть уверен, что размер контейнера не зависит от того, что внутри, иначе запрос и раскладка начнут влиять друг на друга. Поэтому контейнер объявляют явно свойством <code>container-type</code>.</p>
<table class="rubric">
  <caption>Значения <code>container-type</code></caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Что означает</th></tr>
  </thead>
  <tbody>
    <tr><td><code>normal</code></td><td>элемент контейнером размера не является</td></tr>
    <tr><td><code>inline-size</code></td><td>спрашивать можно о размере по инлайн-оси</td></tr>
    <tr><td><code>size</code></td><td>спрашивать можно об обеих осях</td></tr>
  </tbody>
</table>
<p>Почти всегда нужно <code>inline-size</code>: ширину блока задаёт раскладка снаружи, а высоту – содержимое изнутри. Значение <code>size</code> заставляет браузер считать заданным и блочный размер, и блок перестаёт расти под содержимое: пустой контейнер схлопывается, а текст из него вылезает. Это значение берут только там, где высота действительно задана извне.</p>

<h3>Имя контейнера</h3>
<p>Запрос без имени обращается к ближайшему контейнеру-предку, а в реальной разметке их легко оказывается несколько: карточка внутри сетки, сетка внутри раздела, раздел внутри каркаса страницы. Имя снимает эту неопределённость.</p>
<pre><code>.card {
  container-name: card;
  container-type: inline-size;
}

/* то же сокращённо */
.card { container: card / inline-size; }</code></pre>
<p>У контейнера может быть несколько имён, перечисленных через пробел, и тогда он отвечает на запросы к любому из них. Имя – не класс и не идентификатор: оно живёт в отдельном пространстве и видно только запросам.</p>

<h3>Запрос</h3>
<p>Директива <code>@container</code> вводит блок правил, который действует, когда названный контейнер удовлетворяет условию. Условия те же, что в медиазапросах, но относятся к контейнеру.</p>
<pre><code>@container card (width >= 22rem) {
  .card__title { font-size: var(--text-md); }
}

@container card (width >= 22rem) and (aspect-ratio > 1) { }</code></pre>
<p>Спрашивать можно о <code>width</code>, <code>height</code>, <code>inline-size</code>, <code>block-size</code>, <code>aspect-ratio</code> и <code>orientation</code>. Условие сравнивает размер области содержимого контейнера, то есть его внутренние отступы в ширину не входят.</p>
<p>Важная оговорка о том, как это читается. На узком экране карточки сетки стоят по одной в строке, и каждая получает всю ширину колонки содержимого – то есть карточка оказывается широкой. На широком экране те же карточки делят сетку на три колонки, и каждая становится узкой. Поэтому контейнерный запрос даёт результат, обратный привычному: чем уже окно, тем шире карточка. Это не ошибка, а точное описание места, в котором компонент стоит.</p>

<h3>Единицы контейнера</h3>
<p>Вместе с запросами появились единицы, считающие от размера контейнера, – прямой аналог <code>vw</code> и <code>vh</code>, но для блока, а не для окна.</p>
<table class="rubric">
  <caption>Единицы размера контейнера</caption>
  <thead>
    <tr><th scope="col">Единица</th><th scope="col">Процент от чего</th></tr>
  </thead>
  <tbody>
    <tr><td><code>cqi</code></td><td>инлайн-размера контейнера</td></tr>
    <tr><td><code>cqb</code></td><td>блочного размера контейнера</td></tr>
    <tr><td><code>cqw</code>, <code>cqh</code></td><td>ширины и высоты контейнера</td></tr>
    <tr><td><code>cqmin</code>, <code>cqmax</code></td><td>меньшего и большего из двух размеров</td></tr>
  </tbody>
</table>
<p>Запись <code>30cqi</code> означает «тридцать процентов инлайн-размера контейнера». В отличие от обычного процента, она не привязана к родителю элемента и работает на любой глубине вложенности, поэтому ею удобно задавать доли внутри компонента.</p>

<h3>Чего контейнер не может</h3>
<p>Два ограничения вытекают из одного правила: измерение не должно зависеть от своего результата.</p>
<ul class="parts">
  <li><code class="parts__tag">сам себя</code>Внутри запроса меняют оформление потомков контейнера, а не его собственный размер. Если <code>@container card</code> изменит карточке внутренние отступы, изменится и область содержимого, которую запрос измеряет, и условие начнёт переключаться само.</li>
  <li><code class="parts__tag">свои единицы</code>У самого контейнера его единицы не действуют: внутри правила для карточки <code>cqi</code> сошлётся на контейнер снаружи. Поэтому доли задают потомкам, а компонент, которому нужны собственные единицы, оборачивают внешним элементом-контейнером.</li>
</ul>
<p>Отсюда обычная структура компонента: внешний элемент объявлен контейнером и ничего не оформляет, а всё оформление лежит на внутреннем. Это та же причина, по которой карточку в сетке делают контейнером, а запросы пишут для её содержимого.</p>

<h3>Запросы по стилю</h3>
<p>Контейнер отвечает не только о размере. Запрос <code>style()</code> спрашивает о значении пользовательского свойства у предка, и это даёт вариант компонента без дополнительных классов.</p>
<pre><code>.card--compact { --density: compact; }

@container style(--density: compact) {
  .card__body { padding: var(--space-2xs); }
}</code></pre>
<p>Запросы по стилю не требуют объявлять <code>container-type</code>: любой элемент отвечает о своих пользовательских свойствах. Поддержка у них моложе, чем у запросов по размеру, поэтому их держат для улучшений, а не для основной раскладки.</p>

<h3>Медиазапрос или контейнерный запрос</h3>
<table class="rubric">
  <caption>Что чем решается</caption>
  <thead>
    <tr><th scope="col">Задача</th><th scope="col">Инструмент</th></tr>
  </thead>
  <tbody>
    <tr><td>каркас страницы, шапка, боковая колонка</td><td>медиазапрос</td></tr>
    <tr><td>поля и расстояния всей страницы</td><td>медиазапрос</td></tr>
    <tr><td>настройки посетителя и печать</td><td>медиазапрос</td></tr>
    <tr><td>компонент, который стоит в разных местах</td><td>контейнерный запрос</td></tr>
    <tr><td>число колонок в сетке карточек</td><td>гибкий размер дорожки</td></tr>
  </tbody>
</table>
<p>Правило отбора простое. Если ответ зависит от страницы целиком – это медиазапрос. Если от места, куда положили блок, – контейнерный. Если достаточно, чтобы блоки сами делили место, – ни тот ни другой, а <code>auto-fit</code> и гибкий базовый размер.</p>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>container-type: inline-size</code></td><td>право спрашивать об инлайн-размере блока</td></tr>
    <tr><td><code>container-name: card</code></td><td>имя, к которому обращается запрос</td></tr>
    <tr><td><code>container: card / inline-size</code></td><td>имя и тип одной записью</td></tr>
    <tr><td><code>@container card (width >= 22rem)</code></td><td>правила для контейнера не уже порога</td></tr>
    <tr><td><code>@container style(--density: compact)</code></td><td>правила по значению свойства у предка</td></tr>
    <tr><td><code>cqi</code>, <code>cqb</code>, <code>cqmin</code></td><td>размеры долей от размера контейнера</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Право на запрос – свойством <code>container-type: inline-size</code> у блока, чью ширину задаёт раскладка снаружи. Имя – свойством <code>container-name</code> или сокращением <code>container</code>, всегда, а не «когда понадобится». Оформление по месту – внутри <code>@container</code> и только потомкам контейнера. Доли внутри компонента – единицами <code>cqi</code> у потомков. Базовое состояние – обычным правилом, без запроса, чтобы компонент работал и в тесном месте. Каркас страницы – по-прежнему медиазапросом.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>запрос записан, а <code>container-type</code> у блока нет, и правила не действуют никогда;</li>
    <li>задано <code>container-type: size</code>, и контейнер перестал расти под содержимое;</li>
    <li>запрос без имени попал в ближайший контейнер, а не в тот, о котором речь;</li>
    <li>внутри запроса изменён размер самого контейнера, и условие переключается само;</li>
    <li>единицы <code>cqi</code> заданы самому контейнеру и считаются от контейнера снаружи;</li>
    <li>базового состояния нет, и в узком месте компонент остаётся без оформления;</li>
    <li>контейнерным запросом собран каркас страницы, который зависит от окна, а не от места;</li>
    <li>порог контейнера скопирован с порога медиазапроса, хотя речь о другом содержимом;</li>
    <li>контейнером объявлен элемент, чья ширина зависит от содержимого, и запрос стал неустойчивым.</li>
  </ul>
</div>
`,

  task: [
    'Объявите карточку частого вопроса и форму записи контейнерами с именами и опишите их содержимое контейнерными запросами.',
    'Во вкладке `style.css` объявите карточку частого вопроса контейнером: тип `inline-size` и имя. Основным кеглем наберите вопрос в тесной карточке обычным правилом, а крупным – внутри запроса `@container` с порогом `22rem` по ширине контейнера. Меняйте в запросе только потомков карточки: если изменить её собственные отступы, запрос начнёт переключаться сам. Форму записи объявите вторым контейнером с собственным именем и порогом `30rem`. Базовое состояние строки формы – подпись над полем; внутри запроса поставьте подпись рядом с полем, а ширину колонки подписей задайте в единицах `cqi`, то есть долей инлайн-размера контейнера. Проверки измеряют страницу при 480, 860 и 1280 пикселях: на узком окне карточка стоит одна в строке и потому широка, на широком – делит сетку и потому узка.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'cardContainer',
      label: 'Карточка вопроса объявлена контейнером: тип `inline-size` и имя',
      test: async c => {
        const m = await c.measure(1280);
        const card = firstCard(m);
        if (!card) return false;
        if (!/inline-size/.test(prop(m, card, 'container-type'))) return false;
        const name = prop(m, card, 'container-name');
        return Boolean(name) && name !== 'none';
      },
      where: c => cssLine(c, /container(-type|-name)?\s*:/i) ?? cssLine(c, /details/) ?? lastLine(c),
      hints: [
        'Спрашивать о размере можно не у любого элемента: браузер должен быть уверен, что размер контейнера не зависит от его содержимого. Поэтому контейнер объявляют явно.',
        'Задайте карточке `container-type: inline-size` – её ширину задаёт сетка снаружи, и измерять эту ширину безопасно. Имя задайте свойством `container-name` или сокращением `container`: запрос без имени обратится к ближайшему контейнеру-предку, а их на странице несколько. Значение `size` не берите – при нём карточка перестанет расти под содержимое.',
        'Образец: `#faq details { container: card / inline-size; }`'
      ]
    },
    {
      id: 'cardQuery',
      label: 'Вопрос набран крупнее в широкой карточке, и решение принимает запрос `@container`, а не ширина окна',
      test: async c => {
        const narrow = await c.measure(480);
        const wide = await c.measure(1280);

        const sNarrow = cardSummary(narrow);
        const sWide = cardSummary(wide);
        if (!sNarrow || !sWide) return false;

        /* На узком окне карточка стоит одна в строке и потому шире */
        const cardNarrow = contentWidth(narrow, firstCard(narrow));
        const cardWide = contentWidth(wide, firstCard(wide));
        if (!(cardNarrow > cardWide + 20)) return false;

        /* И вопрос в ней набран крупнее */
        const fNarrow = px(narrow.cs(sNarrow), 'font-size');
        const fWide = px(wide.cs(sWide), 'font-size');
        if (!(fNarrow >= fWide + 1)) return false;

        /* Кегль меняет именно контейнерный запрос */
        return queryRulesFor(c, sWide).some(r =>
          r.decls.some(d => /^font-size$/i.test(d.prop)));
      },
      where: c => cssLine(c, /@container/i) ?? cssLine(c, /summary/) ?? lastLine(c),
      hints: [
        'Один и тот же вопрос стоит и в карточке на всю ширину колонки, и в карточке шириной в треть сетки. Кегль, подобранный под широкую карточку, в узкой даёт переносы после каждого слова.',
        'Обычным правилом наберите вопрос основным кеглем, а внутри `@container card (width >= 22rem)` – крупным. Запрос сравнивает ширину области содержимого карточки, поэтому на узком окне, где карточка одна в строке, условие выполняется, а на широком, где карточек три, – нет. Проверка измеряет страницу при 480 и 1280 пикселях и сверяет, что кегль меняет правило из контейнерного запроса.',
        'Образец: `#faq summary { font-size: var(--text-base); }` и `@container card (width >= 22rem) { #faq summary { font-size: var(--text-md); } }`'
      ]
    },
    {
      id: 'formContainer',
      label: 'Форма записи – отдельный контейнер со своим именем: в тесной подпись над полем, в просторной рядом с ним',
      test: async c => {
        const narrow = await c.measure(480);
        const wide = await c.measure(1280);

        const form = formOf(wide);
        const rowNarrow = formRow(narrow);
        const rowWide = formRow(wide);
        if (!form || !rowNarrow || !rowWide) return false;

        /* Форма – контейнер со своим именем */
        if (!/inline-size/.test(prop(wide, form, 'container-type'))) return false;
        const name = prop(wide, form, 'container-name');
        if (!name || name === 'none') return false;

        /* Имя не совпадает с именем карточки */
        const card = firstCard(wide);
        if (card && prop(wide, card, 'container-name') === name) return false;

        /* В тесной форме подпись над полем, в просторной – рядом */
        if (!stackedPair(rowNarrow.label, rowNarrow.field)) return false;
        if (!sideBySide(rowWide.label, rowWide.field)) return false;

        /* Строку задаёт контейнерный запрос */
        return queryRulesFor(c, rowWide.row).length > 0;
      },
      where: c => cssLine(c, /@container\s+signup|container\s*:\s*signup/i) ??
        cssLine(c, /@container/i) ?? cssLine(c, /\bform\b/) ?? lastLine(c),
      hints: [
        'Форма записи занимает всю ширину страницы, и подпись над полем оставляет справа пустое место. В узком же месте подпись рядом с полем не оставляет полю ширины.',
        'Объявите форму контейнером с собственным именем – не тем же, что у карточки, иначе один запрос попадёт в оба контейнера. Базовым правилом поставьте подпись над полем, а внутри `@container` с порогом `30rem` – рядом с ним. Проверка измеряет страницу при 480 и 1280 пикселях и смотрит, что строку задаёт правило из контейнерного запроса.',
        'Образец: `#signup form { container: signup / inline-size; }`, базовое `#signup form p { display: grid; gap: var(--space-3xs); }` и `@container signup (width >= 30rem) { #signup form p { grid-template-columns: 30cqi 1fr; align-items: center; gap: var(--space-s); } }`'
      ]
    },
    {
      id: 'cqUnits',
      label: 'Ширина колонки подписей задана в единицах контейнера и остаётся его долей на любой ширине',
      test: async c => {
        if (!cqDecls(c).length) return false;

        const a = await c.measure(860);
        const b = await c.measure(1280);
        const rowA = formRow(a);
        const rowB = formRow(b);
        const formA = formOf(a);
        const formB = formOf(b);
        if (!rowA || !rowB || !formA || !formB) return false;

        /* Замеры сняты в состоянии «подпись рядом с полем» */
        if (!sideBySide(rowA.label, rowA.field)) return false;
        if (!sideBySide(rowB.label, rowB.field)) return false;

        const wA = contentWidth(a, formA);
        const wB = contentWidth(b, formB);
        if (!(wB > wA + 40)) return false;

        const rA = rowA.label.getBoundingClientRect().width / wA;
        const rB = rowB.label.getBoundingClientRect().width / wB;

        /* Доля сохранилась: размер в rem дал бы разные доли */
        return rA > 0.12 && rA < 0.6 && Math.abs(rA - rB) <= 0.02;
      },
      where: c => cssLine(c, /\d\s*cq[iwbh]/i) ?? cssLine(c, /grid-template-columns/) ?? lastLine(c),
      hints: [
        'Колонка подписей шириной в несколько `rem` на широкой форме выглядит узкой полоской, а на форме поуже отнимает у поля половину места. Доля от ширины контейнера ведёт себя одинаково в обоих случаях.',
        'Задайте первой дорожке сетки размер в `cqi` – процент инлайн-размера контейнера. Единица действует у потомков контейнера, но не у самого контейнера: внутри правила для формы она сослалась бы на контейнер снаружи. Проверка измеряет форму при 860 и 1280 пикселях и сравнивает долю, которую занимает подпись: у размера в `rem` она разная, у размера в `cqi` – одна и та же.',
        'Образец: `@container signup (width >= 30rem) { #signup form p { grid-template-columns: 30cqi 1fr; } }`'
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
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules());
    }
    return { html, css: stackCss(css, containerRules(faqSel(c), formSel(c))) };
  },

  quiz: [
    {
      q: 'О чём спрашивает контейнерный запрос?',
      options: [
        'О размере блока вокруг элемента',
        'О размере окна браузера целиком',
        'О размере самого элемента в потоке',
        'О размере области прокрутки страницы'
      ],
      correct: 0,
      explain: 'Поэтому компонент описывают один раз, и он подстраивается под место, а не под экран: в широкой колонке и в узкой врезке он получит разное оформление.'
    },
    {
      q: 'Почему контейнером объявляют блок, а не берут любой?',
      options: [
        'Его размер не зависит от содержимого',
        'Иначе запрос замедляет отрисовку страницы',
        'Иначе имя контейнера не попадёт в каскад',
        'Браузер ограничивает их число на странице'
      ],
      correct: 0,
      explain: 'Иначе измерение зависело бы от своего результата. Значение `inline-size` сообщает браузеру, что ширину блока задаёт раскладка снаружи.'
    },
    {
      q: 'Что происходит при `container-type: size`?',
      options: [
        'Блок не растёт под содержимое',
        'Блок теряет заданное ему имя',
        'Блок перестаёт отвечать на запросы',
        'Блок меняет направление главной оси'
      ],
      correct: 0,
      explain: 'Браузер считает заданными оба размера, поэтому пустой контейнер схлопывается, а текст из него вылезает. Это значение берут там, где высота задана извне.'
    },
    {
      q: 'Почему на узком экране карточка сетки оказывается широкой?',
      options: [
        'Она стоит одна в строке и берёт всю колонку',
        'Браузер увеличивает её при малой ширине окна',
        'Её ширину задаёт содержимое, а не сетка',
        'Медиазапрос отменяет число колонок сетки'
      ],
      correct: 0,
      explain: 'На широком экране те же карточки делят сетку на три колонки и становятся узкими. Поэтому контейнерный запрос даёт результат, обратный привычному.'
    },
    {
      q: 'Где не действует единица `cqi`?',
      options: [
        'В правиле для самого контейнера',
        'В правиле для потомка контейнера',
        'Внутри блока `@container`',
        'В значении пользовательского свойства'
      ],
      correct: 0,
      explain: 'Там она сошлётся на контейнер снаружи. Поэтому доли задают потомкам, а компоненту со своими единицами добавляют внешний элемент-контейнер.'
    }
  ],

  passScore: 0.8
};
