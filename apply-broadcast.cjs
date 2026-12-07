// ======================================================
// apply-broadcast.cjs - adds the 11th feature (Broadcast Messages)
// to AdminDashboard.tsx, EmployeeDashboard.tsx, worker/index.js
// and schema.sql. Safe to run twice (it skips what is done) and it
// writes a .bak-broadcast copy of each file before changing it.
//   usage:  node apply-broadcast.cjs
// ======================================================
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
let failed = false;

const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');
const withEol = (text, eol) => text.replace(/\r?\n/g, eol);

function patchFile(relPath, steps) {
  const file = path.join(ROOT, relPath);
  if (!fs.existsSync(file)) {
    console.error(`MISSING  ${relPath}`);
    failed = true;
    return;
  }
  const original = fs.readFileSync(file, 'utf8');
  const eol = eolOf(original);
  let text = original;
  const done = [];

  for (const step of steps) {
    if (step.alreadyDone(text)) {
      done.push(`skip   ${step.name} (already applied)`);
      continue;
    }
    const next = step.apply(text, eol);
    if (next === null || next === text) {
      console.error(`ANCHOR NOT FOUND in ${relPath}: ${step.name}`);
      failed = true;
      return; // nothing is written for this file
    }
    text = next;
    done.push(`done   ${step.name}`);
  }

  if (text !== original) {
    fs.writeFileSync(`${file}.bak-broadcast`, original);
    fs.writeFileSync(file, text);
  }
  console.log(`\n${relPath}`);
  done.forEach((line) => console.log(`  ${line}`));
}

// insert `block` (LF text) right after the first regex match
const insertAfter = (re, block, { before = '', after = '' } = {}) => (text, eol) => {
  const m = re.exec(text);
  if (!m) return null;
  const at = m.index + m[0].length;
  return text.slice(0, at) + withEol(before + block + after, eol) + text.slice(at);
};
const insertBefore = (re, block) => (text, eol) => {
  const m = re.exec(text);
  if (!m) return null;
  return text.slice(0, m.index) + withEol(block, eol) + text.slice(m.index);
};

// ---------------- AdminDashboard.tsx ----------------
patchFile('src/components/AdminDashboard.tsx', [
  {
    name: 'import AdminBroadcastMessages',
    alreadyDone: (t) => t.includes('AdminBroadcastMessages'),
    apply: insertAfter(
      /^import \{ AdminForgottenTime \} from '\.\/ForgottenTime';/m,
      "import { AdminBroadcastMessages } from './Broadcast';",
      { before: '\n' }
    ),
  },
  {
    name: "add 'broadcast' to AdminTab type",
    alreadyDone: (t) => /\|\s*'broadcast'/.test(t),
    apply: (t, eol) => {
      const re = /(type AdminTab =[\s\S]*?\|\s*'forgotten')(\s*;)/;
      return re.test(t) ? t.replace(re, `$1${eol}  | 'broadcast'$2`) : null;
    },
  },
  {
    name: 'tab button "Broadcast Messages"',
    alreadyDone: (t) => t.includes("'Broadcast Messages'"),
    apply: insertAfter(
      /\['forgotten', 'Forgotten Time Requests'\],/,
      "\n\n            ['broadcast', 'Broadcast Messages'],"
    ),
  },
  {
    name: 'render <AdminBroadcastMessages />',
    alreadyDone: (t) => t.includes('<AdminBroadcastMessages'),
    apply: insertBefore(
      /^[ \t]*\{activeTab === 'forgotten' && \(/m,
      "        {activeTab === 'broadcast' && (\n          <AdminBroadcastMessages request={apiFetch} />\n        )}\n\n"
    ),
  },
]);

// ---------------- EmployeeDashboard.tsx ----------------
patchFile('src/components/EmployeeDashboard.tsx', [
  {
    name: 'import EmployeeBroadcastPopup',
    alreadyDone: (t) => t.includes('EmployeeBroadcastPopup'),
    apply: insertAfter(
      /^import \{ EmployeeForgottenTime \} from '\.\/ForgottenTime';/m,
      "import { EmployeeBroadcastPopup } from './Broadcast';",
      { before: '\n' }
    ),
  },
  {
    name: 'mount popup (shows on every tab)',
    alreadyDone: (t) => t.includes('<EmployeeBroadcastPopup'),
    apply: insertBefore(
      /^[ \t]*<ScheduleAlertsManager\r?\n[ \t]*employeeId=\{currentUser\.id\}/m,
      "          {/* 11th feature: announcement popup + voice, visible on every tab */}\n          <EmployeeBroadcastPopup\n            employeeId={currentUser.id}\n            request={(path, init) => fetch(`${backendUrl}${path}`, init)}\n          />\n\n"
    ),
  },
]);

// ---------------- worker/index.js ----------------
patchFile('worker/index.js', [
  {
    name: 'import handleBroadcast',
    alreadyDone: (t) => t.includes('handleBroadcast'),
    apply: insertAfter(
      /^import \{ handleForgottenTime \} from '\.\/forgotten-time\.js';/m,
      "import { handleBroadcast } from './broadcast.js';",
      { before: '\n' }
    ),
  },
  {
    name: 'route /api/*broadcasts* to handleBroadcast',
    alreadyDone: (t) => t.includes('await handleBroadcast('),
    apply: insertAfter(
      /^[ \t]*const forgottenResponse = await handleForgottenTime\(request, env, url\);[\s\S]*?\r?\n[ \t]*if \(forgottenResponse\) \{[\s\S]*?return forgottenResponse;\s*\}\s*\}/m,
      "\n  {\n    const broadcastResponse = await handleBroadcast(request, env, url);\n\n    if (broadcastResponse) {\n      return broadcastResponse;\n    }\n  }",
      { before: '\n' }
    ),
  },
]);

// ---------------- schema.sql (fresh databases) ----------------
patchFile('schema.sql', [
  {
    name: 'append broadcast tables',
    alreadyDone: (t) => t.includes('broadcast_messages'),
    apply: (t, eol) => {
      const sqlFile = path.join(ROOT, 'migrations', '002_broadcast_messages.sql');
      if (!fs.existsSync(sqlFile)) return null;
      const sql = fs.readFileSync(sqlFile, 'utf8');
      return t.replace(/\s*$/, '') + eol + eol + withEol(sql.trim(), eol) + eol;
    },
  },
]);

if (failed) {
  console.error('\nSome steps failed - see messages above. Files with a failed step were left unchanged.');
  process.exit(1);
}
console.log('\nBroadcast feature files patched.');
