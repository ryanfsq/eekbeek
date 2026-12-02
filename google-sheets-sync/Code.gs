/**
 * eekBeek → Google connection (optional).
 * Does two things, each switched on separately in the app's Settings:
 *   1. E-mails the password-protected backup file to everyone listed in BACKUP_EMAILS.
 *   2. Keeps a live copy of the logs in this Google Sheet.
 *
 * SET-UP (full steps in README section 6):
 *   a. Create a new Google Sheet. Extensions → Apps Script. Replace everything with this file.
 *   b. Paste the TOKEN from the app (Settings → Google connection → New → Copy TOKEN) below.
 *   c. Put the e-mail address(es) that should receive backups in BACKUP_EMAILS (the first one is the owner).
 *   d. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the /exec URL into the app.
 *   e. Optional: run installWeeklyCheck once (choose it in the toolbar, press Run) to get a warning e-mail
 *      if no backup has arrived for 15 days.
 *
 * PRIVACY: keep this script's URL and TOKEN to yourself. Only the copy inside your Google account should
 * ever contain the real TOKEN — never paste it into GitHub, a chat or a screenshot.
 */
const TOKEN = 'PASTE-THE-TOKEN-FROM-THE-APP-HERE';
// Backups only ever go to these addresses, whatever the app sends. Add or remove lines as needed (max 10).
// The FIRST address is the owner: it also receives the "no backup for 15 days" warning.
// Everyone listed needs the backup password to open the file — share it with them separately, never by e-mail.
const BACKUP_EMAILS = [
  'your.address@example.com',
  // 'second.person@example.com',
];
const SEND_SEPARATELY = true;   // true: one e-mail per person (addresses stay private); false: one e-mail to all
function recipients_() {
  const list = BACKUP_EMAILS.map(function (a) { return String(a).trim(); }).filter(function (a) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a); });
  if (!list.length) throw new Error('No valid address in BACKUP_EMAILS');
  return list.slice(0, 10);
}
const WARN_AFTER_DAYS = 15;

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (!TOKEN || TOKEN.indexOf('PASTE-') === 0 || body.token !== TOKEN) return json({ok: false, error: 'bad token'});
    if (body.action === 'backup') return json(backup(body));
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    (body.items || []).forEach(function (it) { apply(ss, it); });
    return json({ok: true, count: (body.items || []).length});
  } catch (err) {
    return json({ok: false, error: String(err)});
  } finally {
    lock.releaseLock();
  }
}

function backup(body) {
  if (!body.data || !/^eekBeek-backup-[\d-]+\.xlsx$/.test(body.filename || '')) return {ok: false, error: 'bad backup'};
  const bytes = Utilities.base64Decode(body.data);
  if (bytes.length > 10 * 1024 * 1024) return {ok: false, error: 'backup too large'};
  const blob = Utilities.newBlob(bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', body.filename);
  const c = body.counts || {};
  const to = recipients_();
  const msg = {
    subject: 'eekBeek backup ' + body.filename.replace(/^eekBeek-backup-|\.xlsx$/g, ''),
    body: 'Your eekBeek backup is attached. It is password-protected: open it in Excel or Numbers with your backup password, '
        + 'or restore it in the app (My Logs → Restore from a backup).\n\n'
        + 'Contents: ' + (c.injections || 0) + ' injections, ' + (c.prescriptions || 0) + ' collections, '
        + (c.holds || 0) + ' held doses, ' + (c.notes || 0) + ' notes.\nReason: ' + (body.reason || 'manual') + '.\n\n'
        + 'Each backup is a complete copy, so you only need to keep the most recent few.',
    attachments: [blob],
  };
  if (SEND_SEPARATELY) to.forEach(function (a) { MailApp.sendEmail(Object.assign({to: a}, msg)); });
  else MailApp.sendEmail(Object.assign({to: to.join(',')}, msg));
  PropertiesService.getScriptProperties().setProperty('lastBackup', String(Date.now()));
  return {ok: true, sentTo: to.length};
}

function apply(ss, it) {
  let sh = ss.getSheetByName(it.tab);
  if (!sh) {
    sh = ss.insertSheet(it.tab);
    sh.getRange('A:Z').setNumberFormat('@');          // keep barcodes/lot numbers as text
    sh.appendRow(it.headers);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, it.headers.length).setFontWeight('bold').setBackground('#B3EBF2').setFontColor('#0b3038');
  }
  let head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0];
  (it.headers || []).forEach(function (h) {
    if (head.indexOf(h) < 0) { sh.getRange(1, head.length + 1).setValue(h).setFontWeight('bold'); head.push(h); }
  });
  const idCol = head.indexOf('ID') + 1;
  let rowIdx = 0;
  if (idCol > 0 && sh.getLastRow() > 1) {
    const ids = sh.getRange(2, idCol, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(it.id)) { rowIdx = i + 2; break; }
  }
  if (it.action === 'delete') { if (rowIdx) sh.deleteRow(rowIdx); return; }
  const values = head.map(function (h) { return it.row && it.row[h] != null ? String(it.row[h]) : ''; });
  if (rowIdx) sh.getRange(rowIdx, 1, 1, values.length).setValues([values]);
  else sh.appendRow(values);
}

/* Weekly safety net: e-mails you if no backup has arrived for WARN_AFTER_DAYS days. */
function checkBackupAge() {
  const last = +(PropertiesService.getScriptProperties().getProperty('lastBackup') || 0);
  const days = Math.floor((Date.now() - last) / 86400000);
  if (!last || days >= WARN_AFTER_DAYS) {
    MailApp.sendEmail(recipients_()[0], 'eekBeek: no backup for ' + (last ? days + ' days' : 'a while'),
      'No eekBeek backup has arrived recently. Open eekBeek on the iPhone (it sends automatically when it is opened and a backup is due), '
      + 'or use My Logs → Save / e-mail a protected backup.');
  }
}
function installWeeklyCheck() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'checkBackupAge') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkBackupAge').timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(19).create();
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
