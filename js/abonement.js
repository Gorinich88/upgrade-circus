// Перевірка абонемента (українська та англійська версії)
(function () {
'use strict';
// ===== НАЛАШТУВАННЯ =====
// 1. Адреса вебзастосунку Google (файл Code.gs). Закінчується на /exec.
//    З нею сторінка отримує дані лише однієї дитини й працює навіть з комп'ютера.
const API_URL = 'https://script.google.com/macros/s/AKfycbyhbMdxjNAfHOM70nVq_XKffaVfAAlyWcuAjn4kj6zqjij3NHeNhELsitoE5QC1uKqZhg/exec';
// 2. Запасний варіант, якщо API_URL порожній: опублікована таблиця у форматі CSV.
const CSV_URL = '';
const SOON_DAYS = 3;     // за скільки днів до оплати попереджати
const SOON_LESSONS = 1;  // при якому залишку занять попереджати

// Колонки шукаються за назвою у першому рядку, порядок не важливий.
const COLUMNS = {
  name:   h => /прізвище/.test(h),
  left:   h => /залишок/.test(h),
  paid:   h => /^сплачено/.test(h),
  due:    h => /^(дата сплати|сплатити до)/.test(h),
  status: h => /^статус/.test(h)
};

const $ = id => document.getElementById(id);
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
// Ім'я порівнюється без урахування регістру, виду апострофа та порядку слів
const nameKey = s => clean(s).toLowerCase().replace(/[’ʼ`´‘"]/g, "'").split(' ').sort().join(' ');

function parseCsv(text) {
  const rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { rows[rows.length - 1].push(cell); cell = ''; }
    else if (c === '\n') { rows[rows.length - 1].push(cell); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

function parseDate(s) {
  const m = clean(s).match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return null;
  const d = new Date(+m[3], m[2] - 1, +m[1]);
  return d.getMonth() === m[2] - 1 ? d : null;
}
const MONTHS = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];
const formatDate = d => EN ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
                           : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
function daysUntil(d) {
  const t = new Date();
  return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(t.getFullYear(), t.getMonth(), t.getDate())) / 864e5);
}
function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  return `${n} ${a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many}`;
}
const daysText = n => EN ? `${n} ${n === 1 ? 'day' : 'days'}` : plural(n, 'день', 'дні', 'днів');
const lessonsText = n => EN ? `${n} ${n === 1 ? 'class' : 'classes'}` : plural(n, 'заняття', 'заняття', 'занять');

// Усі написи: українська та англійська (мова береться з <html lang>)
const EN = document.documentElement.lang === 'en';
const TEXT = EN ? {
  payTitle: 'Payment is due', payPast: d => `The payment date was ${d}. If you have already paid, please tell the coach so the record can be updated.`,
  until: d => `Pay by ${d}.`, noLessons: 'No classes left', buyNext: 'Please pay for the next membership.',
  today: 'Payment is due today', soon: 'Payment is due soon', soonNote: n => `${daysText(n)} left.`,
  ending: 'The membership is running out', endingNote: n => `${lessonsText(n)} left.`,
  single: 'Single classes', singleNote: 'Each class is paid for separately.', unlimited: 'Unlimited membership',
  active: 'The membership is active', activeNote: n => `${daysText(n)} until the next payment.`,
  paid: 'Paid on', due: 'Pay by', left: 'Classes left', empty: 'Not specified',
  words: { 'безлім': 'unlimited', 'разове': 'single class' },
  enterName: "Enter the child's surname and first name.", searching: 'Searching…',
  notFound: 'Student not found. Check that the name is written in Ukrainian, exactly as in the class register.',
  local: 'Google does not give the data to a page opened from a computer folder. Open this page on the website.',
  error: 'Could not load the data. Check your internet connection and try again.'
} : {
  payTitle: 'Час сплатити абонемент', payPast: d => `Дата оплати була ${d}. Якщо ви вже сплатили, повідомте тренера, щоб він оновив дані.`,
  until: d => `Сплатити до ${d}.`, noLessons: 'Заняття закінчилися', buyNext: 'Сплатіть наступний абонемент.',
  today: 'Сьогодні день оплати', soon: 'Скоро оплата', soonNote: n => `До оплати ${daysText(n)}.`,
  ending: 'Абонемент закінчується', endingNote: n => `Залишок: ${lessonsText(n)}.`,
  single: 'Разове заняття', singleNote: 'Оплата за кожне заняття окремо.', unlimited: 'Безлімітний абонемент',
  active: 'Абонемент активний', activeNote: n => `До наступної оплати ${daysText(n)}.`,
  paid: 'Сплачено', due: 'Сплатити до', left: 'Залишилося занять', empty: 'Не вказано', words: {},
  enterName: "Введіть прізвище та ім'я.", searching: 'Шукаю…',
  notFound: "Учня не знайдено. Перевірте, чи прізвище та ім'я написані так само, як у журналі.",
  local: 'Google не віддає дані сторінці, відкритій з папки комп\'ютера. Відкрийте її на сайті в інтернеті.',
  error: 'Не вдалося завантажити дані. Перевірте інтернет і спробуйте ще раз.'
};

function summary(r) {
  const status = clean(r.status).toLowerCase(), left = clean(r.left).toLowerCase();
  const due = parseDate(r.due), days = due ? daysUntil(due) : null;
  const lessons = /^\d+$/.test(left) ? +left : null;
  const until = due ? TEXT.until(formatDate(due)) : '';

  if (days !== null && days < 0) return ['pay', TEXT.payTitle, TEXT.payPast(formatDate(due))];
  if (status.includes('сплатити')) return ['pay', TEXT.payTitle, until];
  if (lessons === 0) return ['pay', TEXT.noLessons, until || TEXT.buyNext];
  if (days === 0) return ['soon', TEXT.today, ''];
  if (days !== null && days <= SOON_DAYS) return ['soon', TEXT.soon, TEXT.soonNote(days)];
  if (lessons !== null && lessons <= SOON_LESSONS) return ['soon', TEXT.ending, TEXT.endingNote(lessons)];
  if (left === 'разове') return ['ok', TEXT.single, TEXT.singleNote];
  if (left === 'безлім') return ['ok', TEXT.unlimited, ''];
  return ['ok', TEXT.active, days !== null ? TEXT.activeNote(days) : ''];
}

// Запит до вебзастосунку: повертає заголовок таблиці та рядки тільки цього учня
function askApi(name) {
  return new Promise((resolve, reject) => {
    const cb = 'abo_' + Date.now(), s = document.createElement('script');
    const done = () => { clearTimeout(timer); delete window[cb]; s.remove(); };
    const timer = setTimeout(() => { done(); reject(new Error('timeout')); }, 20000);
    window[cb] = data => { done(); data && data.rows ? resolve(data.rows) : reject(new Error('api')); };
    s.onerror = () => { done(); reject(new Error('script')); };
    s.src = API_URL + '?callback=' + cb + '&name=' + encodeURIComponent(name);
    document.head.append(s);
  });
}
async function askCsv() {
  const res = await fetch(CSV_URL);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return parseCsv(await res.text());
}

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }

function render(r) {
  const card = el('div', 'abo-card'), [kind, title, note] = summary(r);
  card.append(el('h3', '', clean(r.name)));
  const box = el('div', 'abo-status ' + kind); box.append(el('strong', '', title));
  if (note) box.append(el('span', '', note));
  card.append(box);
  const list = el('dl'), date = v => { const d = parseDate(v); return d ? formatDate(d) : word(v); }, word = v => TEXT.words[clean(v).toLowerCase()] || clean(v);
  const add = (label, value) => {
    const item = el('div'); item.append(el('dt', '', label), el('dd', value ? '' : 'empty', value || TEXT.empty)); list.append(item);
  };
  if (r.paid !== undefined) add(TEXT.paid, date(r.paid));
  add(TEXT.due, date(r.due));
  add(TEXT.left, word(r.left));
  card.append(list);
  return card;
}

const submitLabel = $('abo-submit').textContent;

$('abo-form').addEventListener('submit', async e => {
  e.preventDefault();
  const key = nameKey($('abo-name').value);
  $('abo-message').textContent = ''; $('abo-result').replaceChildren();
  if (!key) { $('abo-message').textContent = TEXT.enterName; $('abo-name').focus(); return; }
  $('abo-submit').disabled = true; $('abo-submit').textContent = TEXT.searching;
  try {
    const [head, ...rows] = API_URL ? await askApi($('abo-name').value) : await askCsv();
    const index = {};
    for (const k in COLUMNS) index[k] = head.findIndex(h => COLUMNS[k](clean(h).toLowerCase()));
    if (index.name < 0) throw new Error('Немає колонки з прізвищем');
    const found = rows.filter(r => clean(r[index.name]) && nameKey(r[index.name]) === key);
    if (!found.length) { $('abo-message').textContent = TEXT.notFound; return; }
    $('abo-result').replaceChildren(...found.map(r => {
      const o = {}; for (const k in index) o[k] = index[k] < 0 ? undefined : r[index[k]] || '';
      return render(o);
    }));
  } catch (err) {
    console.error(err);
    $('abo-message').textContent = !API_URL && location.protocol === 'file:' ? TEXT.local : TEXT.error;
  } finally {
    $('abo-submit').disabled = false; $('abo-submit').textContent = submitLabel;
  }
});
})();
