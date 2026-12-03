/* ==================================================================
   Шаг css-14 · Flexbox: оси и выравнивание
   Модуль «CSS: раскладка и интерфейс», первый шаг блока «Раскладка».
   Продолжает оба файла шага css-13 (starter: previous для HTML и CSS).

   Что делает студент:
   – превращает шапку во флекс-строку: заголовок и навигация стоят
     на одной строке, навигация прижата к концу строки, элементы
     выровнены по центру поперечной оси;
   – задаёт строку меню флекс-контейнером и расстояние между
     пунктами – промежутком gap, а не внешними отступами;
   – разворачивает главную ось в колонку у рисунка с подписью
     и убирает прежний внешний отступ подписи: gap не заменяет
     отступы, а складывается с ними;
   – оставляет рисунку его пропорции и растягивает подпись
     на всю ширину рисунка через выравнивание поперечной оси.

   Проверки читают вычисленные стили и итог в окне измерения:
   на одной ли строке стоят заголовок и навигация, у какого края
   строки стоит навигация, чему равен фактический зазор между
   пунктами меню, совпадает ли он с объявленным gap, остался ли
   у подписи внешний отступ, какой ширины подпись и рисунок.

   Проверка шапки измеряет страницу дважды: при письме слева
   направо и при dir="rtl" (c.measure(1280, { dir: 'rtl' })).
   Главная ось строки идёт по направлению письма, поэтому
   флекс-раскладка переносит навигацию к началу строки сама,
   а решение через float: right или position: absolute
   в правом измерении требование не выполняет.

   Правильный вариант дописывает правила шага; разметку он
   не меняет, кроме подключения таблицы стилей.
   ================================================================== */

import { diagnoseCss } from '../../js/cssvalidator.js';
import { linked, syntax, cssLine, lastLine, addToHead, STYLE_LINK } from './shared.js';
import { STEP13_CSS, pageSels, stackCss } from './stylesheet.js';

/* ---------- Измерение ---------- */

/* Вычисленное значение свойства в пикселях */
const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

/* Отображение элемента: flex или inline-flex */
const isFlex = (m, el) => /(^|\s)(inline-)?flex$/.test((m.cs(el).display || '').trim());

/* Границы области содержимого элемента: без рамки и внутренних отступов */
function contentBox(m, el) {
  const r = el.getBoundingClientRect();
  const cs = m.cs(el);
  return {
    left: r.left + px(cs, 'border-left-width') + px(cs, 'padding-left'),
    right: r.right - px(cs, 'border-right-width') - px(cs, 'padding-right'),
    top: r.top + px(cs, 'border-top-width') + px(cs, 'padding-top'),
    bottom: r.bottom - px(cs, 'border-bottom-width') - px(cs, 'padding-bottom')
  };
}

/* Дети, которые участвуют в раскладке контейнера: у вынесенных
   из потока элементов своя раскладка, и флекс-элементами они
   не становятся */
function layoutChildren(m, el) {
  return [...el.children].filter(ch => {
    const pos = (m.cs(ch).position || '').trim();
    if (pos === 'absolute' || pos === 'fixed') return false;
    return ch.getBoundingClientRect().height > 0;
  });
}

/* Выравнивание элемента по поперечной оси: своё значение
   align-self, а при auto – значение align-items контейнера */
function crossAlign(m, el) {
  const own = (m.cs(el).alignSelf || '').trim();
  if (own && own !== 'auto') return own;
  const parent = el.parentElement;
  return parent ? (m.cs(parent).alignItems || '').trim() : '';
}

const CENTER = /^(center|safe center|unsafe center)$/;

/* Шапка страницы и её части */
const headerOf = m => m.q('header');
const navOf = m => m.q('header nav') || m.q('nav');
const navList = m => { const nav = navOf(m); return nav ? nav.querySelector('ul, ol') : null; };
const navItems = m => { const list = navList(m); return list ? [...list.children] : []; };

/* Рисунок с подписью и его части */
const figureOf = m => {
  /* Сначала рисунок основной части, затем любой на странице: в модуле HTML
     figure размечали до появления main, и в main он попал не у всех */
  const all = [...m.qa('main figure'), ...m.qa('figure')];
  return all.find(f => f.querySelector('figcaption')) || all[0] || null;
};
const captionOf = m => figureOf(m)?.querySelector('figcaption') || null;
const imageOf = m => figureOf(m)?.querySelector('img, video, picture, iframe, svg') || null;

/* Прямоугольник текста внутри элемента: решение засчитывается по
   положению самих букв, а не по приёму, которым оно получено */
function textBox(m, el) {
  const node = [...el.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
  if (!node) return null;
  const range = m.doc.createRange();
  range.selectNodeContents(node);
  const r = range.getBoundingClientRect();
  return r.height ? r : null;
}

/* ---------- Правильный вариант ---------- */

function flexRules(sels) {
  return [
    '@layer components {',
    '  /* Шапка – флекс-строка: контейнер раскладывает детей по главной',
    '     оси, а главная ось строки идёт по направлению письма, а не',
    '     слева направо. Поэтому при dir="rtl" навигация переходит',
    '     к началу строки сама, без отдельного правила. */',
    '  header {',
    '    display: flex;',
    '    align-items: center;',
    '    justify-content: space-between;',
    '    gap: var(--space-m);',
    '  }',
    '',
    '  /* Расстояние между пунктами задаёт промежуток контейнера.',
    '     По поперечной оси пункты растянуты: это поведение',
    '     по умолчанию, и отдельного правила оно не требует. */',
    `  ${sels.listSel} {`,
    '    display: flex;',
    '    gap: var(--space-xs);',
    '  }',
    '',
    '  /* Пункт больше не строчно-блочный: раскладкой строки занят',
    '     контейнер, а пункт – его элемент. Промежутки разметки',
    '     во флекс-контейнере не учитываются. */',
    `  ${sels.itemSel} {`,
    '    display: flex;',
    '  }',
    '',
    '  /* Флекс-элемент сам может быть флекс-контейнером: ссылка',
    '     центрирует свой текст по обеим осям */',
    `  ${sels.linkSel} {`,
    '    display: flex;',
    '    align-items: center;',
    '  }',
    '',
    '  /* Рисунок и подпись – колонка: главная ось развёрнута, и',
    '     расстояние между ними задаёт тот же gap. Прежний внешний',
    '     отступ подписи убран: промежуток не заменяет отступы,',
    '     а складывается с ними. */',
    '  figure {',
    '    display: flex;',
    '    flex-direction: column;',
    '    gap: var(--space-2xs);',
    '    align-items: start;',
    '  }',
    '',
    '  /* Общее правило – не растягивать содержимое, чтобы рисунок',
    '     сохранил пропорции; исключение для подписи задано ей самой */',
    '  figcaption {',
    '    align-self: stretch;',
    '    margin-block-start: 0;',
    '  }',
    '}'
  ].join('\n');
}

export { flexRules };

export default {
  title: 'Flexbox: оси и выравнивание',
  files: ['html', 'css'],

  theory: `
<h2>Flexbox: оси и выравнивание</h2>
<p class="lead">До этого шага раскладкой страницы занимался нормальный поток: блоки шли сверху вниз, строчные элементы – по строке. Поток хорошо укладывает текст и плохо – интерфейс: в нём нельзя поставить два блока рядом, выровнять их по центру по вертикали и распределить между ними свободное место. Flexbox – первый механизм раскладки, который это умеет. Он работает с одной осью и отвечает на вопрос «как разложить детей вдоль строки или вдоль колонки».</p>

<h3>Контейнер и элементы</h3>
<p>Раскладку включает родитель. Значение <code>display: flex</code> делает элемент флекс-контейнером, а его прямые потомки становятся флекс-элементами. Внучатые элементы раскладку не наследуют: они живут внутри своих родителей по обычным правилам.</p>
<pre><code>header {
  display: flex;        /* блочный контейнер */
}

.badge {
  display: inline-flex; /* строчный снаружи, флекс внутри */
}</code></pre>
<p>Значение <code>inline-flex</code> отличается от <code>flex</code> только поведением самого контейнера: снаружи он остаётся в строке, как слово, внутри раскладывает детей так же.</p>
<p>Внутри флекс-контейнера меняются привычные правила, и это стоит знать заранее.</p>
<ul class="parts">
  <li><code class="parts__tag">поток</code>Флекс-элемент перестаёт быть строчным или блочным: значения <code>display: inline</code> и <code>inline-block</code> у него приводятся к блочным. Поэтому пункту меню больше не нужно <code>inline-block</code>, которым строка собиралась в прошлом модуле.</li>
  <li><code class="parts__tag">пробелы</code>Промежутки между элементами разметки во флекс-контейнере не учитываются. Исчезает и щель между строчно-блочными элементами, из-за которой раньше приходилось возиться с переводами строк в разметке.</li>
  <li><code class="parts__tag">отступы</code>Внешние отступы флекс-элементов не слипаются: соседние <code>margin-block</code> складываются, а не схлопываются в один.</li>
  <li><code class="parts__tag">обтекание</code>Свойство <code>float</code> на флекс-элемент не действует, а <code>vertical-align</code> не действует на его содержимое. Оба приёма раскладки заменяются выравниванием контейнера.</li>
</ul>

<h3>Две оси</h3>
<p>У контейнера есть главная ось, вдоль которой стоят элементы, и поперечная, перпендикулярная ей. Направление главной оси задаёт <code>flex-direction</code>.</p>
<table class="rubric">
  <caption>Значения <code>flex-direction</code></caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Главная ось</th></tr>
  </thead>
  <tbody>
    <tr><td><code>row</code></td><td>по направлению строки, значение по умолчанию</td></tr>
    <tr><td><code>row-reverse</code></td><td>по строке, в обратном порядке</td></tr>
    <tr><td><code>column</code></td><td>по блочной оси, сверху вниз</td></tr>
    <tr><td><code>column-reverse</code></td><td>по блочной оси, снизу вверх</td></tr>
  </tbody>
</table>
<p>Главная ось строки идёт по направлению письма, а не слева направо. При <code>dir="rtl"</code> ось <code>row</code> идёт справа налево, и вся раскладка переворачивается сама. Поэтому у флексбокса нет свойств со словами <code>left</code> и <code>right</code>: он с самого начала устроен логически, как свойства <code>margin-inline</code> и <code>padding-block</code> из шага про блочную модель.</p>
<p>Отсюда и названия границ: <code>start</code> – начало оси, <code>end</code> – её конец. Старые ключевые слова <code>flex-start</code> и <code>flex-end</code> означают то же самое и остаются в силе.</p>

<h3>Выравнивание по главной оси</h3>
<p>Свойство <code>justify-content</code> распределяет вдоль главной оси свободное место – то, что осталось от контейнера после размеров самих элементов.</p>
<pre><code>.toolbar { justify-content: start; }         /* всё к началу оси */
.toolbar { justify-content: center; }        /* всё по центру */
.toolbar { justify-content: space-between; } /* по краям, зазоры равны */
.toolbar { justify-content: space-around; }  /* у краёв зазор вдвое меньше */
.toolbar { justify-content: space-evenly; }  /* все зазоры равны */</code></pre>
<p>Значение <code>space-between</code> – самое частое в шапке: первый элемент встаёт у начала строки, последний у её конца, а всё лишнее место уходит между ними. Если свободного места нет, все пять значений дают одно и то же: распределять нечего.</p>
<p>Тот же результат для одного элемента даёт внешний отступ со значением <code>auto</code>: он забирает всё свободное место на себя. Приём удобен, когда прижать к концу строки нужно не все элементы, а один.</p>
<pre><code>.menu__item--signup {
  margin-inline-start: auto;   /* этот пункт – к концу строки */
}</code></pre>

<h3>Выравнивание по поперечной оси</h3>
<p>Свойство <code>align-items</code> выравнивает элементы по поперечной оси, а <code>align-self</code> задаёт исключение одному элементу. Общее правило у контейнера, исключение – у элемента: это основной способ описывать выравнивание так, чтобы правил не становилось больше, чем нужно.</p>
<table class="rubric">
  <caption>Значения <code>align-items</code> и <code>align-self</code></caption>
  <thead>
    <tr><th scope="col">Значение</th><th scope="col">Что делает</th></tr>
  </thead>
  <tbody>
    <tr><td><code>stretch</code></td><td>растягивает на всю поперечную сторону, значение по умолчанию</td></tr>
    <tr><td><code>start</code>, <code>end</code></td><td>прижимает к началу или концу поперечной оси</td></tr>
    <tr><td><code>center</code></td><td>ставит по центру поперечной оси</td></tr>
    <tr><td><code>baseline</code></td><td>выравнивает по базовой линии первой строки текста</td></tr>
  </tbody>
</table>
<p>Вертикальное центрирование – то, ради чего флексбокс чаще всего и включают: <code>display: flex</code> и <code>align-items: center</code> выравнивают по центру блоки разной высоты, чего нормальный поток не позволял вовсе. Значение <code>baseline</code> нужно там, где рядом стоит текст разного кегля: по центру такие надписи выглядят сдвинутыми, по базовой линии – стоящими на одной строке.</p>
<p>Значение по умолчанию <code>stretch</code> тоже полезно помнить. Оно растягивает элемент по поперечной оси, и у замещаемого содержимого – изображения, видео – от этого искажаются пропорции. В колонке, где рядом стоят рисунок и подпись, общее правило поэтому задают как <code>align-items: start</code>, а подписи, которой нужна вся ширина, разрешают растянуться через <code>align-self: stretch</code>.</p>

<h3>Промежутки</h3>
<p>Расстояние между элементами задаёт свойство <code>gap</code>. Оно ставит промежуток только между элементами и ничего не добавляет по краям контейнера.</p>
<pre><code>.menu__list {
  display: flex;
  gap: 0.75rem;            /* по обеим осям */
}

.cards {
  display: flex;
  gap: 1.5rem 0.75rem;     /* между строками и между колонками */
}</code></pre>
<p>Отдельные значения есть и по осям: <code>row-gap</code> и <code>column-gap</code>. До <code>gap</code> расстояние между соседями задавали внешними отступами, и у этого приёма два изъяна: отступ попадает и на крайний элемент, и его приходится снимать отдельным правилом, а при переносе элементов отступ не совпадает с расстоянием между строками.</p>
<p>Важно, что <code>gap</code> внешние отступы не отменяет: заданный ранее <code>margin</code> складывается с промежутком, и расстояние получается больше объявленного. Поэтому вместе с переходом на <code>gap</code> прежние отступы соседей убирают.</p>

<h3>Выравнивание строк</h3>
<p>Свойство <code>align-content</code> распределяет по поперечной оси строки флекс-контейнера, а не отдельные элементы. Пока элементы стоят в одну строку, оно ничего не меняет; в работу оно вступает вместе с переносом, о котором речь в следующем шаге.</p>
<p>Коротко записать выравнивание по обеим осям позволяют <code>place-items</code> и <code>place-content</code>: сначала значение для поперечной оси, затем для главной.</p>
<pre><code>.cover {
  display: flex;
  place-items: center;     /* align-items и justify-items */
}</code></pre>

<h3>Порядок и доступность</h3>
<p>Свойства <code>row-reverse</code>, <code>column-reverse</code> и <code>order</code> меняют порядок, в котором элементы выводятся на экран. Порядок обхода с клавиатуры и порядок чтения программой чтения с экрана они не меняют: те идут по разметке.</p>
<p>Отсюда правило: визуальный порядок не должен расходиться с порядком в разметке. Если на экране кнопка «Отправить» стоит перед «Отмена», а в разметке наоборот, фокус пойдёт вразрез с тем, что видит человек. Поэтому <code>order</code> оставляют для случаев, когда разметку изменить нельзя, а правильный порядок задают в самой разметке.</p>

<table class="rubric">
  <caption>Свойства шага</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>display: flex</code></td><td>флекс-раскладку у контейнера</td></tr>
    <tr><td><code>flex-direction</code></td><td>направление главной оси</td></tr>
    <tr><td><code>justify-content</code></td><td>распределение свободного места по главной оси</td></tr>
    <tr><td><code>align-items</code></td><td>выравнивание элементов по поперечной оси</td></tr>
    <tr><td><code>align-self</code></td><td>исключение из выравнивания для одного элемента</td></tr>
    <tr><td><code>gap</code>, <code>row-gap</code>, <code>column-gap</code></td><td>промежутки между элементами</td></tr>
    <tr><td><code>margin-inline-start: auto</code></td><td>свободное место перед одним элементом</td></tr>
    <tr><td><code>order</code></td><td>порядок вывода на экран, но не порядок чтения</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Раскладку – родителю: <code>display: flex</code> у контейнера, а не у детей. Расстояние между элементами – свойством <code>gap</code> из шкалы интервалов, а не внешними отступами соседей, и прежние отступы при переходе на <code>gap</code> убирают. Сторону – логическими словами <code>start</code> и <code>end</code>, а не <code>left</code> и <code>right</code>. Общее выравнивание – контейнеру через <code>align-items</code>, исключение – элементу через <code>align-self</code>. Прижать к концу строки один элемент – внешним отступом <code>auto</code>, все остальные – свойством <code>justify-content</code>. Правильный порядок чтения – в разметке, а не свойством <code>order</code>.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li><code>display: flex</code> задано самим элементам вместо их общего родителя;</li>
    <li>расстояние между элементами набрано внешними отступами, и у крайнего элемента отступ приходится снимать отдельным правилом;</li>
    <li>вместе с <code>gap</code> оставлены прежние отступы соседей, и расстояние вышло вдвое больше объявленного;</li>
    <li>сторона задана словами <code>left</code> и <code>right</code>, и при письме справа налево раскладка не переворачивается;</li>
    <li>для одного исключения переписано правило всего контейнера вместо <code>align-self</code> у элемента;</li>
    <li>изображение оставлено с растяжением по умолчанию, и его пропорции искажены;</li>
    <li>текст разного кегля выровнен по центру там, где нужна базовая линия;</li>
    <li>порядок элементов на экране задан свойством <code>order</code> и расходится с порядком обхода с клавиатуры;</li>
    <li>флекс-контейнером сделана вся основная часть страницы, хотя абзацы и заголовки хорошо укладывает нормальный поток.</li>
  </ul>
</div>
`,

  task: [
    'Соберите шапку на Flexbox: заголовок и навигация на одной строке, навигация у конца строки, пункты меню с промежутками `gap`. Рисунок с подписью разложите в колонку.',
    'Во вкладке `style.css` задайте шапке флекс-раскладку: заголовок и навигация должны стоять на одной строке, навигация – у конца строки (свойством `justify-content` или внешним отступом `auto`), а оба элемента – по центру поперечной оси. Сторону задайте логически: проверка измеряет страницу и при `dir="rtl"`, и решение через `float` или `position` в правом измерении не пройдёт. Списку меню задайте флекс-раскладку, а расстояние между пунктами – свойством `gap` со значением из шкалы интервалов; внешние отступы пунктов при этом снимите, иначе они сложатся с промежутком. Рисунку с подписью разверните главную ось в колонку и задайте `gap`, а прежний внешний отступ подписи уберите. Выравнивание по поперечной оси задайте так, чтобы рисунок сохранил пропорции, а подпись заняла всю его ширину.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'headerRow',
      label: 'Шапка – флекс-строка: заголовок и навигация стоят рядом и выровнены по центру поперечной оси',
      test: async c => {
        const m = await c.measure(1280);
        const header = headerOf(m);
        const nav = navOf(m);
        const h1 = m.q('header h1') || m.q('h1');
        if (!header || !nav || !h1 || !header.contains(nav) || !header.contains(h1)) return false;
        if (!isFlex(m, header)) return false;
        const items = layoutChildren(m, header);
        if (!items.includes(nav) || !items.includes(h1)) return false;

        /* Одна строка: прямоугольники перекрываются по блочной оси */
        const rh = h1.getBoundingClientRect();
        const rn = nav.getBoundingClientRect();
        if (rn.top > rh.bottom - 4 || rh.top > rn.bottom - 4) return false;
        if (rh.right > rn.left + 1) return false;

        /* Выравнивание по центру поперечной оси у обоих элементов */
        if (!CENTER.test(crossAlign(m, h1)) || !CENTER.test(crossAlign(m, nav))) return false;

        /* Навигация у конца строки: свободное место отдано ей */
        if (contentBox(m, header).right - rn.right > 8) return false;

        /* Главная ось идёт по направлению письма */
        const rtl = await c.measure(1280, { dir: 'rtl' });
        const nav2 = navOf(rtl);
        if (!nav2) return false;
        return nav2.getBoundingClientRect().left - contentBox(rtl, headerOf(rtl)).left <= 8;
      },
      where: c => cssLine(c, /\bheader\b/) ?? cssLine(c, /display\s*:\s*flex/i) ?? lastLine(c),
      hints: [
        'В нормальном потоке заголовок и навигация – блочные элементы, поэтому каждый занимает свою строку, и поставить их рядом, да ещё выровнять по центру по вертикали, поток не позволяет. Раскладку такого рода включает родитель.',
        'Задайте шапке `display: flex`. Элементы встанут вдоль главной оси, то есть по строке. Выравнивание по поперечной оси задайте свойством `align-items`, а навигацию прижмите к концу строки: либо `justify-content: space-between` у шапки, либо `margin-inline-start: auto` у навигации. Сторону задавайте логически – главная ось идёт по направлению письма, и проверка измеряет страницу ещё и при `dir="rtl"`.',
        'Образец: `header { display: flex; align-items: center; justify-content: space-between; gap: var(--space-m); }`'
      ]
    },
    {
      id: 'menuGap',
      label: 'Пункты меню стоят в строку, и расстояние между ними задано промежутком `gap`',
      test: async c => {
        const m = await c.measure(1280);
        const list = navList(m);
        if (!list || !isFlex(m, list)) return false;
        const items = navItems(m).filter(el => el.getBoundingClientRect().height > 0);
        if (items.length < 2) return false;

        const gap = px(m.cs(list), 'column-gap');
        if (gap < 4) return false;

        const rects = items.map(el => el.getBoundingClientRect());
        if (!rects.every(r => Math.abs(r.top - rects[0].top) <= 3)) return false;

        /* Фактический зазор равен объявленному: прежние внешние
           отступы пунктов не складываются с промежутком */
        for (let i = 1; i < rects.length; i++) {
          if (Math.abs((rects[i].left - rects[i - 1].right) - gap) > 1.5) return false;
        }
        return items.every(el => {
          const cs = m.cs(el);
          return px(cs, 'margin-left') === 0 && px(cs, 'margin-right') === 0;
        });
      },
      where: c => cssLine(c, /\bgap\s*:/i) ?? cssLine(c, /\.menu__list|nav\s+ul/i) ?? lastLine(c),
      hints: [
        'Раньше пункты собирались в строку значением `inline-block`, и расстояние между ними держалось на внутренних отступах ссылки и на пробелах разметки. У флекс-контейнера для этого есть отдельное свойство, и пробелы разметки он не учитывает вовсе.',
        'Задайте списку меню `display: flex` и `gap` со значением из шкалы интервалов. Внешние отступы у пунктов снимите: промежуток не заменяет отступы, а складывается с ними, и расстояние выйдет больше объявленного. Проверка сравнивает измеренный зазор между пунктами с объявленным `gap`.',
        'Образец: `.menu__list { display: flex; gap: var(--space-xs); }` и, если у пунктов остались внешние отступы, `.menu__item { margin: 0; }`'
      ]
    },
    {
      id: 'figureColumn',
      label: 'Рисунок и подпись разложены в колонку, и расстояние между ними задано промежутком',
      test: async c => {
        const m = await c.measure(1280);
        const fig = figureOf(m);
        const cap = captionOf(m);
        const img = imageOf(m);
        if (!fig || !cap || !img || !isFlex(m, fig)) return false;
        if (!/column/.test((m.cs(fig).flexDirection || '').trim())) return false;

        const gap = px(m.cs(fig), 'row-gap');
        if (gap < 2) return false;

        if (px(m.cs(cap), 'margin-top') !== 0) return false;

        const ri = img.getBoundingClientRect();
        const rc = cap.getBoundingClientRect();
        if (rc.top < ri.bottom - 1) return false;
        return Math.abs((rc.top - ri.bottom) - gap) <= 1.5;
      },
      where: c => cssLine(c, /\bfigure\b/) ?? cssLine(c, /flex-direction/i) ?? lastLine(c),
      hints: [
        'Главная ось не обязана идти по строке. Если развернуть её в колонку, флекс-раскладка начнёт управлять расстоянием и по вертикали, и прежний внешний отступ подписи становится лишним.',
        'Задайте рисунку `display: flex`, `flex-direction: column` и `gap` из шкалы интервалов, а внешний отступ подписи обнулите: он сложится с промежутком. Проверка сравнивает измеренное расстояние от нижнего края рисунка до верхнего края подписи с объявленным `row-gap`.',
        'Образец: `figure { display: flex; flex-direction: column; gap: var(--space-2xs); }` и `figcaption { margin-block-start: 0; }`'
      ]
    },
    {
      id: 'figureAlign',
      label: 'Рисунок сохранил пропорции, а подпись заняла всю его ширину',
      test: async c => {
        const m = await c.measure(1280);
        const fig = figureOf(m);
        const cap = captionOf(m);
        const img = imageOf(m);
        if (!fig || !cap || !img) return false;

        /* Растяжение по поперечной оси искажает пропорции
           замещаемого содержимого: сверяем с размерами разметки */
        const w = Number(img.getAttribute('width'));
        const h = Number(img.getAttribute('height'));
        const r = img.getBoundingClientRect();
        if (w && h && r.height > 0 && Math.abs(r.width / r.height - w / h) > 0.05) return false;

        /* Подпись – исключение: ей нужна вся ширина рисунка */
        const rc = cap.getBoundingClientRect();
        if (Math.abs(rc.width - r.width) > 2) return false;
        const text = textBox(m, cap);
        return Boolean(text) && text.width <= rc.width + 1;
      },
      where: c => cssLine(c, /align-self|align-items/i) ?? cssLine(c, /figcaption/) ?? lastLine(c),
      hints: [
        'По поперечной оси флекс-элементы по умолчанию растягиваются. Подписи это на пользу – она занимает всю ширину карточки, – а рисунку вредит: у замещаемого содержимого от растяжения искажаются пропорции.',
        'Задайте общее правило так, чтобы содержимое не растягивалось, а для подписи сделайте исключение: `align-items: start` у рисунка и `align-self: stretch` у подписи. Проверка сверяет отношение сторон рисунка с размерами из разметки и ширину подписи с шириной рисунка.',
        'Образец: `figure { align-items: start; }` и `figcaption { align-self: stretch; }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) css = STEP13_CSS(title, sels);
    return { html, css: stackCss(css, flexRules(sels)) };
  },

  quiz: [
    {
      q: 'Какой элемент получает объявление `display: flex`?',
      options: [
        'Родитель раскладываемых элементов',
        'Каждый из раскладываемых элементов',
        'Родитель и его прямые потомки',
        'Ближайший блочный предок страницы'
      ],
      correct: 0,
      explain: 'Раскладку включает контейнер, и флекс-элементами становятся только его прямые потомки. Внучатые элементы раскладку не наследуют.'
    },
    {
      q: 'Куда идёт главная ось при `flex-direction: row` и `dir="rtl"`?',
      options: [
        'Справа налево',
        'Слева направо',
        'Сверху вниз',
        'По порядку разметки'
      ],
      correct: 0,
      explain: 'Главная ось строки совпадает с направлением письма, поэтому вся раскладка переворачивается сама. Именно поэтому у флексбокса нет свойств со словами `left` и `right`.'
    },
    {
      q: 'Что произойдёт, если к `gap` добавить внешние отступы соседей?',
      options: [
        'Расстояние станет больше объявленного',
        'Промежуток отменит внешние отступы',
        'Внешние отступы отменят промежуток',
        'Браузер возьмёт большее из значений'
      ],
      correct: 0,
      explain: 'Промежуток и внешние отступы складываются. Поэтому при переходе на `gap` прежние отступы соседей убирают, иначе расстояние окажется вдвое больше.'
    },
    {
      q: 'Чем `align-self` отличается от `align-items`?',
      options: [
        'Задаёт выравнивание одному элементу',
        'Задаёт выравнивание по главной оси',
        'Выравнивает строки контейнера целиком',
        'Действует только при переносе элементов'
      ],
      correct: 0,
      explain: 'Свойство `align-items` задаёт общее правило контейнеру, а `align-self` – исключение отдельному элементу. Так описывают выравнивание, не переписывая правило целиком.'
    },
    {
      q: 'Что меняет свойство `order` у флекс-элемента?',
      options: [
        'Только порядок вывода на экран',
        'Порядок вывода и порядок обхода',
        'Порядок элементов в дереве документа',
        'Порядок чтения программой чтения с экрана'
      ],
      correct: 0,
      explain: 'Обход с клавиатуры и чтение с экрана идут по разметке, поэтому визуальный порядок начинает расходиться с порядком фокуса. Правильный порядок задают в самой разметке.'
    }
  ],

  passScore: 0.8
};
