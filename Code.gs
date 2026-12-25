/**
 * Перевірка абонемента для сайту UPGRADE Circus Studio.
 * Повертає заголовок таблиці й рядки ТІЛЬКИ того учня, чиє прізвище та ім'я введено повністю.
 * Дані читаються з першого аркуша таблиці.
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var cb = /^[A-Za-z0-9_]{1,40}$/.test(p.callback || '') ? p.callback : 'callback';
  var wanted = nameKey(p.name);
  var values = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].getDataRange().getDisplayValues();
  var col = values[0].findIndex(function (h) { return /прізвище/i.test(h); });
  var rows = [values[0]];
  if (wanted && col >= 0) {
    values.slice(1).forEach(function (r) { if (nameKey(r[col]) === wanted) rows.push(r); });
  }
  return ContentService.createTextOutput(cb + '(' + JSON.stringify({ rows: rows }) + ')')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function nameKey(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase()
    .replace(/[’ʼ`´‘"]/g, "'").split(' ').sort().join(' ');
}
