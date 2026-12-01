/* ==================================================================
   content/css/shared.js – общие помощники для шагов модулей CSS.

   Шаг CSS описывает два файла: files: ['html', 'css'].
   starter: { html: 'previous' | 'html-module', css: 'previous' | '' }
     'html-module' – код, сданный на последнем учебном шаге модуля HTML;
     'previous'    – код, сданный на предыдущем шаге модуля CSS.
   solution(ctx) возвращает { html, css }.
   ================================================================== */

import { BASE_PAGE } from './base-page.js';
import { diagnoseCss } from '../../js/cssvalidator.js';
export { BASE_PAGE };

/* Правила, у которых хотя бы один селектор проходит проверку */
export function rulesFor(c, test) {
  const t = typeof test === 'string' ? (s => s.trim() === test) : test instanceof RegExp ? (s => test.test(s)) : test;
  return c.css.rules.filter(r => r.selectors.some(t));
}

/* Объявление свойства в правилах для селектора (последнее по порядку) */
export function declFor(c, selector, prop) {
  const list = rulesFor(c, selector).flatMap(r => r.decls.filter(d => d.prop.toLowerCase() === prop));
  return list[list.length - 1] || null;
}

export const cssLine = (c, re) => {
  const l = c.css.lineOf(re);
  return l ? { file: 'css', line: l } : null;
};
export const htmlLine = (c, re) => {
  const l = c.html.lineOf(re);
  return l ? { file: 'html', line: l } : null;
};

/* Последняя строка таблицы стилей – запасная привязка требования */
export const lastLine = c => ({ file: 'css', line: Math.max(1, c.css.text.split('\n').length) });

/* Требование «таблица стилей без синтаксических ошибок» проверяет
   слой диагностики; здесь – «подключение style.css на месте». */
export const STYLE_LINK = /<link\b[^>]*rel\s*=\s*["']?[^"'>]*stylesheet[^>]*href\s*=\s*["']?(?:\.\/)?style\.css|<link\b[^>]*href\s*=\s*["']?(?:\.\/)?style\.css[^>]*rel\s*=\s*["']?[^"'>]*stylesheet/i;

export const linked = {
  id: 'linked',
  label: 'Таблица стилей подключена: `<link rel="stylesheet" href="style.css">` в `head`',
  test: c => c.html.qa('head > link').some(l => /(^|\s)stylesheet(\s|$)/i.test(l.getAttribute('rel') || '') &&
    /^(\.\/)?style\.css$/.test((l.getAttribute('href') || '').trim())),
  where: c => htmlLine(c, /<\/head\s*>/i),
  hints: [
    'Стили из вкладки `style.css` применяются, только если страница подключает этот файл.',
    'В `head` нужен пустой элемент `link` с двумя атрибутами: `rel="stylesheet"` и `href="style.css"`.',
    'Образец: `<link rel="stylesheet" href="style.css">` перед строкой `</head>`.'
  ]
};

/* Требование «таблица стилей без синтаксических ошибок» – общее для шагов,
   начиная со второго (в шаге 1 оно записано внутри шага) */
export const syntax = {
  id: 'syntax',
  label: 'В таблице стилей нет синтаксических ошибок',
  test: c => c.css.text.trim().length > 0 && diagnoseCss(c.css.text).length === 0,
  where: c => { const e = diagnoseCss(c.css.text)[0]; return e ? { file: 'css', line: e.line } : null; },
  hints: [
    'Песочница нашла ошибку в записи правил: она отмечена в списке «Что исправить».',
    'Проверьте по порядку: селектор, открывающая скобка, объявления вида `свойство: значение;`, закрывающая скобка.',
    'Образец правила: `p {` на первой строке, `line-height: 1.5;` на второй, `}` на третьей.'
  ]
};

/* Селектор без содержимого скобок и кавычек – для разбора его устройства */
export function selectorSkeleton(sel) {
  return String(sel)
    .replace(/"[^"]*"|'[^']*'/g, '""')
    .replace(/\[[^\]]*\]/g, '[]')
    .replace(/\([^()]*\)/g, '()');
}

/* Есть ли в селекторе обращение по id */
export const hasIdSelector = sel => /#[-_a-zA-Z\u00A0-\uFFFF\\]/.test(
  String(sel).replace(/"[^"]*"|'[^']*'/g, '""').replace(/\[[^\]]*\]/g, '[]'));

/* Есть ли в селекторе комбинатор: пробел, >, + или ~ */
export const hasCombinator = sel => /[\s>+~]/.test(selectorSkeleton(sel).trim());

/* Элементы отрисованной страницы, которые выбирает селектор; ошибка в селекторе – пустой список */
export function pick(m, sel) {
  try { return m.qa(sel); } catch { return []; }
}

/* Лежит ли правило в каскадном слое с этим именем (в том числе внутри @media слоя) */
export const inLayer = (rule, name) =>
  (rule.context || []).some(p => new RegExp(`^@layer\\s+${name}\\s*$`, 'i').test(p.trim()));

/* Правило вне всех каскадных слоёв */
export const unlayered = rule => !(rule.context || []).some(p => /^@layer\b/i.test(p.trim()));

/* Селектор, которым объявляют токены всей страницы */
const ROOT_SEL = /^(:root|html|html:root|:where\(:root\)|:root:where\(html\))$/i;
export const isRootRule = r => (r?.selectors || []).some(s => ROOT_SEL.test(s.trim()));

/* Токены, объявленные на :root в слое base */
export const baseTokens = c => c.css.rules
  .filter(r => isRootRule(r) && inLayer(r, 'base'))
  .flatMap(r => r.decls.filter(d => d.prop.startsWith('--')));

/* Цвет, который браузер вычислит для значения value, в виде строки rgb(…) */
export function computedColor(m, value) {
  const probe = m.doc.createElement('span');
  probe.style.color = '';
  probe.style.color = value;
  if (!probe.style.color) return null;
  m.doc.body.append(probe);
  const out = m.cs(probe).color;
  probe.remove();
  return out;
}

/* Добавить класс абзацу, который в документе стоит под номером index
   среди всех открывающих тегов <p> (комментарии пропускаются) */
export function addClassToParagraph(html, index, cls) {
  const re = /<!--[\s\S]*?-->|<p\b([^>]*)>/gi;
  let n = -1, m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    if (++n !== index) continue;
    const attrs = m[1];
    const has = attrs.match(/\sclass\s*=\s*(["'])(.*?)\1/i);
    let tag;
    if (has) {
      if (new RegExp(`(^|\\s)${cls}(\\s|$)`).test(has[2])) return html;
      tag = `<p${attrs.replace(has[0], ` class="${`${has[2].trim()} ${cls}`.trim()}"`)}>`;
    } else {
      tag = `<p class="${cls}"${attrs}>`;
    }
    return html.slice(0, m.index) + tag + html.slice(m.index + m[0].length);
  }
  return html;
}

/* Вставить строку перед </head> */
export function addToHead(html, line) {
  return html.replace(/\n?([ \t]*)<\/head\s*>/i, (m, pad) => `\n${pad}  ${line}\n${pad}</head>`);
}

/* Цвет, вычисленный браузером, в виде { r, g, b, a } */
export function rgbOf(value) {
  const m = String(value || '').match(/rgba?\(([^)]+)\)/i);
  if (!m) return null;
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
}

/* Убрать из таблицы стилей перечисленные объявления, а вместе с ними –
   правила, которые остались без объявлений: их место занимают новые
   правила шага. Комментарии при разборе заменяются пробелами с
   сохранением переводов строки, поэтому номера строк совпадают с
   исходным текстом и строки можно удалять по номеру. */
export function stripDecls(css, decls) {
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
