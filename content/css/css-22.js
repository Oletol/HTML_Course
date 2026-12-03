/* ==================================================================
   Шаг css-22 · Адаптивные изображения
   Модуль «CSS: раскладка и интерфейс», последний шаг блока
   «Адаптивность». Продолжает оба файла шага css-21
   (starter: previous для HTML и CSS).

   Что делает студент:
   – заменяет одиночное изображение элементом picture: запасной
     вариант в img – кадр для узкого экрана, источник с условием
     «от» ведёт на широкий кадр, источник с type – на тот же
     кадр в более лёгком формате;
   – задаёт выбор по ширине набором srcset с дескрипторами w
     и описывает место картинки атрибутом sizes;
   – оформляет картинку в CSS: ширина от контейнера, пропорции
     свойством aspect-ratio, обрезка свойством object-fit.

   Проверки читают разметку (набор источников, дескрипторы,
   атрибуты размера) и измеряют страницу при 400 и 1280 пикселях:
   на узком экране кадр выше, на широком шире, и в обоих случаях
   изображение не искажено.

   Файлы для шага лежат в assets/img: seminar-480.jpg,
   seminar-960.jpg, seminar-1440.jpg, seminar-960.webp и
   квадратный кадр seminar-square-800.jpg.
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

/* ---------- Измерение ---------- */

const px = (cs, name) => parseFloat(cs.getPropertyValue(name)) || 0;

const pictureImg = m => m.q('main picture img') || m.q('picture img');

function contentWidth(m, el) {
  const cs = m.cs(el);
  return el.getBoundingClientRect().width -
    px(cs, 'border-left-width') - px(cs, 'border-right-width') -
    px(cs, 'padding-left') - px(cs, 'padding-right');
}

/* Блок, который задаёт изображению ширину */
const slotOf = el => el.closest('picture')?.parentElement || el.parentElement;

/* ---------- Разбор разметки ---------- */

const attr = (el, name) => (el?.getAttribute(name) || '').trim();

/* Варианты набора srcset с дескрипторами ширины */
function widthCandidates(value) {
  return String(value || '').split(/\s*,\s*/)
    .map(s => s.trim()).filter(Boolean)
    .map(s => {
      const m = s.match(/^(\S+)\s+(\d+)w$/);
      return m ? { url: m[1], w: Number(m[2]) } : null;
    })
    .filter(Boolean);
}

/* Отношение сторон, заданное атрибутами width и height */
function attrRatio(el) {
  const w = Number(attr(el, 'width'));
  const h = Number(attr(el, 'height'));
  return w > 0 && h > 0 ? w / h : null;
}

/* Имя файла без пути и расширения */
const stem = url => String(url || '').split('/').pop().replace(/\.[a-z0-9]+$/i, '');

/* Условие по ширине, записанное «от узкого к широкому» */
const upward = p => /\bmin-width\s*:/i.test(p) || /\bwidth\s*>=?/i.test(p) ||
  /\d\s*(?:px|rem|em)\s*<=?\s*width/i.test(p);
const downward = p => /\bmax-width\s*:/i.test(p) || /\bwidth\s*<=?/i.test(p) ||
  /\d\s*(?:px|rem|em)\s*>=?\s*width/i.test(p);

/* ---------- Разметка правильного варианта ---------- */

/* Диапазоны разметки, внутри которых изображение искать не нужно */
function ranges(html, tag) {
  const out = [];
  const re = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`, 'gi');
  let m;
  while ((m = re.exec(html))) out.push([m.index, m.index + m[0].length]);
  return out;
}

/* Первое изображение основной части, не входящее ни в карточку
   рисунка, ни в уже собранный элемент picture */
function looseImg(html) {
  const blocked = [...ranges(html, 'figure'), ...ranges(html, 'picture')];
  const re = /<img\b[^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    if (blocked.some(([a, b]) => m.index >= a && m.index < b)) continue;
    return { tag: m[0], index: m.index };
  }
  return null;
}

const ALT = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i;

const SIZES = '(min-width: 64rem) 64rem, calc(100vw - 3rem)';

function pictureMarkup(alt, pad) {
  const p = pad;
  return [
    `${p}<picture>`,
    `${p}  <source media="(min-width: 40rem)"`,
    `${p}          type="image/webp"`,
    `${p}          srcset="assets/img/seminar-960.webp 960w"`,
    `${p}          sizes="${SIZES}"`,
    `${p}          width="1440" height="810">`,
    `${p}  <source media="(min-width: 40rem)"`,
    `${p}          srcset="assets/img/seminar-480.jpg 480w,`,
    `${p}                  assets/img/seminar-960.jpg 960w,`,
    `${p}                  assets/img/seminar-1440.jpg 1440w"`,
    `${p}          sizes="${SIZES}"`,
    `${p}          width="1440" height="810">`,
    `${p}  <img src="assets/img/seminar-square-800.jpg"`,
    `${p}       width="800" height="800"`,
    `${p}       loading="lazy" decoding="async"`,
    `${p}       alt="${alt}">`,
    `${p}</picture>`
  ].join('\n');
}

const ALT_TEXT = 'Две реплики диалога и звуковая дорожка записи';

/* ---------- Правильный вариант ---------- */

function imageRules() {
  return [
    '@layer components {',
    '  /* Элемент picture сам по себе строчный: он только выбирает',
    '     источник, а рисует изображение вложенный img. Блочное',
    '     отображение убирает зазор под строкой. */',
    '  picture {',
    '    display: block;',
    '  }',
    '',
    '  /* Мобильный первым: на узком экране кадр квадратный.',
    '     Ширину задаёт контейнер, высоту – отношение сторон,',
    '     а object-fit решает, что делать, когда пропорции файла',
    '     и пропорции места не совпадают: cover заполняет место',
    '     и обрезает лишнее, не искажая картинку. */',
    '  picture img {',
    '    inline-size: 100%;',
    '    block-size: auto;',
    '    aspect-ratio: 1;',
    '    object-fit: cover;',
    '    object-position: center;',
    '    border-radius: var(--radius-m);',
    '  }',
    '',
    '  /* На широком экране место под картинку шире, чем выше,',
    '     и источник отдаёт широкий кадр того же сюжета */',
    '  @media (width >= 40rem) {',
    '    picture img {',
    '      aspect-ratio: 16 / 9;',
    '    }',
    '  }',
    '}'
  ].join('\n');
}

export { imageRules };

export default {
  title: 'Адаптивные изображения',
  files: ['html', 'css'],

  theory: `
<h2>Адаптивные изображения</h2>
<p class="lead">Изображения – самая тяжёлая часть страницы, и один файл на все случаи означает, что либо телефон скачивает картинку для монитора, либо монитор показывает картинку для телефона. Разметка умеет сообщать браузеру набор вариантов и правила выбора, а CSS – решать, какое место картинка занимает и что делать, когда её пропорции не совпадают с пропорциями места. Эти две задачи разделены: выбор файла – дело разметки, размещение кадра – дело таблицы стилей.</p>

<h3>Почему одного файла мало</h3>
<p>Картинка шириной 1440 пикселей на экране, где место под неё 360 пикселей, – это вчетверо больший объём данных и лишняя работа по уменьшению. Обратная ошибка заметнее: картинка шириной 480 пикселей, растянутая на широкую колонку, выглядит мылом. Добавьте сюда плотность пикселей: на экране с удвоенной плотностью место шириной 360 пикселей требует файла шириной около 720, чтобы картинка была резкой. Выбор зависит сразу от трёх величин – ширины места, плотности экрана и формата, который браузер умеет читать, – и ни одну из них разметка заранее не знает.</p>

<h3>Выбор по ширине</h3>
<p>Атрибут <code>srcset</code> перечисляет варианты файла с дескриптором ширины, а <code>sizes</code> сообщает, сколько места картинка займёт на странице.</p>
<pre><code>&lt;img src="seminar-960.jpg"
     srcset="seminar-480.jpg 480w,
             seminar-960.jpg 960w,
             seminar-1440.jpg 1440w"
     sizes="(min-width: 64rem) 64rem, calc(100vw - 3rem)"
     width="1440" height="810" alt="…"&gt;</code></pre>
<p>Дескриптор <code>480w</code> – это не «показать на экране 480 пикселей», а «ширина этого файла 480 пикселей». Браузер берёт <code>sizes</code>, вычисляет ширину места в пикселях, умножает её на плотность экрана и выбирает первый файл, который не меньше результата. Поэтому без <code>sizes</code> выбор получается неверным: браузер считает, что картинка занимает всю ширину окна, и берёт вариант крупнее нужного.</p>
<p>Условия внутри <code>sizes</code> и <code>media</code> записывают приставками <code>min-</code> и <code>max-</code>, а не знаками сравнения. Причина не в поддержке, а в разборе разметки: знак <code>&gt;</code> внутри значения атрибута многие инструменты принимают за конец тега, и запись <code>(width &gt;= 64rem)</code> рвёт тег пополам. В таблице стилей, где такой неоднозначности нет, диапазонная запись остаётся предпочтительной.</p>
<p>Атрибут <code>sizes</code> – описание места, а не раскладки. Он записывается как список условий с длиной в конце, последняя длина идёт без условия и работает как запасная. Точное совпадение с реальной раскладкой не требуется: приблизительное описание даёт правильный выбор в подавляющем большинстве случаев.</p>
<p>Есть и короткая форма – дескрипторы плотности: <code>srcset="icon.png 1x, icon@2x.png 2x"</code>. Она годится там, где размер картинки на странице задан жёстко, – для значков и логотипов, – и не требует <code>sizes</code>.</p>

<h3>Выбор по формату</h3>
<p>Элемент <code>picture</code> не рисует ничего сам: он только выбирает источник для вложенного <code>img</code>. Браузер проверяет элементы <code>source</code> сверху вниз, берёт первый подходящий и отдаёт его изображению. Если не подошёл ни один, остаётся сам <code>img</code> – он обязателен и служит запасным вариантом.</p>
<pre><code>&lt;picture&gt;
  &lt;source type="image/avif" srcset="seminar.avif"&gt;
  &lt;source type="image/webp" srcset="seminar.webp"&gt;
  &lt;img src="seminar.jpg" width="1440" height="810" alt="…"&gt;
&lt;/picture&gt;</code></pre>
<p>Атрибут <code>type</code> называет формат, и источник с незнакомым форматом браузер пропускает. Порядок важен: сначала самые лёгкие и самые новые форматы, в конце – тот, который понимают все. Современные форматы дают выигрыш в полтора-два раза при том же качестве, и это самый дешёвый способ ускорить страницу.</p>

<h3>Другой кадр</h3>
<p>Выбор по ширине отдаёт один и тот же кадр в разном размере. Но широкий кадр, уменьшенный до ширины телефона, часто теряет смысл: лица становятся точками, подробности пропадают. Атрибут <code>media</code> у источника позволяет отдать на узком экране другой кадр – обычно более тесный и другой по пропорциям. Это называют художественной адаптацией.</p>
<pre><code>&lt;picture&gt;
  &lt;source media="(min-width: 40rem)"
          srcset="seminar-960.jpg 960w, seminar-1440.jpg 1440w"
          sizes="…" width="1440" height="810"&gt;
  &lt;img src="seminar-square-800.jpg" width="800" height="800" alt="…"&gt;
&lt;/picture&gt;</code></pre>
<p>Порядок здесь тот же, что в медиазапросах: запасной вариант описывает узкий экран, а источник с условием «от» добавляет широкий. Встречается и обратная запись, с условием <code>max-width</code> на источнике и широким кадром в <code>img</code>, но она переворачивает подход «мобильный первым» и оставляет узким экранам тяжёлый файл, если условие не сработало.</p>
<p>Атрибуты <code>width</code> и <code>height</code> задают каждому источнику свои: кадры разной формы требуют разного места, и без этих чисел раскладка дёрнется в момент подстановки.</p>

<h3>Пропорции и обрезка</h3>
<p>Файл и место под него редко совпадают по форме. Сочетание трёх свойств решает это целиком.</p>
<table class="rubric">
  <caption>Размещение кадра в блоке</caption>
  <thead>
    <tr><th scope="col">Свойство</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>aspect-ratio</code></td><td>форму места под картинку</td></tr>
    <tr><td><code>object-fit: cover</code></td><td>заполнение места с обрезкой лишнего</td></tr>
    <tr><td><code>object-fit: contain</code></td><td>вписывание целиком со свободным местом</td></tr>
    <tr><td><code>object-position</code></td><td>какую часть кадра сохранить при обрезке</td></tr>
  </tbody>
</table>
<p>Значение по умолчанию <code>fill</code> растягивает картинку под размеры блока и искажает её – это та самая сплющенная фотография, которую видно на страницах с заданной и шириной, и высотой. Значение <code>cover</code> сохраняет пропорции и обрезает то, что не поместилось; <code>object-position</code> говорит, какую часть кадра считать главной.</p>
<p>Атрибуты <code>width</code> и <code>height</code> в разметке при этом не удаляют, даже когда размеры задаёт таблица стилей. Из их отношения браузер держит место под картинку до загрузки файла, и страница не дёргается. Это та же причина, по которой в прошлом шаге отношение сторон задавали встроенной странице.</p>

<h3>Загрузка</h3>
<ul class="parts">
  <li><code class="parts__tag">loading</code>Значение <code>lazy</code> откладывает загрузку картинки, пока она далеко от окна. Первому экрану его не ставят: там отложенная загрузка только задерживает отрисовку.</li>
  <li><code class="parts__tag">decoding</code>Значение <code>async</code> разрешает декодировать файл, не задерживая отрисовку остальной страницы.</li>
  <li><code class="parts__tag">fetchpriority</code>Значение <code>high</code> поднимает приоритет главной картинки первого экрана, <code>low</code> – опускает приоритет второстепенных.</li>
</ul>

<h3>Фоновые изображения</h3>
<p>У фона свой набор вариантов – функция <code>image-set()</code>, которая работает как <code>srcset</code> для свойства <code>background-image</code>.</p>
<pre><code>.hero {
  background-image: image-set("hero.avif" type("image/avif"),
                              "hero.jpg" type("image/jpeg"));
}</code></pre>
<p>Но решать, что картинка должна быть фоном, стоит не по удобству оформления. Фон не попадает в дерево доступности, не имеет замещающего текста, не печатается по умолчанию и не участвует в предварительной загрузке. Содержательная картинка – всегда <code>img</code>, а фон остаётся для декоративных слоёв.</p>

<h3>Доступность</h3>
<p>Выбор источника на замещающий текст не влияет: <code>alt</code> пишут один раз у <code>img</code>, и он описывает смысл изображения, а не его файл. Если картинка декоративна и ничего не добавляет к тексту, атрибут оставляют пустым – <code>alt=""</code>, – и тогда программа чтения с экрана её пропускает. Отсутствующий <code>alt</code> – совсем другое дело: вместо изображения будет прочитано имя файла.</p>

<table class="rubric">
  <caption>Записи шага</caption>
  <thead>
    <tr><th scope="col">Запись</th><th scope="col">Что задаёт</th></tr>
  </thead>
  <tbody>
    <tr><td><code>srcset</code> с дескрипторами <code>w</code></td><td>набор файлов с их собственной шириной</td></tr>
    <tr><td><code>sizes</code></td><td>сколько места картинка займёт на странице</td></tr>
    <tr><td><code>picture</code> и <code>source</code></td><td>выбор источника для вложенного <code>img</code></td></tr>
    <tr><td><code>type</code> у источника</td><td>формат файла, который браузер может пропустить</td></tr>
    <tr><td><code>media</code> у источника</td><td>условие, при котором берётся другой кадр</td></tr>
    <tr><td><code>object-fit</code>, <code>object-position</code></td><td>заполнение места кадром и его смещение</td></tr>
  </tbody>
</table>

<div class="callout callout--code">
  <strong class="callout__title">Что задавать где</strong>
  <p>Набор файлов – атрибутом <code>srcset</code> с дескрипторами <code>w</code>, а не несколькими элементами <code>img</code>. Место на странице – атрибутом <code>sizes</code>, без которого выбор по ширине работает неверно. Формат – источником с атрибутом <code>type</code>, от лёгкого к совместимому. Другой кадр – источником с атрибутом <code>media</code> и условием «от», оставляя узкий кадр запасному <code>img</code>. Размер на странице – таблицей стилей, а не атрибутами. Форму места – свойством <code>aspect-ratio</code>, заполнение – свойством <code>object-fit</code>. Место до загрузки – атрибутами <code>width</code> и <code>height</code>, которые остаются всегда.</p>
</div>

<div class="callout">
  <strong class="callout__title">Типичные ошибки</strong>
  <ul>
    <li>задан <code>srcset</code> с дескрипторами <code>w</code>, но нет <code>sizes</code>, и браузер берёт файл крупнее нужного;</li>
    <li>дескриптор <code>w</code> понят как ширина на экране, а не как ширина файла;</li>
    <li>условие в атрибуте записано знаками сравнения, и знак <code>&gt;</code> принят за конец тега;</li>
    <li>в элементе <code>picture</code> нет <code>img</code>, и показывать браузеру нечего;</li>
    <li>источник с современным форматом стоит после запасного и потому никогда не выбирается;</li>
    <li>атрибуты <code>width</code> и <code>height</code> удалены, и раскладка дёргается при загрузке;</li>
    <li>у источников с разной формой кадра одни и те же <code>width</code> и <code>height</code>;</li>
    <li>задана и ширина, и высота без <code>object-fit</code>, и картинка искажена;</li>
    <li>у картинки первого экрана задано <code>loading="lazy"</code>, и отрисовка задерживается;</li>
    <li>содержательная картинка вынесена в фон и осталась без замещающего текста.</li>
  </ul>
</div>
`,

  task: [
    'Замените одиночное изображение элементом `picture` с выбором по ширине, по формату и по кадру, а размещение кадра задайте в таблице стилей.',
    'Во вкладке `index.html` замените изображение в основной части элементом `picture`. Запасным вариантом в `img` оставьте квадратный кадр `assets/img/seminar-square-800.jpg` с атрибутами `width`, `height`, `alt` и `decoding="async"`. Добавьте источник с условием `media="(min-width: 40rem)"` и набором `srcset` из трёх файлов `seminar-480.jpg`, `seminar-960.jpg` и `seminar-1440.jpg` с дескрипторами `w`, атрибутом `sizes` и собственными `width` и `height`: кадр широкий, и форма места у него другая. Выше него поставьте такой же источник с атрибутом `type="image/webp"` и файлом `seminar-960.webp`. Условия `max-width` не используйте – запасной вариант описывает узкий экран. Во вкладке `style.css` сделайте `picture` блочным, задайте изображению ширину от контейнера, квадратные пропорции базовым правилом и широкие – в медиазапросе с тем же порогом, а заполнение места – свойством `object-fit`. Проверки читают разметку и измеряют страницу при 400 и 1280 пикселях.'
  ],

  starter: { html: 'previous', css: 'previous' },

  checks: [
    linked,
    syntax,
    {
      id: 'pictureMarkup',
      label: 'Изображение заменено элементом `picture` с запасным `img`, у которого есть `src`, `alt`, `width` и `height`',
      test: c => {
        const pic = c.html.q('main picture');
        if (!pic) return false;
        const img = pic.querySelector('img');
        if (!img) return false;
        if (!attr(img, 'src') || !attr(img, 'alt')) return false;
        if (!attrRatio(img)) return false;
        return pic.querySelectorAll('source').length >= 2;
      },
      where: c => htmlLine(c, /<picture\b/i) ?? htmlLine(c, /<img\b/i) ?? { file: 'html', line: 1 },
      hints: [
        'Один файл не может быть и лёгким для телефона, и резким для монитора. Набор вариантов перечисляют в разметке, а выбор оставляют браузеру – он один знает ширину места, плотность экрана и поддерживаемые форматы.',
        'Оберните изображение в `picture` и оставьте внутри `img`: сам `picture` ничего не рисует, он только выбирает источник, а `img` обязателен и служит запасным вариантом. У `img` должны остаться `src`, `alt`, `width` и `height`. Добавьте два источника – один с атрибутом `type`, другой с набором файлов по ширине.',
        'Образец: `<picture> <source type="image/webp" srcset="…"> <source srcset="…" sizes="…"> <img src="assets/img/seminar-square-800.jpg" width="800" height="800" alt="…"> </picture>`'
      ]
    },
    {
      id: 'srcsetWidths',
      label: 'Набор `srcset` перечисляет не меньше трёх файлов с дескрипторами `w`, и место описано атрибутом `sizes`',
      test: c => {
        const pic = c.html.q('main picture');
        if (!pic) return false;
        const list = [...pic.querySelectorAll('source'), ...pic.querySelectorAll('img')];
        return list.some(el => {
          const cand = widthCandidates(attr(el, 'srcset'));
          if (cand.length < 3) return false;
          const sizes = attr(el, 'sizes');
          return /\d/.test(sizes) && /(px|rem|em|vw|%|calc\()/i.test(sizes);
        });
      },
      where: c => htmlLine(c, /srcset/i) ?? htmlLine(c, /<picture\b/i) ?? { file: 'html', line: 1 },
      hints: [
        'Дескриптор `480w` сообщает не «показать на экране 480 пикселей», а «ширина этого файла 480 пикселей». Выбирая вариант, браузер умножает ширину места на плотность экрана – но ширину места он должен откуда-то взять.',
        'Перечислите в `srcset` три файла через запятую, каждый с дескриптором `w` после пробела, и добавьте `sizes` – список условий с длиной в конце. Без `sizes` браузер считает, что картинка занимает всю ширину окна, и берёт файл крупнее нужного. Точное совпадение с раскладкой не требуется, достаточно приблизительного описания.',
        'Образец: `srcset="assets/img/seminar-480.jpg 480w, assets/img/seminar-960.jpg 960w, assets/img/seminar-1440.jpg 1440w"` и `sizes="(min-width: 64rem) 64rem, calc(100vw - 3rem)"`'
      ]
    },
    {
      id: 'artDirection',
      label: 'Широкий кадр отдаёт источник с условием «от», и форма места у него своя',
      test: c => {
        const pic = c.html.q('main picture');
        if (!pic) return false;
        const img = pic.querySelector('img');
        const sources = [...pic.querySelectorAll('source')];
        if (!img || !sources.length) return false;

        /* Все условия записаны от узкого к широкому */
        const media = sources.map(s => attr(s, 'media')).filter(Boolean);
        if (!media.length || media.some(downward) || !media.every(upward)) return false;

        const imgRatio = attrRatio(img);
        if (!imgRatio) return false;

        return sources.some(s => {
          if (!upward(attr(s, 'media'))) return false;
          const r = attrRatio(s);
          if (!r || Math.abs(r - imgRatio) < 0.1) return false;
          const urls = [...widthCandidates(attr(s, 'srcset')).map(x => x.url),
            ...String(attr(s, 'srcset')).split(/\s*,\s*/).map(x => x.trim().split(/\s+/)[0])];
          return urls.some(u => u && stem(u) !== stem(attr(img, 'src')));
        });
      },
      where: c => htmlLine(c, /<source\b/i) ?? htmlLine(c, /<picture\b/i) ?? { file: 'html', line: 1 },
      hints: [
        'Широкий кадр, уменьшенный до ширины телефона, теряет подробности: то, ради чего картинка стоит на странице, превращается в точки. На узком экране нужен другой кадр, более тесный и другой по форме.',
        'Добавьте источник с атрибутом `media` и условием «от» – `(min-width: 40rem)` – и своим набором файлов, а квадратный кадр оставьте запасному `img`. Условие `max-width` не используйте: запасной вариант описывает узкий экран, как и базовое правило в таблице стилей. Задайте источнику собственные `width` и `height` – его кадр другой формы, и без этих чисел раскладка дёрнется при подстановке.',
        'Образец: `<source media="(min-width: 40rem)" srcset="assets/img/seminar-960.jpg 960w, assets/img/seminar-1440.jpg 1440w" sizes="…" width="1440" height="810">`'
      ]
    },
    {
      id: 'imageFit',
      label: 'Кадр занимает всю ширину места, на узком экране он выше, и при любой ширине не искажён',
      test: async c => {
        const narrow = await c.measure(400);
        const wide = await c.measure(1280);

        const inarrow = pictureImg(narrow);
        const iwide = pictureImg(wide);
        if (!inarrow || !iwide) return false;

        /* Заполнение места без искажения */
        if (!/^(cover|contain)$/.test((wide.cs(iwide).objectFit || '').trim())) return false;

        const ar = (wide.cs(iwide).aspectRatio || '').trim();
        if (!ar || ar === 'auto') return false;

        const rn = inarrow.getBoundingClientRect();
        const rw = iwide.getBoundingClientRect();
        if (!rn.width || !rw.width || !rn.height || !rw.height) return false;

        /* Ширину задаёт место, а не файл */
        if (Math.abs(rn.width - contentWidth(narrow, slotOf(inarrow))) > 2) return false;
        if (!(rw.width > rn.width + 100)) return false;

        /* На узком экране кадр заметно выше, чем на широком */
        return rn.height / rn.width > rw.height / rw.width + 0.1;
      },
      where: c => cssLine(c, /object-fit/) ?? cssLine(c, /\bpicture\b/) ?? lastLine(c),
      hints: [
        'Если задать блоку и ширину, и высоту, а картинке ничего не сказать, браузер растянет её под эти размеры и исказит. Форма места и форма файла совпадают редко, и решать это нужно явно.',
        'Сделайте `picture` блочным – сам по себе он строчный, и под ним остаётся зазор. Изображению задайте ширину `100%`, автоматический размер по блочной оси и квадратные пропорции базовым правилом, а широкие – в медиазапросе с тем же порогом `40rem`, что и у источника. Заполнение задайте `object-fit: cover`: оно сохраняет пропорции и обрезает лишнее. Проверка измеряет страницу при 400 и 1280 пикселях.',
        'Образец: `picture { display: block; }`, `picture img { inline-size: 100%; block-size: auto; aspect-ratio: 1; object-fit: cover; }` и `@media (width >= 40rem) { picture img { aspect-ratio: 16 / 9; } }`'
      ]
    }
  ],

  solution: c => {
    let html = c.html.raw;
    if (!STYLE_LINK.test(html)) html = addToHead(html, '<link rel="stylesheet" href="style.css">');

    /* Одиночное изображение заменяется набором источников */
    if (!/<picture\b/i.test(html)) {
      const found = looseImg(html);
      if (found) {
        const m = found.tag.match(ALT);
        const alt = ((m && (m[1] ?? m[2])) || ALT_TEXT).replace(/"/g, '&quot;');
        const line = html.slice(0, found.index).split('\n').pop();
        const pad = /^\s*$/.test(line) ? line : '';
        html = html.slice(0, found.index) +
          pictureMarkup(alt, pad).trimStart() +
          html.slice(found.index + found.tag.length);
      }
    }

    const title = (c.html.text('h1') || 'Мой проект').replace(/\*\//g, '');
    const sels = pageSels(c);
    let css = c.css.text;
    if (!css.trim() || diagnoseCss(css).length) {
      css = stackCss(STEP13_CSS(title, sels), flexRules(sels), wrapRules(),
        gridRules(faqSel(c)), areaRules(wideSel(c)), positionRules(), mediaRules(),
        containerRules(faqSel(c), formSel(c)), fluidRules());
    }
    return { html, css: stackCss(css, imageRules()) };
  },

  quiz: [
    {
      q: 'Что означает дескриптор `960w` в наборе `srcset`?',
      options: [
        'Собственную ширину этого файла',
        'Ширину места под картинку на странице',
        'Ширину окна, при которой берётся файл',
        'Ширину, до которой файл уменьшается'
      ],
      correct: 0,
      explain: 'Ширину места браузер берёт из `sizes`, умножает на плотность экрана и выбирает первый файл, который не меньше результата.'
    },
    {
      q: 'Что произойдёт, если при дескрипторах `w` не задать `sizes`?',
      options: [
        'Браузер возьмёт файл крупнее нужного',
        'Браузер возьмёт первый файл из набора',
        'Набор `srcset` будет полностью пропущен',
        'Картинка растянется на ширину окна'
      ],
      correct: 0,
      explain: 'Без описания места браузер считает, что картинка занимает всю ширину окна, и выбирает вариант под эту ширину.'
    },
    {
      q: 'Зачем элементу `picture` обязательно нужен вложенный `img`?',
      options: [
        'Он рисует картинку и хранит `alt`',
        'Он задаёт порядок проверки источников',
        'Он определяет формат выбранного файла',
        'Он сообщает браузеру ширину места'
      ],
      correct: 0,
      explain: 'Сам `picture` только выбирает источник. Если не подошёл ни один `source`, показан будет именно `img`, поэтому он же и запасной вариант.'
    },
    {
      q: 'Что делает `object-fit: cover`?',
      options: [
        'Заполняет место и обрезает лишнее',
        'Вписывает кадр целиком со свободным местом',
        'Растягивает кадр под размеры блока',
        'Оставляет кадру его исходный размер'
      ],
      correct: 0,
      explain: 'Пропорции при этом сохраняются. Какую часть кадра считать главной, задаёт `object-position`.'
    },
    {
      q: 'Почему атрибуты `width` и `height` оставляют в разметке?',
      options: [
        'Из них браузер держит место под кадр',
        'Без них не действует атрибут `srcset`',
        'Они задают размер картинки на странице',
        'Без них не работает отложенная загрузка'
      ],
      correct: 0,
      explain: 'Браузер выводит из них отношение сторон и резервирует место, поэтому раскладка не дёргается, когда файл пришёл.'
    }
  ],

  passScore: 0.8
};
