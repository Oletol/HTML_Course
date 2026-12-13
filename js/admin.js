/* ==================================================================
   admin.js – панель преподавателя.

   Вход по почте и паролю учётной записи Firebase; доступ есть только
   у пользователя, чей UID записан в коллекции admins.
   Таблица студентов обновляется сама (onSnapshot), подробности
   по студенту и сводка по шагам загружаются по кнопке.
   Все тексты из базы выводятся через textContent – без innerHTML.

   Удаление студента (карточка студента, кнопка «Удалить студента»):
   стираются вложенные коллекции progress и eventBatches, затем сам
   документ students/{uid}. Firestore не удаляет вложенные коллекции
   вместе с документом, поэтому они чистятся отдельно, пакетами.
   Учётная запись входа (Authentication) из браузера не удаляется –
   это делается в консоли Firebase, панель об этом напоминает.

   Объединение профилей (карточка студента, «Объединить профили»):
   студент, регистрировавшийся дважды – скажем, дома и в аудитории, –
   получает два профиля с разными UID. Кнопка сводит их прогресс в один
   и удаляет лишний. Для записи в чужие документы преподавателю нужны
   правила из firebase/firestore.rules с isAdmin() в allow update и
   allow write; без них объединение завершится ошибкой и ничего не
   изменит, потому что лишний профиль удаляется последним.
   ================================================================== */

import {
  auth, db,
  signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut,
  doc, getDoc, collection, getDocs, query, where, onSnapshot, writeBatch, serverTimestamp
} from './firebase-init.js';
import { flatSteps } from '../content/index.js';
import { rich, toast, h } from './ui.js';

const $ = id => document.getElementById(id);
const steps = flatSteps();
const stepIndex = Object.fromEntries(steps.map((s, i) => [s.id, i]));
const TOTAL = steps.filter(s => s.ready).length; /* все опубликованные шаги всех модулей */
const ACTIVE_MS = 5 * 60 * 1000;

let students = [];
let unsubscribe = null;
let sortKey = 'displayName';
let sortDir = 1;
let stepsData = null;      /* { uid: { stepId: progress } } после загрузки сводки */
const labels = {};         /* stepId -> { checkId: label } */

/* ---------- Форматирование ---------- */
const toDate = v => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
function duration(sec = 0) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} мин`;
  return `${Math.floor(m / 60)} ч ${String(m % 60).padStart(2, '0')} мин`;
}
function when(d) {
  if (!d) return '–';
  const diff = Date.now() - d.getTime();
  if (diff < 60000) return 'только что';
  if (diff < 3600000) return `${Math.round(diff / 60000)} мин назад`;
  return d.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
const stepTitle = id => {
  const s = steps[stepIndex[id]];
  return s ? `${s.n}. ${s.title}` : '–';
};

async function loadLabels() {
  await Promise.all(steps.filter(s => s.file).map(async s => {
    try {
      const mod = await import(new URL(`../content/${s.file}`, import.meta.url));
      labels[s.id] = Object.fromEntries((mod.default.checks || []).map(c => [c.id, c.label]));
    } catch { labels[s.id] = {}; }
  }));
}

/* ==================================================================
   Вход
   ================================================================== */
const loginView = $('loginView');
const dashView = $('dashView');

onAuthStateChanged(auth, async user => {
  if (!user || user.isAnonymous) { showLogin(); return; }
  let adm;
  try {
    adm = await getDoc(doc(db, 'admins', user.uid));
  } catch (err) {
    $('adminError').textContent = `База данных не пускает: правила Firestore не опубликованы или устарели. Код ошибки: ${err.code || 'нет'}.`;
    await signOut(auth);
    return;
  }
  if (!adm.exists()) {
    $('adminError').textContent = `Учётная запись найдена, но её UID (${user.uid}) не записан в коллекции admins.`;
    await signOut(auth);
    return;
  }
  showDashboard();
});

function showLogin() {
  unsubscribe?.();
  dashView.hidden = true;
  loginView.hidden = false;
  $('email').focus();
}

$('adminForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('adminError').textContent = '';
  try {
    await signInWithEmailAndPassword(auth, $('email').value.trim(), $('password').value);
  } catch (err) {
    $('adminError').textContent = /invalid|wrong|user-not-found/.test(err.code || '')
      ? 'Неверная почта или пароль.'
      : 'Не удалось войти. Проверьте подключение к интернету.';
  }
});

$('btnReset').addEventListener('click', async () => {
  const email = $('email').value.trim();
  if (!email) { $('adminError').textContent = 'Введите почту, на неё придёт ссылка для нового пароля.'; $('email').focus(); return; }
  try {
    await sendPasswordResetEmail(auth, email);
    $('adminError').textContent = 'Письмо со ссылкой для нового пароля отправлено. Проверьте и папку «Спам».';
  } catch {
    $('adminError').textContent = 'Не удалось отправить письмо. Проверьте адрес.';
  }
});

$('btnLogout').addEventListener('click', () => signOut(auth));

/* ==================================================================
   Панель
   ================================================================== */
async function showDashboard() {
  loginView.hidden = true;
  dashView.hidden = false;
  loadLabels();
  const snap = await getDocs(collection(db, 'groups'));
  const select = $('groupSelect');
  select.replaceChildren(...snap.docs.map(d => h('option', { value: d.id }, `${d.id}${d.data().title ? ' – ' + d.data().title : ''}`)));
  const saved = localStorage.getItem('html-sandbox:admin-group');
  if (saved && snap.docs.some(d => d.id === saved)) select.value = saved;
  select.onchange = () => { localStorage.setItem('html-sandbox:admin-group', select.value); watchGroup(select.value); };
  if (select.value) watchGroup(select.value);
  else $('studentsNote').textContent = 'Групп пока нет. Добавьте документ в коллекцию groups в консоли Firebase.';
}

function watchGroup(group) {
  unsubscribe?.();
  stepsData = null;
  $('stepsTable').hidden = true;
  $('liveState').textContent = 'подключение…';
  unsubscribe = onSnapshot(query(collection(db, 'students'), where('group', '==', group)), snap => {
    students = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
    $('liveState').textContent = 'обновляется автоматически';
    render();
  }, err => {
    $('liveState').textContent = '';
    $('studentsNote').textContent = `Не удалось загрузить студентов: ${err.code || err.message}. Проверьте, опубликованы ли правила Firestore.`;
  });
}

/* ---------- Таблица студентов ---------- */
function sortValue(s, key) {
  if (key === 'lastSeen') return toDate(s.lastSeenAt)?.getTime() || 0;
  if (key === 'currentStep') return stepIndex[s.currentStep] ?? -1;
  if (key === 'displayName') return (s.displayName || '').toLowerCase();
  return Number(s[key]) || 0;
}

function render() {
  const q = $('search').value.trim().toLowerCase();
  const list = students
    .filter(s => !q || (s.displayName || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q))
    .sort((a, b) => {
      const x = sortValue(a, sortKey), y = sortValue(b, sortKey);
      return (x > y ? 1 : x < y ? -1 : 0) * sortDir;
    });

  const now = Date.now();
  const active = students.filter(s => now - (toDate(s.lastSeenAt)?.getTime() || 0) < ACTIVE_MS).length;
  const avg = students.length ? students.reduce((a, s) => a + (s.completedSteps || 0), 0) / students.length : 0;
  $('kpiStudents').textContent = students.length;
  $('kpiActive').textContent = active;
  $('kpiAvg').textContent = students.length ? avg.toFixed(1).replace('.', ',') : '–';
  $('kpiSolution').textContent = students.reduce((a, s) => a + (s.solutionUsed || 0), 0);

  $('studentsBody').replaceChildren(...list.map(s => {
    const last = toDate(s.lastSeenAt);
    const live = last && now - last.getTime() < ACTIVE_MS;
    const pct = Math.round(((s.completedSteps || 0) / TOTAL) * 100);
    return h('tr', {},
      h('th', { scope: 'row' },
        h('button', { type: 'button', class: 'student-link', onclick: () => openStudent(s) }, s.displayName || 'Без имени'),
        /* Профиль без email: студент не войдёт с другого устройства и не восстановит пароль */
        s.email ? null : h('span', { class: 'badge badge--warn',
          title: 'Email к профилю не привязан: вход только в том браузере, где студент начал, пароль восстановить нельзя' }, 'без email')),
      h('td', {}, h('span', { class: 'mini-bar', 'aria-hidden': 'true' }, h('span', { style: `width:${pct}%` })), `${s.completedSteps || 0} из ${TOTAL}`),
      h('td', {}, stepTitle(s.currentStep)),
      h('td', { class: 'num' }, duration(s.totalActiveSec)),
      h('td', { class: 'num' }, String(s.totalAttempts || 0)),
      h('td', { class: 'num' }, String(s.totalFailed || 0)),
      h('td', { class: 'num' }, s.solutionUsed ? h('span', { class: 'badge badge--warn' }, `${s.solutionUsed}`) : '0'),
      h('td', { class: 'num' }, s.pasteBlocked ? h('span', { class: 'badge badge--err' }, `${s.pasteBlocked}`) : '0'),
      h('td', {}, live ? h('span', { class: 'dot-live', 'aria-hidden': 'true' }) : null, when(last))
    );
  }));
  $('studentsNote').textContent = students.length ? '' : 'В этой группе пока нет студентов. Они появятся здесь, как только войдут в песочницу.';
}

$('search').addEventListener('input', render);
document.querySelectorAll('.sort').forEach(btn => btn.addEventListener('click', () => {
  const key = btn.dataset.key;
  sortDir = key === sortKey ? -sortDir : (key === 'displayName' ? 1 : -1);
  sortKey = key;
  document.querySelectorAll('.sort').forEach(b => b.removeAttribute('aria-sort'));
  btn.setAttribute('aria-sort', sortDir === 1 ? 'ascending' : 'descending');
  render();
}));

/* ---------- Карточка студента ---------- */
async function loadProgress(uid) {
  const snap = await getDocs(collection(db, 'students', uid, 'progress'));
  return Object.fromEntries(snap.docs.map(d => [d.id, d.data()]));
}

const STATUS = {
  completed: ['пройден', 'badge--ok'],
  practice_done: ['практика выполнена, тест нет', 'badge--warn'],
  in_progress: ['в работе', 'badge--muted']
};

function topFailed(stepId, map, n = 3) {
  return Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, n)
    .map(([id, count]) => ({ label: labels[stepId]?.[id] || id, count }));
}

async function openStudent(s) {
  const dlg = $('studentDialog');
  const body = h('div', { class: 'dialog__body' },
    h('p', { class: 'dialog__eyebrow' }, `Группа ${s.group}`),
    h('h2', { class: 'dialog__title', id: 'studentTitle' }, s.displayName || 'Без имени'),
    h('p', {}, `Пройдено ${s.completedSteps || 0} из ${TOTAL}. Время ${duration(s.totalActiveSec)}. Последняя активность: ${when(toDate(s.lastSeenAt))}.`),
    /* Вход студента: по нему видно, сможет ли он войти с другого устройства и восстановить пароль */
    h('p', { class: s.email ? null : 'dialog__warn' }, s.email
      ? `Вход: ${s.email}. Пароль студент меняет сам кнопкой «Забыли пароль?» на странице входа.`
      : 'Email к профилю не привязан: студент войдёт только в том браузере, где начал, и пароль восстановить не сможет. Попросите его открыть страницу входа на том же устройстве и задать email с паролем в блоке «Вход с других устройств».'),
    h('p', {}, 'Загрузка…'));
  const foot = h('div', { class: 'dialog__foot' });
  /* Обычный подвал: «Закрыть» и «Удалить студента» */
  const footDefault = () => foot.replaceChildren(
    h('button', { class: 'btn', type: 'button', onclick: () => dlg.close() }, 'Закрыть'),
    h('button', { class: 'btn btn--quiet', type: 'button', onclick: footMerge }, 'Объединить профили'),
    h('button', { class: 'btn btn--danger-quiet dialog__foot-end', type: 'button', onclick: footConfirm }, 'Удалить студента'));

  /* Присоединить к этому профилю другой профиль того же студента */
  function footMerge() {
    const others = students.filter(o => o.uid !== s.uid)
      .sort((a, b) => (a.displayName || '').localeCompare(b.displayName || '', 'ru'));
    if (!others.length) {
      foot.replaceChildren(
        h('p', { class: 'dialog__warn' }, 'В этой группе больше нет профилей. Если второй профиль студента записан в другую группу, сначала выберите её в списке групп.'),
        h('button', { class: 'btn', type: 'button', onclick: footDefault }, 'Назад'));
      return;
    }
    const select = h('select', { class: 'field__input' },
      h('option', { value: '' }, 'Какой профиль присоединить'),
      ...others.map(o => h('option', { value: o.uid },
        `${o.displayName || 'Без имени'} – ${o.completedSteps || 0} из ${TOTAL}, ${o.email || 'без email'}`)));
    const msg = h('p', { class: 'dialog__warn', role: 'status' });
    const go = h('button', { class: 'btn btn--primary', type: 'button', disabled: true }, 'Объединить');
    const chosen = () => others.find(o => o.uid === select.value) || null;

    select.addEventListener('change', () => {
      const from = chosen();
      if (!from) { msg.textContent = ''; go.disabled = true; return; }
      /* Вход нельзя потерять: профиль с email должен оставаться, а не присоединяться */
      if (from.email && !s.email) {
        msg.textContent = `У профиля «${from.displayName || 'Без имени'}» есть вход по ${from.email}, а у этого входа нет. Объединять надо в обратную сторону, иначе студент останется без входа: закройте карточку, откройте «${from.displayName || 'Без имени'}» и присоедините к нему этот профиль.`;
        go.disabled = true;
        return;
      }
      msg.textContent = `Шаги профиля «${from.displayName || 'Без имени'}» (${from.completedSteps || 0} из ${TOTAL}) перейдут в «${s.displayName || 'Без имени'}»: счётчики сложатся, у каждого шага останется лучший статус. Профиль «${from.displayName || 'Без имени'}» будет удалён, отменить это нельзя.`
        + (from.email ? ` Вход по ${from.email} перестанет работать – удалите эту учётную запись в консоли Firebase, Authentication, вкладка Users.` : '')
        + (s.email ? '' : ' Ни к одному профилю не привязан email: после объединения попросите студента задать его на том устройстве, где он занимается.');
      go.disabled = false;
    });

    go.addEventListener('click', async () => {
      const from = chosen();
      if (!from) return;
      go.disabled = select.disabled = true;
      go.textContent = 'Объединяю…';
      try {
        const res = await mergeStudents(s, from);
        dlg.close();
        toast(`Профили объединены: в «${s.displayName || 'Без имени'}» теперь ${res.completed} из ${TOTAL} пройденных шагов.`, 7000);
      } catch (err) {
        console.warn(err);
        msg.textContent = `Не удалось объединить: ${err.code || err.message}. Если это отказ базы, опубликуйте правила из firebase/firestore.rules – преподавателю нужно право записи. Прогресс обоих профилей на месте.`;
        go.disabled = select.disabled = false;
        go.textContent = 'Объединить';
      }
    });

    foot.replaceChildren(msg, select, go, h('button', { class: 'btn', type: 'button', onclick: footDefault }, 'Отмена'));
    select.focus();
  }
  /* Подтверждение прямо в подвале, без системного окна */
  function footConfirm() {
    const yes = h('button', { class: 'btn btn--danger', type: 'button' }, 'Да, удалить');
    const no = h('button', { class: 'btn', type: 'button', onclick: footDefault }, 'Отмена');
    const msg = h('p', { class: 'dialog__warn', role: 'alert' },
      `Удалить профиль «${s.displayName || 'Без имени'}» вместе с прогрессом и статистикой? Отменить это будет нельзя.`);
    yes.addEventListener('click', async () => {
      yes.disabled = no.disabled = true;
      yes.textContent = 'Удаление…';
      try {
        await deleteStudent(s.uid);
        dlg.close();
        toast(s.email
          ? `Студент удалён. Чтобы освободить email ${s.email}, удалите его также в консоли Firebase: Authentication, вкладка Users.`
          : 'Студент удалён.', s.email ? 9000 : 3200);
      } catch (err) {
        console.warn(err);
        msg.textContent = `Не удалось удалить: ${err.code || err.message}. Проверьте, опубликованы ли правила Firestore.`;
        yes.disabled = no.disabled = false;
        yes.textContent = 'Да, удалить';
      }
    });
    foot.replaceChildren(msg, yes, no);
    no.focus();
  }
  footDefault();
  dlg.replaceChildren(body, foot);
  dlg.showModal();

  let prog;
  try { prog = stepsData?.[s.uid] || await loadProgress(s.uid); }
  catch (err) { body.lastChild.textContent = `Не удалось загрузить: ${err.code || err.message}`; return; }

  const rows = steps.filter(st => prog[st.id]).map(st => {
    const p = prog[st.id];
    const [text, cls] = STATUS[p.status] || ['–', 'badge--muted'];
    const errs = topFailed(st.id, p.failedChecks);
    return h('tr', {},
      h('th', { scope: 'row' }, `${st.moduleId === 'html' ? '' : st.moduleTitle + ', '}${st.n}. ${st.title}`),
      h('td', {}, h('span', { class: `badge ${cls}` }, text),
        p.checkSkipped ? h('span', { class: 'badge badge--warn', title: 'Практика засчитана без полного прохождения проверки (много попыток или код в целом верный)' }, 'засчитан без проверки') : null,
        p.quizSkipped ? h('span', { class: 'badge badge--warn', title: 'Тест засчитан после нескольких неудачных попыток' }, 'тест засчитан без прохождения') : null),
      h('td', { class: 'num' }, duration(p.activeSec)),
      h('td', { class: 'num' }, `${p.checkAttempts || 0} / ${p.failedAttempts || 0}`),
      h('td', { class: 'num' }, p.quizAttempts ? `${Math.round((p.quizBestScore || 0) * 100)} % за ${p.quizAttempts}` : '–'),
      h('td', {}, p.solutionUsed ? h('span', { class: 'badge badge--warn' }, 'да') : 'нет'),
      h('td', {}, errs.length ? errs.map(e => h('div', {}, rich(e.label), ` – ${e.count}`)) : '–'),
      h('td', {}, p.finalCode ? h('button', { class: 'btn btn--small', type: 'button', onclick: () => showCode(body, st, p) }, 'Код') : '–')
    );
  });

  /* Итоговая работа: ссылки и автопроверка */
  const sub = prog['html-19'];
  const safeLink = url => (/^https:\/\/\S+$/i.test(url || '') ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, url) : '–');
  const submission = sub ? h('div', { class: 'panel', style: 'margin: 12px 0' },
    h('h3', { style: 'margin:0 0 8px' }, 'Итоговая работа'),
    h('p', { style: 'margin:0 0 4px' }, 'Сайт: ', safeLink(sub.siteUrl)),
    h('p', { style: 'margin:0 0 4px' }, 'Репозиторий: ', safeLink(sub.repoUrl)),
    h('p', { style: 'margin:0' }, sub.autoCheck
      ? `Автопроверка: ${sub.autoCheck.passed} из ${sub.autoCheck.total}, ${when(toDate(sub.autoCheck.at))}. Самопроверка: отмечено пунктов – ${Object.values(sub.checklist || {}).filter(Boolean).length} из 8.`
      : 'Автопроверка не запускалась.')) : null;

  body.lastChild.replaceWith(
    ...(submission ? [submission] : []),
    rows.length
      ? h('div', { class: 'table-wrap' }, h('table', { class: 'tbl' },
          h('thead', {}, h('tr', {}, ...['Шаг', 'Статус', 'Время', 'Проверок / ошибок', 'Тест', 'Решение вставлено', 'Частые ошибки', 'Сданный код']
            .map(t => h('th', { scope: 'col' }, t)))),
          h('tbody', {}, rows)))
      : h('p', {}, 'Студент ещё не начал ни одного шага.'),
    h('div', { id: 'codeSlot' })
  );
}

/* ---------- Объединение двух профилей одного студента ---------- */
/* Как сводятся шаги: счётчики складываются, лучшие значения берутся по
   максимуму, статус шага – самый высокий из двух, а код, ссылки и
   автопроверка – из того профиля, где статус выше. */
const SUM_KEYS = ['activeSec', 'checkAttempts', 'failedAttempts', 'pasteBlocked', 'copyBlocked',
  'solutionInserted', 'quizAttempts', 'autoCheckRuns'];
const MAX_KEYS = ['quizBestScore', 'hintLevelMax'];
const EARLIEST_KEYS = ['createdAt', 'startedAt', 'completedAt'];
const LATEST_KEYS = ['lastActivityAt', 'lastQuizAt', 'linksSavedAt'];
const RANK = { in_progress: 1, practice_done: 2, completed: 3 };

function mergeStep(keep, add) {
  if (!add) return { ...keep };
  if (!keep) return { ...add };
  /* Основа – шаг с более высоким статусом: из него код, ссылки, автопроверка */
  const [top, low] = (RANK[add.status] || 0) > (RANK[keep.status] || 0) ? [add, keep] : [keep, add];
  const out = { ...low, ...top };
  SUM_KEYS.forEach(k => {
    const sum = (Number(keep[k]) || 0) + (Number(add[k]) || 0);
    if (sum) out[k] = sum;
  });
  MAX_KEYS.forEach(k => {
    const vals = [keep[k], add[k]].filter(v => Number.isFinite(v));
    if (vals.length) out[k] = Math.max(...vals);
  });
  EARLIEST_KEYS.forEach(k => {
    const vals = [keep[k], add[k]].filter(Boolean).map(String).sort();
    if (vals.length) out[k] = vals[0];
  });
  LATEST_KEYS.forEach(k => {
    const vals = [keep[k], add[k]].filter(Boolean).map(String).sort();
    if (vals.length) out[k] = vals[vals.length - 1];
  });
  out.solutionUsed = !!(keep.solutionUsed || add.solutionUsed);
  out.checkSkipped = !!(keep.checkSkipped || add.checkSkipped);
  out.quizSkipped = !!(keep.quizSkipped || add.quizSkipped);
  const failed = { ...(keep.failedChecks || {}) };
  Object.entries(add.failedChecks || {}).forEach(([k, v]) => { failed[k] = (failed[k] || 0) + v; });
  if (Object.keys(failed).length) out.failedChecks = failed;
  delete out.updatedAt;
  return out;
}

/* Порядок важен: сначала пишем объединённый прогресс, затем сводку,
   затем перечитываем записанное и только после этого удаляем лишний
   профиль. Если на любом шаге база откажет, оба профиля останутся целы. */
async function mergeStudents(keep, drop) {
  const [keepProg, dropProg] = await Promise.all([loadProgress(keep.uid), loadProgress(drop.uid)]);
  const ids = [...new Set([...Object.keys(keepProg), ...Object.keys(dropProg)])];
  const merged = {};
  ids.forEach(id => { merged[id] = mergeStep(keepProg[id], dropProg[id]); });

  for (let i = 0; i < ids.length; i += 450) {
    const batch = writeBatch(db);
    ids.slice(i, i + 450).forEach(id => batch.set(doc(db, 'students', keep.uid, 'progress', id),
      { ...merged[id], group: keep.group, updatedAt: serverTimestamp() }));
    await batch.commit();
  }

  /* Сводка считается по тем же правилам, что и в песочнице */
  const all = Object.values(merged);
  const sum = k => all.reduce((a, p) => a + (Number(p[k]) || 0), 0);
  const fresher = (toDate(drop.lastSeenAt)?.getTime() || 0) > (toDate(keep.lastSeenAt)?.getTime() || 0) ? drop : keep;
  const summary = {
    completedSteps: all.filter(p => p.status === 'completed').length,
    totalActiveSec: sum('activeSec'),
    totalAttempts: sum('checkAttempts'),
    totalFailed: sum('failedAttempts'),
    pasteBlocked: sum('pasteBlocked'),
    copyBlocked: sum('copyBlocked'),
    solutionUsed: all.filter(p => p.solutionUsed).length,
    currentStep: fresher.currentStep || keep.currentStep || null,
    lastSeenAt: fresher.lastSeenAt || null
  };
  /* Email не переносим: учётная запись входа принадлежит удаляемому UID,
     и чужой адрес в профиле обещал бы вход, которого нет. */
  const sumBatch = writeBatch(db);
  sumBatch.set(doc(db, 'students', keep.uid), summary, { merge: true });
  await sumBatch.commit();

  const written = await loadProgress(keep.uid);
  if (Object.keys(written).length < ids.length) {
    throw new Error('прогресс скопирован не полностью, лишний профиль оставлен');
  }
  await deleteStudent(drop.uid);
  if (stepsData) stepsData[keep.uid] = written;
  return { steps: ids.length, completed: summary.completedSteps };
}

/* Удалить студента: сначала вложенные коллекции, затем документ.
   В одном пакете Firestore – не больше 500 операций. */
async function deleteStudent(uid) {
  for (const sub of ['progress', 'eventBatches']) {
    const snap = await getDocs(collection(db, 'students', uid, sub));
    for (let i = 0; i < snap.docs.length; i += 450) {
      const batch = writeBatch(db);
      snap.docs.slice(i, i + 450).forEach(d => batch.delete(d.ref));
      await batch.commit();
    }
  }
  const batch = writeBatch(db);
  batch.delete(doc(db, 'students', uid));
  await batch.commit();
  if (stepsData) delete stepsData[uid];
  /* Таблица обновится сама: onSnapshot получит удаление */
}

function showCode(body, st, p) {
  const slot = body.querySelector('#codeSlot');
  slot.replaceChildren(
    h('h3', {}, `Код, сданный на шаге «${st.title}» (${st.moduleTitle})`),
    ...(p.finalCss != null ? [h('p', {}, 'index.html')] : []),
    h('pre', { class: 'code-view' }, p.finalCode),
    ...(p.finalCss != null ? [h('p', {}, 'style.css'), h('pre', { class: 'code-view' }, p.finalCss)] : []));
  slot.scrollIntoView({ block: 'nearest' });
}

/* ---------- Сводка по шагам ---------- */
$('btnSteps').addEventListener('click', async () => {
  const btn = $('btnSteps');
  btn.disabled = true;
  btn.textContent = 'Загрузка…';
  try {
    stepsData = {};
    await Promise.all(students.map(async s => { stepsData[s.uid] = await loadProgress(s.uid); }));
    renderSteps();
  } catch (err) {
    toast(`Не удалось загрузить сводку: ${err.code || err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Обновить сводку';
  }
});

function renderSteps() {
  const all = Object.values(stepsData);
  const rows = steps.filter(s => s.ready).map(st => {
    const ps = all.map(p => p[st.id]).filter(Boolean);
    const done = ps.filter(p => p.status === 'completed');
    const avg = (arr, k) => (arr.length ? arr.reduce((a, p) => a + (Number(p[k]) || 0), 0) / arr.length : 0);
    const failed = {};
    ps.forEach(p => Object.entries(p.failedChecks || {}).forEach(([k, v]) => { failed[k] = (failed[k] || 0) + v; }));
    const errs = topFailed(st.id, failed);
    return h('tr', {},
      h('th', { scope: 'row' }, `${st.n}. ${st.title}`),
      h('td', { class: 'num' }, String(ps.length)),
      h('td', { class: 'num' }, String(done.length)),
      h('td', { class: 'num' }, ps.length ? avg(ps, 'checkAttempts').toFixed(1).replace('.', ',') : '–'),
      h('td', { class: 'num' }, ps.length ? duration(avg(ps, 'activeSec')) : '–'),
      h('td', { class: 'num' }, String(ps.filter(p => p.solutionUsed).length)),
      h('td', {}, errs.length ? errs.map(e => h('div', {}, rich(e.label), ` – ${e.count}`)) : '–')
    );
  });
  $('stepsBody').replaceChildren(...rows);
  $('stepsTable').hidden = false;
}

/* ---------- Выгрузка CSV ---------- */
function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

$('btnCsv').addEventListener('click', async () => {
  if (!stepsData) {
    toast('Загружаю прогресс по шагам для выгрузки…');
    stepsData = {};
    await Promise.all(students.map(async s => { stepsData[s.uid] = await loadProgress(s.uid); }));
    renderSteps();
  }
  const head = ['Студент', 'Email', 'Группа', 'Шаг', 'Название шага', 'Статус', 'Время, мин', 'Проверок', 'Ошибок',
    'Лучший результат теста, %', 'Попыток теста', 'Решение вставлено', 'Попытки вставки', 'Попытки копирования', 'Уровень подсказки',
    'Сайт', 'Репозиторий', 'Автопроверка'];
  const lines = [head];
  students.forEach(s => steps.filter(st => st.ready).forEach(st => {
    const p = stepsData[s.uid]?.[st.id];
    if (!p) return;
    lines.push([s.displayName, s.email || '', s.group, st.n, st.title, p.status, Math.round((p.activeSec || 0) / 60),
      p.checkAttempts || 0, p.failedAttempts || 0, p.quizBestScore != null ? Math.round(p.quizBestScore * 100) : '',
      p.quizAttempts || 0, p.solutionUsed ? 'да' : 'нет', p.pasteBlocked || 0, p.copyBlocked || 0, p.hintLevelMax || 0,
      p.siteUrl || '', p.repoUrl || '', p.autoCheck ? `${p.autoCheck.passed} из ${p.autoCheck.total}` : '']);
  }));
  /* Точка с запятой и BOM – чтобы Excel с русскими настройками открыл файл без мастера импорта */
  const csv = '\ufeff' + lines.map(r => r.map(csvCell).join(';')).join('\r\n');
  const a = h('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })),
    download: `html-course-${$('groupSelect').value}-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
});
