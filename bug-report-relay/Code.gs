/**
 * Problem-report relay for the IUPAC Nomenclature Practice tool
 * --------------------------------------------------------------
 * The tool's "Report a problem" form sends reports to this Google Apps Script, which:
 *   1. emails each report to you (Reply-To is set to the reporter, if they left an email), and
 *   2. optionally files it as an issue in a GitHub repository (SETUP.md, step 6).
 *
 * The only line you need to edit is NOTIFY_EMAIL. A GitHub token, if you use one, goes in
 * Project Settings > Script properties, never in this file.
 * Setup steps: SETUP.md in the same folder of the iupac-practice repository.
 */

// Where reports are emailed. Leave empty to send them to the Google account that deploys this script.
const NOTIFY_EMAIL = '';

const MAX_REPORTS_PER_HOUR = 30;  // across everyone; extra reports are turned away until the next hour
const MAX_DESCRIPTION = 2000;     // characters
const MAX_FIELD = 1500;           // characters, for each attached detail

const KINDS = {
  answer: 'The answer or name looks wrong',
  drawing: "The molecule drawing looks wrong or won't show",
  controls: "A button or setting doesn't work",
  other: 'Something else'
};

// Details the page may attach, in the order they're listed. Anything else in a report is ignored.
const WORK_FIELDS = [
  ['smiles', 'Molecule (SMILES)'],
  ['toolAnswer', "Tool's answer"],
  ['typed', 'What they typed'],
  ['result', 'Result'],
  ['settings', 'Settings'],
  ['accepted', 'Names the tool accepts'],
  ['model', 'Molecule model']
];
const TECH_FIELDS = [
  ['version', 'Page version'],
  ['page', 'Page address'],
  ['browser', 'Browser and device'],
  ['userAgent', 'User agent'],
  ['screen', 'Window size'],
  ['drawing', 'Drawing library'],
  ['theme', 'Dark mode'],
  ['errors', 'Recent page errors']
];

function doGet() {
  return ContentService.createTextOutput(
    'The problem-report relay is running. The practice tool sends reports here; there is nothing to see on this page.');
}

function doPost(e) {
  try {
    let report;
    try {
      report = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    } catch (err) {
      return reply_({ ok: false, error: 'unreadable' });
    }
    if (!report || typeof report !== 'object') return reply_({ ok: false, error: 'unreadable' });

    // Quietly drop obvious spam: the hidden box was filled in, or it was sent within a second of opening
    // the form. (The page itself waits out that second, so real people are never dropped.)
    if (report.hp || (typeof report.elapsedMs === 'number' && report.elapsedMs < 1000)) {
      return reply_({ ok: true, id: 'R-0' });
    }

    const description = clean_(report.description, MAX_DESCRIPTION);
    if (!description) return reply_({ ok: false, error: 'empty' });
    if (!takeRateLimitSlot_()) return reply_({ ok: false, error: 'busy' });

    const kind = Object.prototype.hasOwnProperty.call(KINDS, report.category) ? report.category : 'other';
    const contact = cleanEmail_(report.contact);
    const ctx = (report.context && typeof report.context === 'object') ? report.context : {};
    const id = makeId_();

    let delivered = false;
    const issueUrl = fileGitHubIssue_(id, kind, description, ctx);   // optional; never throws
    if (issueUrl) delivered = true;
    try {
      sendEmail_(id, kind, description, contact, ctx, issueUrl);
      delivered = true;
    } catch (err) {
      console.error('Email not sent: ' + err);
    }
    return reply_(delivered ? { ok: true, id: id } : { ok: false, error: 'server' });
  } catch (err) {
    console.error('Report failed: ' + ((err && err.stack) || err));
    return reply_({ ok: false, error: 'server' });
  }
}

// Run this once from the editor (pick it in the toolbar's function menu, then click Run). The first run
// asks for permission to send email as you; then it emails you a sample report. If GitHub filing is set
// up (SETUP.md, step 6), it also files a sample issue. Check the Execution log for the result.
function sendTestReport() {
  const result = doPost({ postData: { contents: JSON.stringify({
    category: 'answer',
    description: 'Test report sent from the Apps Script editor. You can delete this.',
    contact: '',
    elapsedMs: 5000,
    context: {
      version: 'test', browser: 'Apps Script editor', drawing: 'loaded',
      smiles: 'CCC(C)CC', toolAnswer: '3-methylpentane', typed: '3-methylpentane', result: 'marked wrong'
    }
  }) } });
  console.log(result.getContent());
}

/* ---------------- helpers ---------------- */

function sendEmail_(id, kind, description, contact, ctx, issueUrl) {
  const to = NOTIFY_EMAIL || Session.getEffectiveUser().getEmail();
  const work = detailLines_(WORK_FIELDS, ctx);
  const tech = detailLines_(TECH_FIELDS, ctx);
  const lines = [
    'New problem report from the IUPAC Nomenclature Practice tool.',
    '',
    'Report: ' + id,
    'Kind of problem: ' + KINDS[kind],
    'Reply to: ' + (contact || 'no email given')
  ];
  if (issueUrl) lines.push('GitHub issue: ' + issueUrl);
  lines.push(
    '',
    'What happened:',
    description,
    '',
    '--- What they were working on ---',
    work.length ? work.join('\n') : '(not included)',
    '',
    '--- Technical details ---',
    tech.length ? tech.join('\n') : '(none)'
  );
  const message = {
    to: to,
    subject: '[IUPAC tool] ' + KINDS[kind] + ' (' + id + ')',
    body: lines.join('\n'),
    name: 'IUPAC practice tool'
  };
  if (contact) message.replyTo = contact;
  MailApp.sendEmail(message);
}

function fileGitHubIssue_(id, kind, description, ctx) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty('GITHUB_TOKEN');
  const repo = (props.getProperty('GITHUB_REPO') || '').trim();
  if (!token || !repo) return null;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) {
    console.warn('GITHUB_REPO should look like owner/name, for example AustinMDrake/iupac-practice-reports');
    return null;
  }
  // The reporter's email address is deliberately left out of the issue.
  const work = detailLines_(WORK_FIELDS, ctx);
  const tech = detailLines_(TECH_FIELDS, ctx);
  const body = [
    '**Kind of problem:** ' + KINDS[kind],
    '**Report:** ' + id + ' (sent from the tool\'s Report a problem form)',
    '',
    '**What happened**',
    fence_(description),
    '',
    '**What they were working on**',
    fence_(work.length ? work.join('\n') : '(not included)'),
    '',
    '**Technical details**',
    fence_(tech.length ? tech.join('\n') : '(none)')
  ].join('\n');
  try {
    const res = UrlFetchApp.fetch('https://api.github.com/repos/' + repo + '/issues', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      payload: JSON.stringify({ title: '[' + KINDS[kind] + '] ' + oneLine_(description, 70), body: body }),
      muteHttpExceptions: true
    });
    if (res.getResponseCode() === 201) return JSON.parse(res.getContentText()).html_url;
    console.warn('GitHub issue not created: HTTP ' + res.getResponseCode() + ' ' + res.getContentText().slice(0, 300));
  } catch (err) {
    console.warn('GitHub issue not created: ' + err);
  }
  return null;
}

function detailLines_(fields, ctx) {
  const lines = [];
  fields.forEach(function (f) {
    const value = clean_(ctx[f[0]], MAX_FIELD);
    if (value) lines.push(f[1] + ': ' + value);
  });
  return lines;
}

// Put text in a code block so nothing in it is treated as Markdown (no links, images or @mentions).
function fence_(text) {
  const runs = String(text).match(/~{3,}/g) || [];
  const longest = runs.reduce(function (n, r) { return Math.max(n, r.length); }, 2);
  const f = '~'.repeat(longest + 1);
  return f + 'text\n' + text + '\n' + f;
}

function clean_(value, max) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max);
}

function cleanEmail_(value) {
  const v = clean_(value, 200);
  return /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/.test(v) ? v : '';
}

function oneLine_(text, max) {
  const s = String(text).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function makeId_() {
  const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Chicago', 'yyMMdd-HHmm');
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let tail = '';
  for (let i = 0; i < 3; i++) tail += letters.charAt(Math.floor(Math.random() * letters.length));
  return 'R-' + stamp + '-' + tail;
}

function takeRateLimitSlot_() {
  const cache = CacheService.getScriptCache();
  const key = 'reports-' + Utilities.formatDate(new Date(), 'UTC', 'yyyyMMddHH');
  const lock = LockService.getScriptLock();
  const locked = lock.tryLock(5000);
  try {
    const used = Number(cache.get(key) || 0);
    if (used >= MAX_REPORTS_PER_HOUR) return false;
    cache.put(key, String(used + 1), 60 * 60);
    return true;
  } finally {
    if (locked) lock.releaseLock();
  }
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
