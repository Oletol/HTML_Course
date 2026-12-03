/* ==================================================================
   sitecheck-css.js – автопроверка опубликованного сайта студента
   для итоговой работы модулей CSS.

   Отличие от sitecheck.js: там проверялся сайт на чистом HTML, и
   таблица стилей была запрещена. Здесь оценивается оформление,
   поэтому проверка работает в три слоя, как и шаги модуля:

   1. Разметка. Загружаются главная страница и до пяти внутренних,
      на которые она ссылается. У каждой проверяется подключение
      общей таблицы стилей и отсутствие оформления в разметке.
   2. Таблица стилей. Файлы, подключённые относительными адресами,
      загружаются и разбираются тем же анализатором, что и шаги:
      слои, токены, логические свойства, раскладка, состояния.
   3. Результат. Главная страница отрисовывается в невидимом
      изолированном окне шириной 320 и 1280 пикселей вместе с
      загруженной таблицей стилей, и требования измеряют итог:
      горизонтальную прокрутку, контраст текста, смену раскладки,
      размер тач-целей.

   GitHub Pages отдаёт файлы с заголовком Access-Control-Allow-Origin: *,
   поэтому и страницы, и таблица стилей загружаются из песочницы.

   Проверка – помощник студента, а не оценка: оценку ставит
   преподаватель по критериям задания.
   ================================================================== */

import { makeContext } from './validator.js';
import { parseCss, diagnoseCss } from './cssvalidator.js';
import { transformMedia } from './preview.js';
import { contrast, parseStyle } from './colors.js';

const MAX_PAGES = 6;
const AA = 4.5;            /* порог контраста основного текста */
const TAP = 44;            /* наименьшая сторона тач-цели, пиксели */
const WHITE = { r: 255, g: 255, b: 255, a: 1 };

/* ---------- Загрузка ---------- */

async function fetchText(url) {
  const r = await fetch(url, { cache: 'no-store', mode: 'cors', credentials: 'omit' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

const LINK_RE = /<link\b[^>]*>/gi;
const isStyleLink = tag => /\brel\s*=\s*["']?[^"'>]*stylesheet/i.test(tag);
const hrefOf = tag => ((tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i) || [])
  .slice(1).find(Boolean) || '').trim();
const isRemote = href => /^(https?:)?\/\//i.test(href) || /^data:/i.test(href);

/* Адреса таблиц стилей, подключённых страницей */
const sheetsOf = ctx => ctx.qa('link')
  .filter(l => /(^|\s)stylesheet(\s|$)/i.test(l.getAttribute('rel') || ''))
  .map(l => (l.getAttribute('href') || '').trim())
  .filter(Boolean);

/* ---------- Отрисовка страницы студента ---------- */

/* Политика безопасности окна измерения: сценарии запрещены и
   песочницей (нет allow-scripts), и политикой; изображения,
   шрифты и медиа грузятся с сайта студента по https. Адрес base
   не ограничивается: без него относительные пути к файлам
   репозитория не разрешатся. */
const CSP = [
  "default-src 'none'",
  'img-src https: data: blob:',
  'media-src https: data: blob:',
  "style-src 'unsafe-inline' https:",
  'font-src https: data:',
  'frame-src https:',
  "script-src 'none'",
  "form-action 'none'"
].join('; ');

const META = `<meta http-equiv="Content-Security-Policy" content="${CSP}">`;

/* Разметка страницы с подставленной таблицей стилей: ссылки на
   файлы стилей в репозитории заменяются одним элементом style с
   загруженным текстом – так измеряется именно тот CSS, который
   разобрала проверка, и работает имитация тёмной темы. */
function buildDoc(html, css, baseHref, settings = {}) {
  const styled = css ? transformMedia(css, settings).replace(/<\/style/gi, '<\\/style') : '';
  let used = false;
  const out = String(html ?? '').replace(LINK_RE, tag => {
    if (!isStyleLink(tag) || isRemote(hrefOf(tag))) return tag;
    if (used || !styled) return '';
    used = true;
    return `<style>\n${styled}\n</style>`;
  });
  const inject = `<base href="${baseHref}">${META}${!used && styled ? `<style>\n${styled}\n</style>` : ''}`;
  const head = out.match(/<head\b[^>]*>/i);
  if (head) {
    const i = head.index + head[0].length;
    return out.slice(0, i) + inject + out.slice(i);
  }
  const doctype = out.match(/^\s*<!doctype[^>]*>/i);
  return doctype ? out.slice(0, doctype[0].length) + inject + out.slice(doctype[0].length) : inject + out;
}

/* Окно заданной ширины с доступом к вычисленным стилям и размерам */
function createMeasurer(html, css, baseHref) {
  const cache = new Map();
  const frames = [];
  async function measure(width = 1280, extra = {}) {
    const key = JSON.stringify({ width, ...extra });
    if (cache.has(key)) return cache.get(key);
    const promise = new Promise(resolve => {
      const f = document.createElement('iframe');
      f.setAttribute('sandbox', 'allow-same-origin');
      f.setAttribute('referrerpolicy', 'no-referrer');
      f.setAttribute('aria-hidden', 'true');
      f.tabIndex = -1;
      f.style.cssText = `position:fixed;left:-20000px;top:0;width:${width}px;height:900px;border:0;visibility:hidden;pointer-events:none`;
      frames.push(f);
      f.addEventListener('load', async () => {
        const doc = f.contentDocument;
        const win = f.contentWindow;
        /* Шрифты и изображения сайта могут не загрузиться;
           измерение не должно зависнуть из-за этого */
        try {
          await Promise.race([
            doc.fonts?.ready ?? Promise.resolve(),
            new Promise(r => setTimeout(r, 3000))
          ]);
        } catch { /* ничего */ }
        const el = x => (typeof x === 'string' ? doc.querySelector(x) : x);
        resolve({
          doc, win, width,
          q: sel => { try { return doc.querySelector(sel); } catch { return null; } },
          qa: sel => { try { return [...doc.querySelectorAll(sel)]; } catch { return []; } },
          cs: (x, pseudo) => { const e = el(x); return e ? win.getComputedStyle(e, pseudo || null) : null; },
          rect: x => { const e = el(x); return e ? e.getBoundingClientRect() : null; }
        });
      }, { once: true });
      f.srcdoc = buildDoc(html, css, baseHref, extra);
      document.body.append(f);
    });
    cache.set(key, promise);
    return promise;
  }
  measure.dispose = () => frames.forEach(f => f.remove());
  return measure;
}

/* ---------- Цвет на отрисованной странице ---------- */

/* Цвет в каналах: записи rgb() разбираются строкой, остальные
   (oklch, color-mix, color()) – отрисовкой на холсте 1x1 */
function rgbAny(m, value) {
  const v = String(value ?? '').trim();
  if (!v || /^(transparent|none)$/i.test(v)) return null;
  const direct = v.match(/rgba?\(([^)]+)\)/i);
  if (direct) {
    const p = direct[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (p.slice(0, 3).every(Number.isFinite)) return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
  }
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
    const c = rgbAny(m, m.cs(node)?.backgroundColor);
    if (!c || c.a === 0) continue;
    stack.push(c);
    if (c.a >= 1) break;
  }
  return stack.reduceRight((under, top) => over(top, under), WHITE);
}

/* Контраст текста элемента с фоном, который под ним получился */
const readable = (m, el) => {
  const fg = rgbAny(m, m.cs(el)?.color);
  return fg ? contrast(fg, backdrop(m, el)) : 0;
};

/* ---------- Чтение разобранной таблицы стилей ---------- */

/* Преамбулы всех директив: @media, @layer, @container, @font-face… */
function preludes(parsed) {
  const out = [];
  const walk = node => {
    for (const ch of node.children || []) {
      if (ch.prelude) out.push(ch.prelude);
      if (ch.children) walk(ch);
    }
  };
  walk(parsed.tree);
  return out;
}

const decls = (p, prop) => p.decls.filter(d => d.prop.toLowerCase() === prop);
const selectorsOf = d => (d.rule?.selectors || []).join(', ');
const allSelectors = p => p.rules.flatMap(r => r.selectors).join(' , ');
const inContext = (d, re) => (d.context || []).some(c => re.test(c));
const displayIs = (p, re) => decls(p, 'display').some(d => re.test(d.value.trim()));
const rootRules = p => p.rules.filter(r => r.selectors.some(s => /^(:root|html)(:where\(.*\))?$/i.test(s.trim())));
const rootTokens = p => rootRules(p).flatMap(r => r.decls.filter(d => d.prop.startsWith('--')));
const varUses = p => (p.clean.match(/var\(\s*--/g) || []).length;

/* Слои, в которых лежат правила */
const layerNames = p => new Set(p.rules
  .flatMap(r => r.context || [])
  .filter(c => /^@layer\b/i.test(c))
  .map(c => c.replace(/^@layer\s*/i, '').trim())
  .filter(Boolean));

/* Длительности значения в секундах */
const durations = v => (String(v ?? '').match(/-?\d*\.?\d+\s*m?s\b/gi) || [])
  .map(t => (/ms$/i.test(t.trim()) ? parseFloat(t) / 1000 : parseFloat(t)));

const LOGICAL = /^(inline-size|block-size|(min|max)-(inline|block)-size|(margin|padding)-(inline|block)(-(start|end))?|border-(inline|block)(-(start|end))?(-(width|style|color))?|inset|inset-(inline|block)(-(start|end))?)$/;
const PHYSICAL = /^((margin|padding)-(left|right)|border-(left|right)(-(width|style|color))?|left|right)$/;

/* ---------- Требования к таблице стилей ---------- */

const CSS_CHECKS = [
  {
    id: 'cssSyntax',
    label: 'В таблице стилей нет синтаксических ошибок',
    test: p => p.text.trim().length > 0 && diagnoseCss(p.text).length === 0,
    detail: p => {
      const e = diagnoseCss(p.text)[0];
      return e ? `Первая ошибка в строке ${e.line}` : '';
    }
  },
  {
    id: 'layers',
    label: 'Правила разложены по слоям `@layer`: сброс, основа, компоненты',
    test: p => layerNames(p).size >= 2,
    detail: p => {
      const l = [...layerNames(p)];
      return l.length ? `Найдены слои: ${l.join(', ')}` : 'Слоёв в таблице стилей нет';
    }
  },
  {
    id: 'reset',
    label: 'Сброс стилей: `box-sizing: border-box` и обнулённые отступы по умолчанию',
    test: p => decls(p, 'box-sizing').some(d => /border-box/i.test(d.value)) &&
      [...decls(p, 'margin'), ...decls(p, 'margin-block'), ...decls(p, 'margin-block-end')]
        .some(d => /^0/.test(d.value.trim()))
  },
  {
    id: 'tokens',
    label: 'Токены на `:root`: не меньше шести пользовательских свойств, обращений `var()` не меньше десяти',
    test: p => rootTokens(p).length >= 6 && varUses(p) >= 10,
    detail: p => `Свойств на :root: ${rootTokens(p).length}, обращений var(): ${varUses(p)}`
  },
  {
    id: 'theme',
    label: 'Тёмная тема: `@media (prefers-color-scheme: dark)` переопределяет токены цвета',
    test: p => p.decls.some(d => inContext(d, /prefers-color-scheme\s*:\s*dark/i) &&
      (d.prop.startsWith('--') || /color|background/i.test(d.prop)))
  },
  {
    id: 'fonts',
    label: 'Шрифт проекта: `@font-face` с `font-display` или набор `font-family` с запасными шрифтами',
    test: p => (preludes(p).some(c => /^@font-face/i.test(c)) && decls(p, 'font-display').length > 0) ||
      decls(p, 'font-family').some(d => d.value.includes(',') || /var\(/.test(d.value))
  },
  {
    id: 'scale',
    label: 'Кегли заданы относительными единицами: не меньше трёх размеров, ни одного в пикселях',
    test: p => {
      const f = decls(p, 'font-size');
      return f.length >= 3 && !f.some(d => /\d\s*px\b/i.test(d.value));
    },
    detail: p => {
      const bad = decls(p, 'font-size').filter(d => /\d\s*px\b/i.test(d.value));
      return bad.length ? `Пиксели в строках: ${bad.map(d => d.line).join(', ')}` : '';
    }
  },
  {
    id: 'measure',
    label: 'Полоса набора ограничена мерой строки в единицах `ch`',
    test: p => /\b\d+(\.\d+)?ch\b/.test(p.clean)
  },
  {
    id: 'rhythm',
    label: 'Интерлиньяж и вертикальный ритм заданы: `line-height` и интервалы токенами',
    test: p => decls(p, 'line-height').length > 0 &&
      [...decls(p, 'margin-block'), ...decls(p, 'margin-block-start'), ...decls(p, 'margin-block-end'),
        ...decls(p, 'gap'), ...decls(p, 'row-gap')].some(d => /var\(\s*--/.test(d.value))
  },
  {
    id: 'logical',
    label: 'Размеры и отступы записаны логическими свойствами, без `left` и `right`',
    test: p => p.decls.filter(d => LOGICAL.test(d.prop.toLowerCase())).length >= 4 &&
      !p.decls.some(d => PHYSICAL.test(d.prop.toLowerCase())),
    detail: p => {
      const bad = p.decls.filter(d => PHYSICAL.test(d.prop.toLowerCase()));
      return bad.length
        ? `Физические свойства: ${[...new Set(bad.map(d => d.prop))].join(', ')}`
        : 'Логических свойств меньше четырёх';
    }
  },
  {
    id: 'flex',
    label: 'Flexbox: `display: flex` с `gap` и выравниванием по осям',
    test: p => displayIs(p, /^(inline-)?flex$/i) &&
      decls(p, 'gap').length + decls(p, 'column-gap').length > 0 &&
      ['align-items', 'justify-content', 'place-items', 'place-content', 'align-self']
        .some(prop => decls(p, prop).length > 0)
  },
  {
    id: 'grid',
    label: 'Grid: `display: grid` с колонками или областями',
    test: p => displayIs(p, /^(inline-)?grid$/i) &&
      ['grid-template-columns', 'grid-template-areas', 'grid-template']
        .some(prop => decls(p, prop).length > 0)
  },
  {
    id: 'mobileFirst',
    label: 'Медиазапросы mobile-first: условия по `min-width`',
    test: p => {
      const q = preludes(p).filter(c => /^@media/i.test(c));
      const min = q.filter(c => /min-width/i.test(c)).length;
      const max = q.filter(c => /max-width/i.test(c)).length;
      return min >= 1 && min >= max;
    },
    detail: p => {
      const q = preludes(p).filter(c => /^@media/i.test(c));
      return `Запросов min-width: ${q.filter(c => /min-width/i.test(c)).length}, max-width: ${q.filter(c => /max-width/i.test(c)).length}`;
    }
  },
  {
    id: 'fluid',
    label: 'Гибкие размеры: `clamp()`, `min()` или `max()`',
    test: p => /\b(clamp|min|max)\(/.test(p.clean)
  },
  {
    id: 'images',
    label: 'Изображения не выходят за контейнер: `max-inline-size: 100%` и `object-fit` или `aspect-ratio`',
    test: p => p.decls.some(d => /^(max-inline-size|max-width)$/.test(d.prop.toLowerCase()) &&
        /100%/.test(d.value) && /\b(img|picture|video|iframe|svg|media|image)\b/i.test(selectorsOf(d))) &&
      (decls(p, 'object-fit').length > 0 || decls(p, 'aspect-ratio').length > 0)
  },
  {
    id: 'fields',
    label: 'Поля формы оформлены: рамка, отступы и `accent-color` или собственный флажок',
    test: p => p.rules.some(r => /input|textarea|select|field|form/i.test(r.selectors.join(' ')) &&
        r.decls.some(d => /^(border|border-\w+|border-\w+-\w+|background|background-color|padding|padding-inline|padding-block|inline-size|block-size)$/
          .test(d.prop.toLowerCase()))) &&
      (decls(p, 'accent-color').length > 0 || decls(p, 'appearance').length > 0)
  },
  {
    id: 'states',
    label: 'Состояния элементов: `:hover`, `:focus-visible` и `:active` или `:disabled`',
    test: p => {
      const s = allSelectors(p);
      return /:hover\b/i.test(s) && /:focus-visible\b/i.test(s) && /(:active|:disabled|:checked|\[aria-)/i.test(s);
    },
    detail: p => {
      const s = allSelectors(p);
      const miss = [[':hover', /:hover\b/i], [':focus-visible', /:focus-visible\b/i],
        [':active или :disabled', /(:active|:disabled|:checked|\[aria-)/i]]
        .filter(([, re]) => !re.test(s)).map(([n]) => n);
      return miss.length ? `Нет состояний: ${miss.join(', ')}` : '';
    }
  },
  {
    id: 'focusRing',
    label: 'У `:focus-visible` видимое кольцо: `outline` и `outline-offset`',
    test: p => p.rules.some(r => /:focus-visible/i.test(r.selectors.join(' ')) &&
        r.decls.some(d => /^outline(-width|-style|-color)?$/.test(d.prop.toLowerCase()) && !/\bnone\b/i.test(d.value))) &&
      decls(p, 'outline-offset').length > 0
  },
  {
    id: 'transition',
    label: 'Переходы перечисляют свойства по именам, не `all`, и длятся не дольше 400 мс',
    test: p => {
      const t = [...decls(p, 'transition'), ...decls(p, 'transition-property')];
      if (!t.length) return false;
      if (t.some(d => /\ball\b/i.test(d.value))) return false;
      const d = [...decls(p, 'transition'), ...decls(p, 'transition-duration')].flatMap(x => durations(x.value));
      return d.length > 0 && d.every(v => v > 0 && v <= 0.4);
    },
    detail: p => (decls(p, 'transition').some(d => /\ball\b/i.test(d.value))
      ? 'Запись `all` перечисляет все свойства: назовите те, что меняются'
      : 'Перехода с длительностью до 400 мс не нашлось')
  },
  {
    id: 'reducedMotion',
    label: 'Движение выключается по `@media (prefers-reduced-motion: reduce)`',
    test: p => preludes(p).some(c => /prefers-reduced-motion\s*:\s*reduce/i.test(c))
  },
  {
    id: 'noImportant',
    label: 'Каскад выстроен без `!important`',
    test: p => !p.decls.some(d => d.important),
    detail: p => {
      const bad = p.decls.filter(d => d.important);
      return bad.length ? `Строки: ${bad.map(d => d.line).slice(0, 5).join(', ')}` : '';
    }
  }
];

/* ---------- Требования к каждой странице ---------- */

const PAGE_CHECKS = [
  {
    id: 'viewport',
    label: 'В `head` есть `meta name="viewport"`',
    test: c => Boolean(c.q('head > meta[name="viewport" i]'))
  },
  {
    id: 'landmarks',
    label: 'Области `header`, `main`, `footer` на месте, `main` один',
    test: c => Boolean(c.q('body > header') && c.q('body > footer') && c.q('body > main')) &&
      c.qa('main').length === 1
  },
  {
    id: 'noStyleTag',
    label: 'Оформление вынесено в таблицу стилей: в разметке нет элемента `style`',
    test: c => !c.q('style')
  },
  {
    id: 'noInlineStyle',
    label: 'В разметке нет атрибутов `style`',
    test: c => c.qa('[style]').every(el => Object.keys(parseStyle(el.getAttribute('style'))).length === 0)
  },
  {
    id: 'classes',
    label: 'Имена классов по БЭМ: не меньше трёх вида `блок__элемент`',
    test: c => new Set(c.qa('[class]')
      .flatMap(el => (el.getAttribute('class') || '').split(/\s+/))
      .filter(n => /^[a-z][a-z0-9-]*__[a-z0-9-]+$/.test(n))).size >= 3
  }
];

/* ---------- Проверка ---------- */

export async function checkCssSite(siteUrl) {
  const base = new URL(siteUrl.endsWith('/') || /\.html?$/i.test(siteUrl) ? siteUrl : siteUrl + '/');
  const dir = base.href.replace(/[^/]*$/, '');
  const pages = [];

  const home = { url: base.href };
  try { home.html = await fetchText(base.href); } catch (err) { home.error = err.message; }
  pages.push(home);
  if (home.error) {
    return { pages, items: [], fatal: `Главная страница не загрузилась (${home.error}). Проверьте адрес и то, что GitHub Pages включены.` };
  }

  const homeCtx = makeContext(home.html);
  const internal = [...new Set(homeCtx.qa('a[href]')
    .map(a => a.getAttribute('href').trim())
    .filter(h => h && !h.startsWith('#') && !/^(mailto|tel|javascript|data):/i.test(h))
    .map(h => { try { return new URL(h, base).href.split('#')[0]; } catch { return null; } })
    .filter(u => u && u.startsWith(dir) && u !== base.href && u !== dir &&
      !/\.(pdf|jpe?g|png|svg|webp|mp[34]|webm|vtt|zip|css|js)$/i.test(u)))]
    .slice(0, MAX_PAGES - 1);

  for (const url of internal) {
    const p = { url };
    try { p.html = await fetchText(url); } catch (err) { p.error = err.message; }
    pages.push(p);
  }

  const ok = pages.filter(p => p.html);
  ok.forEach(p => { p.ctx = makeContext(p.html); });
  const short = url => decodeURIComponent(url.replace(dir, '')) || 'главная';

  /* Таблицы стилей из репозитория: адреса собираются со всех страниц */
  const sheetUrls = [...new Set(ok.flatMap(p => sheetsOf(p.ctx)
    .filter(h => !isRemote(h))
    .map(h => { try { return new URL(h, p.url).href; } catch { return null; } })
    .filter(Boolean)))];

  const sheets = [];
  for (const url of sheetUrls.slice(0, 4)) {
    try { sheets.push({ url, text: await fetchText(url) }); } catch (err) { sheets.push({ url, error: err.message }); }
  }
  const cssText = sheets.filter(s => s.text).map(s => s.text).join('\n\n');
  const parsed = parseCss(cssText);

  const items = [];

  /* Страницы и подключение */
  items.push({
    id: 'pages',
    label: 'Не меньше двух страниц, связанных ссылками',
    ok: ok.length >= 2,
    detail: `Найдено страниц: ${ok.length}`
  });

  const broken = pages.filter(p => p.error);
  items.push({
    id: 'broken',
    label: 'Все внутренние ссылки главной открываются',
    ok: broken.length === 0,
    detail: broken.length ? `Не открываются: ${broken.map(p => short(p.url)).join(', ')}` : ''
  });

  const noSheet = ok.filter(p => !sheetsOf(p.ctx).some(h => !isRemote(h)));
  const failedSheets = sheets.filter(s => s.error);
  items.push({
    id: 'linked',
    label: 'Каждая страница подключает таблицу стилей из репозитория',
    ok: noSheet.length === 0 && sheets.some(s => s.text),
    detail: noSheet.length
      ? `Нет подключения: ${noSheet.map(p => short(p.url)).join(', ')}`
      : failedSheets.length
        ? `Не загрузились: ${failedSheets.map(s => short(s.url)).join(', ')}`
        : `Загружено файлов стилей: ${sheets.filter(s => s.text).length}`
  });

  items.push({
    id: 'shared',
    label: 'Все страницы оформлены одной общей таблицей стилей',
    ok: sheetUrls.length === 1 && ok.length >= 2,
    detail: sheetUrls.length > 1 ? `Разных файлов стилей: ${sheetUrls.length}` : ''
  });

  for (const chk of PAGE_CHECKS) {
    const bad = ok.filter(p => { try { return !chk.test(p.ctx); } catch { return true; } });
    items.push({
      id: chk.id,
      label: chk.label,
      ok: bad.length === 0,
      detail: bad.length ? `Не выполнено: ${bad.map(p => short(p.url)).join(', ')}` : ''
    });
  }

  /* Таблица стилей */
  for (const chk of CSS_CHECKS) {
    let good = false;
    try { good = Boolean(cssText.trim()) && Boolean(chk.test(parsed)); } catch { good = false; }
    let detail = '';
    if (!good) {
      if (!cssText.trim()) detail = 'Таблица стилей не загружена';
      else if (chk.detail) { try { detail = chk.detail(parsed) || ''; } catch { detail = ''; } }
    }
    items.push({ id: chk.id, label: chk.label, ok: good, detail });
  }

  /* Результат: отрисованная главная страница */
  const measure = createMeasurer(home.html, cssText, dir);
  try {
    const narrow = await measure(320);
    const wide = await measure(1280);

    const over320 = narrow.doc.documentElement.scrollWidth - narrow.width;
    items.push({
      id: 'overflow',
      label: 'При ширине 320 пикселей нет горизонтальной прокрутки',
      ok: over320 <= 1,
      detail: over320 > 1 ? `Страница шире окна на ${Math.round(over320)} пикселей` : ''
    });

    const TEXT = 'p, li, a, h1, h2, h3, h4, h5, h6, td, th, caption, figcaption, blockquote, summary, label, button';
    const visible = m => m.qa(TEXT).filter(el => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && (el.textContent || '').trim().length > 1;
    }).slice(0, 60);

    const lowLight = visible(wide).filter(el => readable(wide, el) < AA);
    const dark = await measure(1280, { theme: 'dark' });
    const lowDark = visible(dark).filter(el => readable(dark, el) < AA);
    items.push({
      id: 'contrast',
      label: 'Контраст текста и фона не ниже 4,5:1 в светлой и в тёмной теме',
      ok: lowLight.length === 0 && lowDark.length === 0,
      detail: lowLight.length || lowDark.length
        ? `Ниже порога элементов: светлая тема ${lowLight.length}, тёмная ${lowDark.length}`
        : ''
    });

    /* Раскладка меняется с шириной. Разметка в обоих окнах одна
       и та же, поэтому элементы сопоставляются по порядку в
       документе. Для каждого элемента с двумя и более видимыми
       детьми считается доля разных отметок сверху: столбец даёт
       единицу, ряд – долю меньше единицы. Требование выполнено,
       если хотя бы один блок в широком окне выстроился в ряд
       плотнее, чем в узком. */
    const ratios = m => m.qa('body *').map(el => {
      const kids = [...el.children].filter(ch => ch.getBoundingClientRect().height > 0);
      if (kids.length < 2) return null;
      return new Set(kids.map(x => Math.round(x.getBoundingClientRect().top))).size / kids.length;
    });
    const rNarrow = ratios(narrow);
    const rWide = ratios(wide);
    const changes = rNarrow.length === rWide.length &&
      rNarrow.some((v, i) => v != null && rWide[i] != null && rWide[i] < v - 0.01);
    items.push({
      id: 'responsive',
      label: 'Раскладка перестраивается: в узком окне блоки идут столбцом, в широком – в ряд',
      ok: changes,
      detail: changes ? '' : 'Между 320 и 1280 пикселями расположение блоков не изменилось'
    });

    const links = narrow.qa('header nav a, nav a');
    const small = links.filter(a => {
      const r = a.getBoundingClientRect();
      return r.height > 0 && r.height < TAP - 0.5;
    });
    items.push({
      id: 'tap',
      label: 'Ссылки навигации не меньше 44 пикселей в высоту при ширине 320',
      ok: links.length > 0 && small.length === 0,
      detail: links.length === 0 ? 'Ссылок навигации не нашлось' : small.length ? `Мелких целей: ${small.length}` : ''
    });
  } catch (err) {
    items.push({
      id: 'render',
      label: 'Страница отрисовалась для измерения',
      ok: false,
      detail: `Не удалось измерить страницу: ${err.message}`
    });
  } finally {
    measure.dispose();
  }

  return { pages: pages.map(p => ({ url: p.url, error: p.error || null })), items };
}
