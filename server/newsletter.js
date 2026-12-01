/**
 * Newsletter sign-ups (the "Nixsoft Monthly Newsletter" form on the website).
 *
 * Each sign-up is added to a CSV file for its month (India time):
 *   <NEWSLETTER_DIR>/subscribers-YYYY-MM.csv
 *   columns: date, name, email, company, source
 * NEWSLETTER_DIR defaults to logs/newsletter, on the server's persistent
 * volume (chat_logs in docker-compose), so the files survive redeploys.
 *
 * On the 1st of each month at 09:00 IST the previous month's file is emailed
 * to NEWSLETTER_REPORT_TO (default CONTACT_EMAIL, sales@) as an attachment,
 * also when it has no sign-ups, so the receiving automation (Google Apps
 * Script -> Google Sheet) gets one email every month. If the server is down
 * at that time, the report goes out when it next starts. report-state.json
 * records the last month sent, so a month is never sent twice.
 */
const fs = require('fs-extra');
const path = require('path');

const HEADER = ['date', 'name', 'email', 'company', 'source'];
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const REPORT_HOUR_IST = 9;
const CHECK_EVERY_MS = 60 * 60 * 1000; // hourly

const dir = () => process.env.NEWSLETTER_DIR || path.join(__dirname, 'logs', 'newsletter');
const fileFor = (month) => path.join(dir(), `subscribers-${month}.csv`);
const stateFile = () => path.join(dir(), 'report-state.json');

/** Date parts in India time (UTC+5:30, no daylight saving). */
function ist(date = new Date()) {
  const d = new Date(date.getTime() + IST_OFFSET_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours() };
}
const monthKey = ({ year, month }) => `${year}-${String(month).padStart(2, '0')}`;
function previousMonth({ year, month }) {
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}
/** "2026-12" -> "December 2026" */
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/**
 * One CSV cell. Quoted, with quotes doubled; a value starting with = + - @
 * (or tab/CR) gets a leading apostrophe so Google Sheets and Excel show it
 * as text instead of running it as a formula.
 */
function csvCell(value) {
  let v = String(value ?? '').replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return `"${v.replace(/"/g, '""')}"`;
}
const csvRow = (cells) => cells.map(csvCell).join(',') + '\r\n';

// Writes run one at a time, so two sign-ups never interleave in the file.
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn, fn));

/**
 * Add a sign-up to this month's file. An email already in this month's file
 * is not added again. Returns { added: boolean }.
 */
function addSubscriber({ name, email, company = '', source = '' }, now = new Date()) {
  return serial(async () => {
    const file = fileFor(monthKey(ist(now)));
    await fs.ensureDir(dir());
    const exists = await fs.pathExists(file);
    if (exists) {
      const text = await fs.readFile(file, 'utf8');
      // The email cell sits between commas (name and company are quoted, so
      // a comma inside them never looks like this).
      if (text.includes(`,${csvCell(email.toLowerCase())},`)) return { added: false };
    } else {
      await fs.writeFile(file, csvRow(HEADER));
    }
    const date = new Date(now.getTime() + IST_OFFSET_MS).toISOString().replace('T', ' ').slice(0, 19);
    await fs.appendFile(file, csvRow([`${date} IST`, name, email.toLowerCase(), company, source]));
    return { added: true };
  });
}

async function readState() {
  return fs.readJson(stateFile()).catch(() => null);
}

/** Email one month's file to NEWSLETTER_REPORT_TO. */
async function sendReport(transporter, month, { from, ses } = {}) {
  const file = fileFor(month);
  const csv = (await fs.pathExists(file)) ? await fs.readFile(file, 'utf8') : csvRow(HEADER);
  const count = csv.split('\r\n').filter(Boolean).length - 1;
  const label = monthLabel(month);
  const options = {
    from,
    to: process.env.NEWSLETTER_REPORT_TO || process.env.CONTACT_EMAIL,
    subject: `Newsletter sign-ups: ${label} (${count})`,
    text:
      `${count} ${count === 1 ? 'person' : 'people'} signed up for the Nixsoft Monthly Newsletter on nixsoftech.in in ${label}.\n\n` +
      `The attached CSV has one row per sign-up: ${HEADER.join(', ')}. Dates are India time.\n` +
      'An email that signed up twice in the month is listed once.\n\n' +
      '(Sent automatically by the website on the 1st of each month.)',
    attachments: [{ filename: `newsletter-subscribers-${month}.csv`, content: csv, contentType: 'text/csv; charset=utf-8' }],
  };
  if (ses) options.ses = ses;
  await transporter.sendMail(options);
  return count;
}

/**
 * Send last month's report if it is due and not sent yet. On the very first
 * run (no state file) it only records the previous month as done, so the
 * first report is for the first full month of sign-ups.
 */
async function sendDueReport(transporter, mailOptions, now = new Date()) {
  return serial(async () => {
    const today = ist(now);
    const due = monthKey(previousMonth(today));
    await fs.ensureDir(dir());
    const state = await readState();
    if (!state) {
      await fs.writeJson(stateFile(), { lastSent: due, note: 'first run: nothing to send for months before the form existed' });
      return null;
    }
    if (state.lastSent >= due) return null;
    if (today.day === 1 && today.hour < REPORT_HOUR_IST) return null; // 09:00 IST on the 1st
    // Months missed while the server was down are sent oldest first.
    let month = state.lastSent;
    const sent = [];
    while (month < due) {
      const [y, m] = month.split('-').map(Number);
      month = monthKey(m === 12 ? { year: y + 1, month: 1 } : { year: y, month: m + 1 });
      const count = await sendReport(transporter, month, mailOptions);
      await fs.writeJson(stateFile(), { lastSent: month, sentAt: now.toISOString(), count });
      sent.push(month);
    }
    return sent;
  });
}

/** Check hourly (and shortly after start) whether a report is due. */
function startReportSchedule(getTransporter, mailOptions) {
  const run = async () => {
    const transporter = getTransporter();
    if (!transporter) return;
    try {
      const sent = await sendDueReport(transporter, mailOptions);
      if (sent?.length) console.log(`Newsletter sign-up report sent for ${sent.join(', ')}`);
    } catch (err) {
      console.error('Newsletter report error:', err);
    }
  };
  setTimeout(run, 60 * 1000).unref();
  setInterval(run, CHECK_EVERY_MS).unref();
}

module.exports = { HEADER, addSubscriber, sendReport, sendDueReport, startReportSchedule, csvCell, ist, monthKey, fileFor };
