// Newsletter sign-ups: CSV file per month, monthly report email, /api/newsletter.
const fs = require('fs');
const os = require('os');
const path = require('path');
process.env.ADMIN_PASSWORD = 'test_admin_password';
process.env.CHAT_LOGS_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nixsoft-nl-logs-'));
process.env.NEWSLETTER_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nixsoft-nl-'));
process.env.XAI_API_KEY = '';
process.env.DEEPSEEK_API_KEY = '';
process.env.ALLOWED_ORIGINS = 'http://localhost:3000';
process.env.CONTACT_EMAIL = 'sales@nixsoftech.in';
process.env.FORM_EMAILS_PER_MINUTE = '50';
process.env.FORM_EMAILS_PER_HOUR = '100';
const { EASY_PUZZLE_ENV, solvedPuzzle } = require('./puzzle');
Object.assign(process.env, EASY_PUZZLE_ENV);

const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const app = require('../index.js');
const nl = require('../newsletter');
const { HONEYPOT_FIELD } = require('../formguard');

const DIR = process.env.NEWSLETTER_DIR;
const read = (month) => fs.readFileSync(nl.fileFor(month), 'utf8');
const rows = (month) => read(month).split('\r\n').filter(Boolean);

test('CSV cells are quoted and formula-safe', () => {
  assert.strictEqual(nl.csvCell('Doe, "Jane"'), '"Doe, ""Jane"""');
  assert.strictEqual(nl.csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.strictEqual(nl.csvCell('+91 98'), `"'+91 98"`);
  assert.strictEqual(nl.csvCell('a\r\nb'), '"a b"');
});

test('months follow India time', () => {
  // 31 Dec 2026 19:00 UTC is 1 Jan 2027 00:30 IST
  assert.strictEqual(nl.monthKey(nl.ist(new Date('2026-12-31T19:00:00Z'))), '2027-01');
  assert.strictEqual(nl.monthKey(nl.ist(new Date('2026-12-31T18:00:00Z'))), '2026-12');
});

test('addSubscriber: one file per month, header once, no duplicates in a month', async () => {
  const dec = new Date('2026-12-10T06:00:00Z');
  assert.deepStrictEqual(await nl.addSubscriber({ name: 'Jane Doe', email: 'Jane@Example.com', company: 'ACME, Inc', source: 'newsletter' }, dec), { added: true });
  assert.deepStrictEqual(await nl.addSubscriber({ name: 'Jane D', email: 'jane@example.com' }, dec), { added: false });
  await nl.addSubscriber({ name: 'Raj', email: 'raj@example.in' }, dec);
  const r = rows('2026-12');
  assert.strictEqual(r[0], '"date","name","email","company","source"');
  assert.strictEqual(r.length, 3);
  assert.match(r[1], /^"2026-12-10 11:30:00 IST","Jane Doe","jane@example.com","ACME, Inc","newsletter"$/);
  // Same person next month is a new row in next month's file
  assert.deepStrictEqual(await nl.addSubscriber({ name: 'Jane Doe', email: 'jane@example.com' }, new Date('2027-01-02T06:00:00Z')), { added: true });
});

test('monthly report: first run records only, then sends each month once at 09:00 IST on the 1st', async () => {
  const sent = [];
  const transporter = { sendMail: async (o) => { sent.push(o); return {}; } };
  const opts = { from: '"Nixsoft Website" <website@nixsoftech.in>' };

  // First run (no state) in December: nothing sent, November recorded as done
  assert.strictEqual(await nl.sendDueReport(transporter, opts, new Date('2026-12-15T06:00:00Z')), null);
  assert.strictEqual(sent.length, 0);
  // Later in December: still nothing due
  assert.strictEqual(await nl.sendDueReport(transporter, opts, new Date('2026-12-31T12:00:00Z')), null);
  // 1 Jan 08:00 IST: not yet
  assert.strictEqual(await nl.sendDueReport(transporter, opts, new Date('2027-01-01T02:30:00Z')), null);
  // 1 Jan 09:30 IST: December is sent
  assert.deepStrictEqual(await nl.sendDueReport(transporter, opts, new Date('2027-01-01T04:00:00Z')), ['2026-12']);
  assert.strictEqual(sent.length, 1);
  const mail = sent[0];
  assert.strictEqual(mail.to, 'sales@nixsoftech.in');
  assert.strictEqual(mail.subject, 'Newsletter sign-ups: December 2026 (2)');
  assert.strictEqual(mail.attachments[0].filename, 'newsletter-subscribers-2026-12.csv');
  assert.strictEqual(mail.attachments[0].content, read('2026-12'));
  // Not sent twice
  assert.strictEqual(await nl.sendDueReport(transporter, opts, new Date('2027-01-01T10:00:00Z')), null);
  assert.strictEqual(sent.length, 1);
  // Server down all of February and March 1st: on 3 Mar, Jan and Feb go out, oldest first
  assert.deepStrictEqual(await nl.sendDueReport(transporter, opts, new Date('2027-03-03T06:00:00Z')), ['2027-01', '2027-02']);
  assert.strictEqual(sent[1].subject, 'Newsletter sign-ups: January 2027 (1)');
  // A month with no sign-ups still sends a CSV with just the header
  assert.strictEqual(sent[2].subject, 'Newsletter sign-ups: February 2027 (0)');
  assert.strictEqual(sent[2].attachments[0].content, '"date","name","email","company","source"\r\n');
});

test('POST /api/newsletter', async (t) => {
  const server = http.createServer(app).listen(0);
  const baseUrl = `http://localhost:${server.address().port}`;
  t.after(() => server.close());
  const post = (body) => fetch(`${baseUrl}/api/newsletter`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const month = nl.monthKey(nl.ist());
  const before = fs.existsSync(nl.fileFor(month)) ? rows(month).length : 0;

  await t.test('invalid fields -> 400', async () => {
    assert.strictEqual((await post({ name: 'A', email: 'not-an-email' })).status, 400);
  });
  await t.test('no puzzle -> 403, nothing saved', async () => {
    assert.strictEqual((await post({ name: 'Asha Rao', email: 'asha@example.com' })).status, 403);
  });
  await t.test('honeypot -> 200, nothing saved', async () => {
    const res = await post({ name: 'Bot Bot', email: 'bot@example.com', [HONEYPOT_FIELD]: 'x', altcha: await solvedPuzzle(baseUrl) });
    assert.strictEqual(res.status, 200);
  });
  await t.test('valid sign-up -> 200 and a row in this month\'s file', async () => {
    const res = await post({ name: 'Asha Rao', email: 'asha@example.com', company: 'Rao Infra', source: 'newsletter-issue', altcha: await solvedPuzzle(baseUrl) });
    assert.strictEqual(res.status, 200);
    const r = rows(month);
    assert.strictEqual(r.length, (before || 1) + 1);
    assert.match(r.at(-1), /"Asha Rao","asha@example.com","Rao Infra","newsletter-issue"$/);
    assert.ok(!read(month).includes('bot@example.com'));
  });
  await t.test('same email again -> 200, no second row', async () => {
    const n = rows(month).length;
    const res = await post({ name: 'Asha R', email: 'ASHA@example.com', altcha: await solvedPuzzle(baseUrl) });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(rows(month).length, n);
  });
  await t.test('unknown source is saved as "newsletter"', async () => {
    await post({ name: 'Vik Shah', email: 'vik@example.com', source: '<script>', altcha: await solvedPuzzle(baseUrl) });
    assert.match(rows(month).at(-1), /"vik@example.com","","newsletter"$/);
  });
  assert.ok(fs.readdirSync(DIR).length > 0);
});
