import fs from 'node:fs/promises';
import { readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ======================================================
// WorkMonitor local screenshot sync (cursor based)
//
// Old version listed EVERY screenshot of EVERY employee on every run, which
// made Cloudflare D1 read ~15,000 rows per run. Running every 2 minutes
// pushed D1 past its 5M rows-read/day limit, after which the API started
// failing and nothing was saved on this PC any more.
//
// This version asks the Worker only for screenshots uploaded AFTER the last
// one it already saved (/api/sync/screenshots). When nothing is new, D1
// reads are ~0 per run.
// ======================================================

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

const WORKER_URL =
  (process.env.WORKER_URL ||
    'https://workmonitor.webtester976.workers.dev').replace(/\/$/, '');

const SCREENSHOT_ROOT =
  process.env.SCREENSHOT_ROOT || 'D:\\Time_Tracker_Screenshot';

// Keep this file next to local-sync.js (copy your old one here to keep history).
const STATE_FILE =
  process.env.STATE_FILE || path.join(SCRIPT_DIR, 'local-sync-state.json');

const SYNC_INTERVAL_MS =
  Number(process.env.SYNC_INTERVAL_MS) || 2 * 60 * 1000;

// Items are re-checked for this long behind the cursor, in case two uploads
// were committed slightly out of order. Already saved files are skipped
// without touching D1 again beyond the few rows in this small window.
const OVERLAP_MS = 10 * 60 * 1000;

const PAGE_SIZE = 200;
const MAX_FAILS_BEFORE_SKIP = 30;
const KEEP_STATE_DAYS = 30;

// Employees upload only 08:30-20:30 IST. We keep syncing 30 minutes longer
// so the last upload of the day is picked up.
const INDIA_TIME_ZONE = 'Asia/Kolkata';
const SYNC_START_MINUTES = 8 * 60 + 30;
const SYNC_END_MINUTES = 21 * 60;

// Optional: force a backfill, e.g.  node local-sync.js --since=2026-10-20T00:00:00.000Z
const SINCE_OVERRIDE =
  process.env.SYNC_FROM ||
  (process.argv.find((a) => a.startsWith('--since=')) || '').slice(8) ||
  '';

// ======================================================
// HELPERS
// ======================================================

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const getIndiaMinutes = () => {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const minute = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return hour * 60 + minute;
};

const isSyncWindowOpen = () => {
  if (process.env.SYNC_ALWAYS === '1') return true;
  const minutes = getIndiaMinutes();
  return minutes >= SYNC_START_MINUTES && minutes <= SYNC_END_MINUTES;
};

const safeFolderName = (value, fallback = 'unknown') => {
  const cleaned = String(value || '')
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .replace(/\.+$/g, '');
  return cleaned || fallback;
};

// "2026-10-20" -> "October 2026" (same folder layout as before)
const monthFolderName = (dateKey) => {
  const [year, month] = String(dateKey).split('-').map(Number);
  if (!year || !month) return 'Unknown';
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
    month: 'long',
    timeZone: 'UTC',
  });
  return `${monthName} ${year}`;
};

const fileExists = async (filePath) => {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
};

const isoMinus = (iso, ms) => new Date(new Date(iso).getTime() - ms).toISOString();

const compareCursor = (a, b) => {
  if (a.since !== b.since) return a.since < b.since ? -1 : 1;
  if (a.afterId !== b.afterId) return a.afterId < b.afterId ? -1 : 1;
  return 0;
};

// ======================================================
// STATE
// ======================================================

let state = { version: 2, cursor: null, downloaded: {} };

const loadState = async () => {
  try {
    const raw = JSON.parse(await fs.readFile(STATE_FILE, 'utf8'));
    state = {
      version: 2,
      cursor: raw.cursor || null,
      downloaded: raw.downloaded || {},
    };
    // Old file also cached the employee list (including passwords). Not needed
    // any more, so it is dropped the next time the state is saved.
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('âš ï¸ Could not read state file, starting fresh:', error.message);
    }
  }

  if (!state.cursor) {
    let start = SINCE_OVERRIDE;
    if (!start) {
      // Continue from the newest screenshot already saved by the old script.
      const newest = Object.values(state.downloaded)
        .map((entry) => entry?.uploadedAt)
        .filter(Boolean)
        .sort()
        .pop();
      start = newest || new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    }
    state.cursor = { since: new Date(start).toISOString(), afterId: '' };
    console.log(`ðŸ“ Starting from ${state.cursor.since}`);
  } else if (SINCE_OVERRIDE) {
    state.cursor = { since: new Date(SINCE_OVERRIDE).toISOString(), afterId: '' };
    console.log(`ðŸ“ Cursor forced to ${state.cursor.since}`);
  }
};

const saveState = async () => {
  const cutoff = Date.now() - KEEP_STATE_DAYS * 24 * 60 * 60 * 1000;
  for (const [key, entry] of Object.entries(state.downloaded)) {
    const stamp = Date.parse(entry?.uploadedAt || entry?.downloadedAt || '');
    if (Number.isFinite(stamp) && stamp < cutoff) delete state.downloaded[key];
  }

  const tempFile = `${STATE_FILE}.tmp`;
  await fs.mkdir(path.dirname(STATE_FILE), { recursive: true });
  await fs.writeFile(tempFile, JSON.stringify(state));
  await fs.rename(tempFile, STATE_FILE);
};

// ======================================================
// API + DOWNLOAD
// ======================================================

const apiGet = async (endpoint) => {
  const response = await fetch(`${WORKER_URL}${endpoint}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`Invalid JSON from ${endpoint} (HTTP ${response.status})`);
  }
  if (!response.ok || !data?.success) {
    throw new Error(data?.error || `Request failed: ${response.status}`);
  }
  return data;
};

const fetchPage = async ({ since, afterId }) => {
  const query = new URLSearchParams({
    since,
    afterId,
    limit: String(PAGE_SIZE),
  });
  const response = await fetch(`${WORKER_URL}/api/sync/screenshots?${query}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(30000),
  });
  const raw = await response.text();
  let data;
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(`Invalid JSON from sync feed (HTTP ${response.status})`);
  }
  if (!response.ok || !data?.success) {
    throw new Error(data?.error || `Sync feed failed (HTTP ${response.status})`);
  }
  return data;
};

const destinationFor = (item) =>
  path.join(
    SCREENSHOT_ROOT,
    safeFolderName(item.email, item.employeeId),
    safeFolderName(item.employeeName, 'Employee'),
    safeFolderName(monthFolderName(item.dateKey)),
    safeFolderName(item.dateKey),
    safeFolderName(item.fileName, `screenshot-${Date.now()}.webp`)
  );

// Returns 'saved' | 'exists' | 'missing'. Throws on temporary errors.
const saveItem = async (item) => {
  const destinationPath = destinationFor(item);

  if (state.downloaded[item.id]) return 'exists';

  const record = (extra = {}) => {
    state.downloaded[item.id] = {
      destinationPath,
      downloadedAt: new Date().toISOString(),
      uploadedAt: item.uploadedAt,
      employeeId: item.employeeId,
      dateKey: item.dateKey,
      ...extra,
    };
  };

  if (await fileExists(destinationPath)) {
    record();
    return 'exists';
  }

  const response = await fetch(item.localUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(60000),
  });

  if (response.status === 404 || response.status === 410) {
    // File was removed in the cloud (e.g. employee deleted). Nothing to save.
    record({ missing: true });
    return 'missing';
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  await fs.mkdir(path.dirname(destinationPath), { recursive: true });
  const partFile = `${destinationPath}.${process.pid}.part`;
  await fs.writeFile(partFile, buffer);
  try {
    await fs.rename(partFile, destinationPath);
  } catch (error) {
    // Another copy of the script may have saved the same file a moment ago.
    await fs.rm(partFile, { force: true });
    if (!(await fileExists(destinationPath))) throw error;
    record();
    return 'exists';
  }
  record();
  return 'saved';
};

// ======================================================
// SYNC
// ======================================================

const failCounts = new Map();

const syncOnce = async () => {
  // Look slightly behind the cursor (OVERLAP_MS), then walk forward.
  let page = {
    since: isoMinus(state.cursor.since, OVERLAP_MS),
    afterId: '',
  };

  let saved = 0;
  let existing = 0;
  let missing = 0;
  let blocked = false;

  while (!blocked) {
    const data = await fetchPage(page);
    const items = Array.isArray(data.items) ? data.items : [];

    for (const item of items) {
      if (!item?.id || !item?.localUrl || !item?.fileName) continue;

      try {
        const result = await saveItem(item);
        failCounts.delete(item.id);
        if (result === 'saved') {
          saved += 1;
          console.log(`   âœ… ${item.employeeName || item.email}: ${item.dateKey}/${item.fileName}`);
        } else if (result === 'missing') {
          missing += 1;
        } else {
          existing += 1;
        }
      } catch (error) {
        const fails = (failCounts.get(item.id) || 0) + 1;
        failCounts.set(item.id, fails);
        console.error(`   âŒ ${item.fileName} (try ${fails}): ${error.message}`);

        if (fails < MAX_FAILS_BEFORE_SKIP) {
          // Stop here; cursor stays before this item so it is retried next run.
          blocked = true;
          break;
        }
        console.error(`   âš ï¸ Giving up on ${item.id} after ${fails} tries.`);
        state.downloaded[item.id] = {
          destinationPath: destinationFor(item),
          downloadedAt: new Date().toISOString(),
          uploadedAt: item.uploadedAt,
          employeeId: item.employeeId,
          dateKey: item.dateKey,
          failed: true,
        };
        failCounts.delete(item.id);
      }

      // Item handled -> cursor may move to it (never backwards).
      const next = { since: item.uploadedAt, afterId: item.id };
      if (compareCursor(next, state.cursor) > 0) state.cursor = next;
      page = next;
    }

    await saveState();

    if (blocked || !data.hasMore || items.length === 0) break;
  }

  console.log(
    `ðŸ“Š saved ${saved}, already had ${existing}, removed in cloud ${missing}${blocked ? ' (stopped on error, will retry)' : ''}`
  );
};

// ======================================================
// FALLBACK (only used if the Worker has no /api/sync/screenshots yet)
// Reads just the last few days with the OLD endpoints, so D1 usage stays
// small (~1,000 rows per run) instead of the whole history.
// ======================================================

const indiaDateKey = (offsetDays = 0) => {
  const date = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type) => parts.find((p) => p.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

let fallbackEmployees = { at: 0, list: [] };
let fallbackRuns = 0;

const syncFallback = async () => {
  if (Date.now() - fallbackEmployees.at > 60 * 60 * 1000) {
    const data = await apiGet('/api/employees');
    fallbackEmployees = {
      at: Date.now(),
      list: (data.employees || []).map((e) => ({
        id: e.id,
        name: e.name,
        email: e.email,
      })),
    };
  }

  // First run: last 3 days (catches missed days). After that: today only,
  // and yesterday once in a while.
  const dates =
    fallbackRuns === 0
      ? [indiaDateKey(-2), indiaDateKey(-1), indiaDateKey(0)]
      : fallbackRuns % 15 === 0
        ? [indiaDateKey(-1), indiaDateKey(0)]
        : [indiaDateKey(0)];
  fallbackRuns += 1;

  let saved = 0;
  let existing = 0;
  let missing = 0;

  for (const employee of fallbackEmployees.list) {
    for (const dateKey of dates) {
      let data;
      try {
        data = await apiGet(
          `/api/screenshots/${encodeURIComponent(employee.id)}/${dateKey}`
        );
      } catch (error) {
        console.error(`   âŒ ${employee.name} ${dateKey}: ${error.message}`);
        continue;
      }

      for (const raw of data.items || []) {
        const item = {
          id: raw.filePath,
          employeeId: employee.id,
          employeeName: employee.name,
          email: employee.email,
          dateKey,
          fileName: raw.fileName,
          uploadedAt: raw.uploadedAt,
          localUrl: raw.localUrl,
        };
        if (!item.id || !item.localUrl || !item.fileName) continue;

        try {
          const result = await saveItem(item);
          if (result === 'saved') {
            saved += 1;
            console.log(`   âœ… ${employee.name}: ${dateKey}/${item.fileName}`);
          } else if (result === 'missing') {
            missing += 1;
          } else {
            existing += 1;
          }
        } catch (error) {
          console.error(`   âŒ ${item.fileName}: ${error.message}`);
        }
      }
    }
  }

  await saveState();
  console.log(
    `ðŸ“Š (fallback mode) saved ${saved}, already had ${existing}, removed in cloud ${missing}`
  );
};

const runSync = async () => {
  try {
    await syncOnce();
  } catch (error) {
    if (/endpoint not found/i.test(error.message)) {
      console.log(
        'âš ï¸ Worker has no /api/sync/screenshots yet - using fallback (last 3 days only).'
      );
      await syncFallback();
      return;
    }
    throw error;
  }
};

// ======================================================
// MAIN LOOP
// ======================================================

const LOCK_FILE = `${STATE_FILE}.lock`;
const LOCK_HEARTBEAT_MS = 30 * 1000;
const LOCK_STALE_MS = 2 * 60 * 1000;

const isProcessAlive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

const writeLock = () =>
  fs.writeFile(LOCK_FILE, JSON.stringify({ pid: process.pid, at: Date.now() }));

// Only one copy may run. A second copy exits with code 2.
// The lock is refreshed every 30 seconds, so a lock left behind by a killed
// process (or an old PID reused by Windows) is treated as stale after 2 minutes.
const acquireLock = async () => {
  try {
    const lock = JSON.parse(await fs.readFile(LOCK_FILE, 'utf8'));
    const fresh = Date.now() - Number(lock.at || 0) < LOCK_STALE_MS;
    if (fresh && lock.pid !== process.pid && isProcessAlive(lock.pid)) {
      console.error(`â›” local-sync is already running (PID ${lock.pid}). Exiting this copy.`);
      process.exit(2);
    }
  } catch {
    // no lock file, or unreadable/old format -> take over
  }

  await fs.mkdir(path.dirname(LOCK_FILE), { recursive: true });
  await writeLock();
  setInterval(() => writeLock().catch(() => {}), LOCK_HEARTBEAT_MS).unref();

  process.on('exit', () => {
    try {
      const lock = JSON.parse(readFileSync(LOCK_FILE, 'utf8'));
      if (lock.pid === process.pid) rmSync(LOCK_FILE, { force: true });
    } catch {}
  });
  process.on('SIGINT', () => process.exit(0));
  process.on('SIGTERM', () => process.exit(0));
};

// node local-sync.js --once   -> sync one time and exit (for Task Scheduler)
const RUN_ONCE = process.argv.includes('--once');

const start = async () => {
  await acquireLock();

  if (RUN_ONCE) {
    console.log(`â–¶ One-time sync ${new Date().toLocaleString()}`);
    await loadState();
    try {
      await runSync();
      process.exit(0);
    } catch (error) {
      console.error('âŒ Sync error:', error.message);
      process.exit(1);
    }
  }

  console.log('');
  console.log('ðŸš€ WorkMonitor Local Screenshot Sync (cursor mode)');
  console.log(`â˜ï¸  Cloud: ${WORKER_URL}`);
  console.log(`ðŸ’¾ Local folder: ${SCREENSHOT_ROOT}`);
  console.log(`ðŸ—‚  State file: ${STATE_FILE}`);
  console.log(`â±  Check every ${SYNC_INTERVAL_MS / 1000} seconds`);

  await loadState();

  while (true) {
    try {
      if (!isSyncWindowOpen()) {
        console.log(`â¸ ${new Date().toLocaleTimeString()} outside sync hours (08:30â€“21:00 IST).`);
      } else {
        await runSync();
      }
    } catch (error) {
      console.error('âŒ Sync error:', error.message);
    }

    await sleep(SYNC_INTERVAL_MS);
  }
};

start().catch((error) => {
  console.error('âŒ Fatal sync error:', error);
  process.exit(1);
});
