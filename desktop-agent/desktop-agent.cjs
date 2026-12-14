// 'use strict';

// // WorkMonitor local Windows input counter. Counts event totals only; it never
// // stores key codes, key names, typed text, window titles, or screenshots.
// // Runs on loopback only and accepts requests from local WorkMonitor dev/prod pages.
// const http = require('node:http');
// const { uIOhook } = require('uiohook-napi');

// const HOST = '127.0.0.1';
// const PORT = 3210;
// let tracking = false;
// let paused = false;
// let counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
// let lastMouse = null;
// let activeSeconds = 0;
// let trackedSeconds = 0;
// let lastInputAt = 0;

// const ACTIVITY_TIMEOUT_MS = 1000;

// setInterval(() => {
//   if (!tracking || paused) return;

//   trackedSeconds += 1;

//   if (
//     lastInputAt > 0 &&
//     Date.now() - lastInputAt <= ACTIVITY_TIMEOUT_MS
//   ) {
//     activeSeconds += 1;
//   }
// }, 1000);

// function resetActivityTime() {
//   activeSeconds = 0;
//   trackedSeconds = 0;
//   lastInputAt = 0;
// }

// // uIOhook.on('mousemove', (event) => {
// //   if (!tracking || paused) return;
// //   const current = { x: event.x, y: event.y };
// //   if (lastMouse && Math.hypot(current.x - lastMouse.x, current.y - lastMouse.y) >= 2) {
// //     counts.mouseMoves += 1;
// //   }
// //   lastMouse = current;
// // });
// uIOhook.on('mousemove', (event) => {
//   if (!tracking || paused) return;

//   const current = { x: event.x, y: event.y };

//   if (
//     lastMouse &&
//     Math.hypot(
//       current.x - lastMouse.x,
//       current.y - lastMouse.y
//     ) >= 2
//   ) {
//     counts.mouseMoves += 1;
//     lastInputAt = Date.now();
//   }

//   lastMouse = current;
// });
// // uIOhook.on('mousedown', () => {
// //   if (tracking && !paused) counts.mouseClicks += 1;
// // });
// uIOhook.on('mousedown', () => {
//   if (!tracking || paused) return;

//   counts.mouseClicks += 1;
//   lastInputAt = Date.now();
// });
// // uIOhook.on('keydown', () => {
// //   // Intentionally ignore the event payload so no typed content is captured.
// //   if (tracking && !paused) counts.keyPresses += 1;
// // });
// uIOhook.on('keydown', () => {
//   // Intentionally ignore the event payload so no typed content is captured.
//   if (!tracking || paused) return;

//   counts.keyPresses += 1;
//   lastInputAt = Date.now();
// });



// // function send(res, status, body) {
// //   res.writeHead(status, {
// //     'Content-Type': 'application/json; charset=utf-8',
// //     'Access-Control-Allow-Origin': '*',
// //     'Access-Control-Allow-Methods': 'POST, OPTIONS',
// //     'Access-Control-Allow-Headers': 'Content-Type',
// //     'Cache-Control': 'no-store',
// //   });
// //   res.end(JSON.stringify(body));
// // }

// function send(res, status, body) {
//   const headers = {
//     'Content-Type': 'application/json; charset=utf-8',
//     'Access-Control-Allow-Origin': '*',
//     'Access-Control-Allow-Methods': 'POST, OPTIONS',
//     'Access-Control-Allow-Headers': 'Content-Type',
//     'Access-Control-Allow-Private-Network': 'true',
//     'Access-Control-Max-Age': '600',
//     'Cache-Control': 'no-store',
//   };
//   res.writeHead(status, headers);
//   if (status === 204) return res.end();
//   res.end(JSON.stringify(body));
// }

// const server = http.createServer((req, res) => {
//   if (req.method === 'OPTIONS') return send(res, 204, {});
//   if (req.method !== 'POST') return send(res, 405, { error: 'POST required' });
//   let body = '';
//   req.on('data', (chunk) => { body += chunk; if (body.length > 8192) req.destroy(); });
//   req.on('end', () => {
//     const action = (req.url || '').replace(/^\//, '');
//     // if (action === 'start') {
//     //   counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//     //   lastMouse = null;
//     //   tracking = true; paused = false;
//     //   return send(res, 200, { success: true, tracking, paused });
      
//     // }
//     if (action === 'start') {
//       counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//       lastMouse = null;
//       resetActivityTime();
//       tracking = true;
//       paused = false;
//       return send(res, 200, { success: true, tracking, paused });
//     }
//     // if (action === 'pause') { paused = true; return send(res, 200, { success: true }); }
//     // if (action === 'resume') { if (tracking) paused = false; return send(res, 200, { success: true }); }
    
// if (action === 'pause') {
//   paused = true;
//   lastInputAt = 0;

//   return send(res, 200, { success: true });
// }

// if (action === 'resume') {
//   if (tracking) {
//     lastInputAt = 0;
//     paused = false;
//   }

//   return send(res, 200, { success: true });
// }

//     // if (action === 'stop') { tracking = false; paused = false; lastMouse = null; return send(res, 200, { success: true }); }
    
// if (action === 'stop') {
//   tracking = false;
//   paused = false;
//   lastMouse = null;
//   resetActivityTime();

//   return send(res, 200, { success: true });
// }

//     // if (action === 'snapshot') {
//     //   const snapshot = { ...counts };
//     //   counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//     //   lastMouse = null;
//     //   return send(res, 200, { success: true, counts: snapshot });
//     // }
    
// if (action === 'snapshot') {
//   const snapshot = {
//     ...counts,
//     activeSeconds,
//     trackedSeconds,
//     activityPercent:
//       trackedSeconds > 0
//         ? Math.min(
//             100,
//             Math.round((activeSeconds / trackedSeconds) * 100)
//           )
//         : 0,
//   };

//   counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//   resetActivityTime();
//   lastMouse = null;

//   return send(res, 200, { success: true, counts: snapshot });
// }

//     return send(res, 404, { error: 'Unknown action' });
//   });
// });

// server.listen(PORT, HOST, () => {
//   console.log(`WorkMonitor activity agent listening on http://${HOST}:${PORT}`);
//   console.log('Global event counts are active only during Start Tracking; no key content is recorded.');
//   try { uIOhook.start(); } catch (error) { console.error('Could not start global input hook:', error); process.exitCode = 1; }
// });

// function shutdown() {
//   tracking = false;
//   try { uIOhook.stop(); } catch {}
//   server.close(() => process.exit(0));
// }
// process.on('SIGINT', shutdown);
// process.on('SIGTERM', shutdown);



'use strict';

// WorkMonitor local Windows input counter.
// Counts event totals only; it never stores key codes, key names, typed text,
// window titles, or screenshots.
//
// Counting is GLOBAL (uiohook): mouse moves, clicks and key presses are counted
// in any browser tab, any app, minimized or not, while tracking is running.
//
// Two separate tallies:
//   1) interval counters  -> returned by /snapshot at every screenshot (per-screenshot activity)
//   2) daily totals       -> uploaded by THIS agent every 30 s to the Worker
//                            (/api/activity-daily), so activity is stored even if the
//                            dashboard tab is in the background, throttled, refreshed or closed.
//
// Runs on loopback only and accepts requests from local WorkMonitor dev/prod pages.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { uIOhook } = require('uiohook-napi');

const HOST = '127.0.0.1';
const PORT = 3210;
const FLUSH_MS = Number(process.env.WM_FLUSH_MS) || 30000;
const STATE_FILE = process.env.WM_STATE_FILE || path.join(__dirname, 'activity-agent-state.json');
const ACTIVITY_TIMEOUT_MS = 10000; // Feature 17f: active if any input in the last 10 seconds
const POPUP_SCRIPT = path.join(__dirname, 'idle-popup.cjs');
const SETTINGS_POLL_MS = 15000;

let tracking = false;
let paused = false;
let counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
let lastMouse = null;
let activeSeconds = 0;
let trackedSeconds = 0;
let lastInputAt = 0;

// ---- Idle popup state ----
// Defaults are used only until the first successful fetch of Admin settings.
let idleSettings = { idleWarningMinutes: 5, idlePopupSeconds: 10 };
let settingsBackend = '';
let lastActivityAt = Date.now();
let popupChild = null;
let popupCancelled = false;
let pendingIdleEvent = null; // { id, result } - handed to the dashboard once
let idleEventSeq = 0;

// Who the totals belong to. Sent by the dashboard in the request body.
let ctx = { employeeId: '', employeeName: '', backendUrl: '' };

// daily[employeeId][dateKey] = cumulative totals for that local calendar day
let daily = {};
const dirty = new Set(); // "employeeId|dateKey" waiting to be uploaded
let flushing = false;

const emptyDay = () => ({
  mouseMoves: 0,
  mouseClicks: 0,
  keyPresses: 0,
  activeSeconds: 0,
  trackedSeconds: 0,
});

// Same format as the dashboard's getTodayDateKey(): local machine date.
function localDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    if (parsed && typeof parsed.daily === 'object' && parsed.daily) {
      daily = parsed.daily;
      Object.keys(daily).forEach((employeeId) =>
        Object.keys(daily[employeeId] || {}).forEach((dateKey) =>
          dirty.add(`${employeeId}|${dateKey}`)
        )
      );
    }
    if (parsed && parsed.ctx && typeof parsed.ctx === 'object') {
      ctx = { ...ctx, ...parsed.ctx };
    }
  } catch {
    // first run or unreadable file: start clean
  }
}

function saveState() {
  try {
    const cutoff = localDateKey(new Date(Date.now() - 14 * 86400000));
    Object.keys(daily).forEach((employeeId) => {
      Object.keys(daily[employeeId] || {}).forEach((dateKey) => {
        if (dateKey < cutoff && !dirty.has(`${employeeId}|${dateKey}`)) {
          delete daily[employeeId][dateKey];
        }
      });
    });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ daily, ctx }), 'utf8');
  } catch (error) {
    console.error('Could not save agent state:', error && error.message);
  }
}

function todayBucket() {
  if (!ctx.employeeId) return null;
  const dateKey = localDateKey();
  daily[ctx.employeeId] = daily[ctx.employeeId] || {};
  daily[ctx.employeeId][dateKey] = daily[ctx.employeeId][dateKey] || emptyDay();
  dirty.add(`${ctx.employeeId}|${dateKey}`);
  return daily[ctx.employeeId][dateKey];
}

function bump(field, amount = 1) {
  const bucket = todayBucket();
  if (bucket) bucket[field] += amount;
}

function applyContext(body) {
  if (!body || typeof body !== 'object') return;
  const employeeId = String(body.employeeId || '').trim();
  const backendUrl = String(body.backendUrl || '').trim().replace(/\/$/, '');
  if (employeeId && /^https?:\/\//i.test(backendUrl)) {
    ctx = {
      employeeId,
      employeeName: String(body.employeeName || '').trim(),
      backendUrl,
    };
  }
}

// ------------------------------------------------------------------
// Admin idle settings (fetched from the backend, refreshed automatically)
// ------------------------------------------------------------------
async function fetchIdleSettings() {
  const base = settingsBackend || ctx.backendUrl;
  if (!base || typeof fetch !== 'function') return;

  try {
    const response = await fetch(`${base}/api/capture-settings`, { cache: 'no-store' });
    if (!response.ok) return;

    const data = await response.json();
    const s = data && data.settings;
    if (!s) return;

    const minutes = Number(s.idleWarningMinutes);
    const seconds = Number(s.idlePopupSeconds);
    const next = {
      idleWarningMinutes:
        Number.isFinite(minutes) && minutes > 0 ? minutes : idleSettings.idleWarningMinutes,
      idlePopupSeconds:
        Number.isFinite(seconds) && seconds >= 1 ? Math.floor(seconds) : idleSettings.idlePopupSeconds,
    };

    if (
      next.idleWarningMinutes !== idleSettings.idleWarningMinutes ||
      next.idlePopupSeconds !== idleSettings.idlePopupSeconds
    ) {
      console.log(
        `Idle settings updated: popup after ${next.idleWarningMinutes} min, auto-close ${next.idlePopupSeconds}s`
      );
    }
    idleSettings = next;
  } catch (error) {
    // offline: keep the last known values
  }
}

setInterval(() => {
  void fetchIdleSettings();
}, SETTINGS_POLL_MS);

// ------------------------------------------------------------------
// Native idle popup (idle-popup.cjs -> PowerShell WinForms)
// ------------------------------------------------------------------
function markActivity() {
  lastActivityAt = Date.now();
}

function killPopupProcess(child) {
  if (!child || !child.pid) return;
  try {
    // Windows: also kill the PowerShell grandchild that owns the form window.
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      windowsHide: true,
      stdio: 'ignore',
    });
  } catch {
    try { child.kill(); } catch {}
  }
}

function cancelIdlePopup() {
  if (!popupChild) return;
  const child = popupChild;
  popupCancelled = true;
  popupChild = null;
  killPopupProcess(child);
}

function handlePopupResult(result) {
  // State changed while the popup was open (stop / pause / lock): ignore.
  if (!tracking || paused) return;

  if (result === 'WORKING') {
    markActivity();
    return;
  }

  // NOT_WORKING or TIMEOUT: pause here and tell the dashboard exactly once.
  paused = true;
  lastInputAt = 0;
  pendingIdleEvent = { id: ++idleEventSeq, result };
  void flushDaily();
}

function showIdlePopup() {
  // Only ONE popup per computer (this agent is the single owner).
  if (popupChild) return;

  if (process.platform !== 'win32') {
    markActivity(); // native popup is Windows-only; avoid retry loop
    return;
  }

  popupCancelled = false;
  let output = '';

  const child = spawn(
    process.execPath,
    [POPUP_SCRIPT, String(idleSettings.idlePopupSeconds)],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: false,
      // Inside the Electron app process.execPath is the app itself; this makes the
      // popup child run as plain Node (set for the child only, not the whole app).
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    }
  );
  popupChild = child;

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => console.warn('[IDLE POPUP]', String(chunk).trim()));

  child.on('error', (error) => {
    console.error('Could not start idle popup:', error && error.message);
    if (popupChild === child) popupChild = null;
    markActivity();
  });

  child.on('close', () => {
    if (popupChild !== child) return; // cancelled or replaced
    popupChild = null;
    if (popupCancelled) return;

    const match = output.match(/IDLE_RESULT:(WORKING|NOT_WORKING|TIMEOUT)/);
    if (!match) {
      // Popup failed: never guess a user choice. Try again after the next idle period.
      markActivity();
      return;
    }
    handlePopupResult(match[1]);
  });
}

// ------------------------------------------------------------------
// Background upload of daily totals (independent of the browser tab)
// ------------------------------------------------------------------
async function flushDaily() {
  if (flushing || typeof fetch !== 'function') return;
  if (!ctx.backendUrl || dirty.size === 0) return;

  flushing = true;
  try {
    for (const key of Array.from(dirty)) {
      const [employeeId, dateKey] = key.split('|');
      const totals = daily[employeeId] && daily[employeeId][dateKey];
      if (!totals) {
        dirty.delete(key);
        continue;
      }
      try {
        const response = await fetch(`${ctx.backendUrl}/api/activity-daily`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            employeeId,
            employeeName: ctx.employeeId === employeeId ? ctx.employeeName : '',
            dateKey,
            ...totals,
          }),
        });
        if (response.ok) {
          dirty.delete(key);
        } else {
          console.warn('Daily activity upload failed:', response.status);
        }
      } catch (error) {
        console.warn('Daily activity upload failed:', error && error.message);
        break;
      }
    }
  } finally {
    flushing = false;
    saveState();
  }
}

setInterval(() => {
  void flushDaily();
}, FLUSH_MS);

// ------------------------------------------------------------------
// 1-second tick: tracked / active seconds + idle check
// ------------------------------------------------------------------
setInterval(() => {
  if (!tracking || paused) return;

  trackedSeconds += 1;
  bump('trackedSeconds');

  if (lastInputAt > 0 && Date.now() - lastInputAt <= ACTIVITY_TIMEOUT_MS) {
    activeSeconds += 1;
    bump('activeSeconds');
  }

  // System-wide idle detection using the Admin-configured value.
  if (
    !popupChild &&
    Date.now() - lastActivityAt >= idleSettings.idleWarningMinutes * 60 * 1000
  ) {
    showIdlePopup();
  }
}, 1000);

function resetActivityTime() {
  activeSeconds = 0;
  trackedSeconds = 0;
  lastInputAt = 0;
}

// ------------------------------------------------------------------
// Global input hooks (any tab, any app)
// ------------------------------------------------------------------
uIOhook.on('mousemove', (event) => {
  if (!tracking || paused) return;

  const current = { x: event.x, y: event.y };

  if (
    lastMouse &&
    Math.hypot(current.x - lastMouse.x, current.y - lastMouse.y) >= 2
  ) {
    counts.mouseMoves += 1;
    bump('mouseMoves');
    lastInputAt = Date.now();
    markActivity();
  }

  lastMouse = current;
});

uIOhook.on('mousedown', () => {
  if (!tracking || paused) return;

  counts.mouseClicks += 1;
  bump('mouseClicks');
  lastInputAt = Date.now();
  markActivity();
});

uIOhook.on('keydown', () => {
  // Intentionally ignore the event payload so no typed content is captured.
  if (!tracking || paused) return;

  counts.keyPresses += 1;
  bump('keyPresses');
  lastInputAt = Date.now();
  markActivity();
});

// ------------------------------------------------------------------
// Local HTTP API used by the dashboard
// ------------------------------------------------------------------
function send(res, status, body) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Max-Age': '600',
    'Cache-Control': 'no-store',
  };
  res.writeHead(status, headers);
  if (status === 204) return res.end();
  res.end(JSON.stringify(body));
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.method !== 'POST') return send(res, 405, { error: 'POST required' });

  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 8192) req.destroy();
  });

  req.on('end', () => {
    const action = (req.url || '').replace(/^\//, '');

    try {
      const parsed = body ? JSON.parse(body) : {};
      applyContext(parsed);

      const url = String((parsed && parsed.settingsUrl) || '').trim().replace(/\/$/, '');
      if (/^https?:\/\//i.test(url) && url !== settingsBackend) {
        settingsBackend = url;
        void fetchIdleSettings();
      }
    } catch {
      // body is optional
    }

    if (action === 'start') {
      counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
      lastMouse = null;
      resetActivityTime();
      cancelIdlePopup();
      pendingIdleEvent = null;
      markActivity();
      tracking = true;
      paused = false;
      todayBucket();
      void fetchIdleSettings();
      return send(res, 200, { success: true, tracking, paused });
    }

    if (action === 'pause') {
      cancelIdlePopup();
      paused = true;
      lastInputAt = 0;
      void flushDaily();
      return send(res, 200, { success: true });
    }

    if (action === 'resume') {
      if (tracking) {
        cancelIdlePopup();
        pendingIdleEvent = null;
        lastInputAt = 0;
        markActivity();
        paused = false;
      }
      return send(res, 200, { success: true });
    }

    if (action === 'stop') {
      cancelIdlePopup();
      pendingIdleEvent = null;
      tracking = false;
      paused = false;
      lastMouse = null;
      resetActivityTime();
      void flushDaily();
      return send(res, 200, { success: true });
    }

    // Dashboard polls this. idleEvent is returned ONCE, then cleared.
    if (action === 'status') {
      const idleEvent = pendingIdleEvent;
      pendingIdleEvent = null;
      return send(res, 200, {
        success: true,
        tracking,
        paused,
        popupOpen: !!popupChild,
        idleSettings,
        idleEvent,
      });
    }

    if (action === 'snapshot') {
      const snapshot = {
        ...counts,
        activeSeconds,
        trackedSeconds,
        activityPercent:
          trackedSeconds > 0
            ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
            : 0,
      };

      counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
      resetActivityTime();
      lastMouse = null;

      return send(res, 200, { success: true, counts: snapshot });
    }

    return send(res, 404, { error: 'Unknown action' });
  });
});

loadState();

server.listen(PORT, HOST, () => {
  console.log(`WorkMonitor activity agent listening on http://${HOST}:${PORT}`);
  console.log('Global event counts are active only during Start Tracking; no key content is recorded.');
  try {
    uIOhook.start();
  } catch (error) {
    console.error('Could not start global input hook:', error);
    process.exitCode = 1;
  }
  void flushDaily();
});

async function shutdown() {
  tracking = false;
  cancelIdlePopup();
  try { uIOhook.stop(); } catch {}
  try { await flushDaily(); } catch {}
  saveState();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
// const http = require('node:http');
// const fs = require('node:fs');
// const path = require('node:path');
// const { uIOhook } = require('uiohook-napi');

// const HOST = '127.0.0.1';
// const PORT = 3210;
// const FLUSH_MS = Number(process.env.WM_FLUSH_MS) || 30000;
// const STATE_FILE = process.env.WM_STATE_FILE || path.join(__dirname, 'activity-agent-state.json');
// const ACTIVITY_TIMEOUT_MS = 1000;

// let tracking = false;
// let paused = false;
// let counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
// let lastMouse = null;
// let activeSeconds = 0;
// let trackedSeconds = 0;
// let lastInputAt = 0;

// // Who the totals belong to. Sent by the dashboard in the request body.
// let ctx = { employeeId: '', employeeName: '', backendUrl: '' };

// // daily[employeeId][dateKey] = cumulative totals for that local calendar day
// let daily = {};
// const dirty = new Set(); // "employeeId|dateKey" waiting to be uploaded
// let flushing = false;

// const emptyDay = () => ({
//   mouseMoves: 0,
//   mouseClicks: 0,
//   keyPresses: 0,
//   activeSeconds: 0,
//   trackedSeconds: 0,
// });

// // Same format as the dashboard's getTodayDateKey(): local machine date.
// function localDateKey(date = new Date()) {
//   const y = date.getFullYear();
//   const m = String(date.getMonth() + 1).padStart(2, '0');
//   const d = String(date.getDate()).padStart(2, '0');
//   return `${y}-${m}-${d}`;
// }

// function loadState() {
//   try {
//     const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
//     if (parsed && typeof parsed.daily === 'object' && parsed.daily) {
//       daily = parsed.daily;
//       // Anything saved locally is re-sent once at startup (Worker keeps the max).
//       Object.keys(daily).forEach((employeeId) =>
//         Object.keys(daily[employeeId] || {}).forEach((dateKey) =>
//           dirty.add(`${employeeId}|${dateKey}`)
//         )
//       );
//     }
//     if (parsed && parsed.ctx && typeof parsed.ctx === 'object') {
//       ctx = { ...ctx, ...parsed.ctx };
//     }
//   } catch {
//     // first run or unreadable file: start clean
//   }
// }

// function saveState() {
//   try {
//     // keep only the last 14 days per employee
//     const cutoff = localDateKey(new Date(Date.now() - 14 * 86400000));
//     Object.keys(daily).forEach((employeeId) => {
//       Object.keys(daily[employeeId] || {}).forEach((dateKey) => {
//         if (dateKey < cutoff && !dirty.has(`${employeeId}|${dateKey}`)) {
//           delete daily[employeeId][dateKey];
//         }
//       });
//     });
//     fs.writeFileSync(STATE_FILE, JSON.stringify({ daily, ctx }), 'utf8');
//   } catch (error) {
//     console.error('Could not save agent state:', error && error.message);
//   }
// }

// function todayBucket() {
//   if (!ctx.employeeId) return null;
//   const dateKey = localDateKey();
//   daily[ctx.employeeId] = daily[ctx.employeeId] || {};
//   daily[ctx.employeeId][dateKey] = daily[ctx.employeeId][dateKey] || emptyDay();
//   dirty.add(`${ctx.employeeId}|${dateKey}`);
//   return daily[ctx.employeeId][dateKey];
// }

// function bump(field, amount = 1) {
//   const bucket = todayBucket();
//   if (bucket) bucket[field] += amount;
// }

// function applyContext(body) {
//   if (!body || typeof body !== 'object') return;
//   const employeeId = String(body.employeeId || '').trim();
//   const backendUrl = String(body.backendUrl || '').trim().replace(/\/$/, '');
//   if (employeeId && /^https?:\/\//i.test(backendUrl)) {
//     ctx = {
//       employeeId,
//       employeeName: String(body.employeeName || '').trim(),
//       backendUrl,
//     };
//   }
// }

// // ------------------------------------------------------------------
// // Background upload of daily totals (independent of the browser tab)
// // ------------------------------------------------------------------
// async function flushDaily() {
//   if (flushing || typeof fetch !== 'function') return;
//   if (!ctx.backendUrl || dirty.size === 0) return;

//   flushing = true;
//   try {
//     for (const key of Array.from(dirty)) {
//       const [employeeId, dateKey] = key.split('|');
//       const totals = daily[employeeId] && daily[employeeId][dateKey];
//       if (!totals) {
//         dirty.delete(key);
//         continue;
//       }
//       try {
//         const response = await fetch(`${ctx.backendUrl}/api/activity-daily`, {
//           method: 'POST',
//           headers: { 'Content-Type': 'application/json' },
//           body: JSON.stringify({
//             employeeId,
//             employeeName: ctx.employeeId === employeeId ? ctx.employeeName : '',
//             dateKey,
//             ...totals,
//           }),
//         });
//         if (response.ok) {
//           dirty.delete(key);
//         } else {
//           console.warn('Daily activity upload failed:', response.status);
//         }
//       } catch (error) {
//         // offline: totals are cumulative, so the next successful upload carries everything
//         console.warn('Daily activity upload failed:', error && error.message);
//         break;
//       }
//     }
//   } finally {
//     flushing = false;
//     saveState();
//   }
// }

// setInterval(() => {
//   void flushDaily();
// }, FLUSH_MS);

// // ------------------------------------------------------------------
// // 1-second tick: tracked / active seconds
// // ------------------------------------------------------------------
// setInterval(() => {
//   if (!tracking || paused) return;

//   trackedSeconds += 1;
//   bump('trackedSeconds');

//   if (lastInputAt > 0 && Date.now() - lastInputAt <= ACTIVITY_TIMEOUT_MS) {
//     activeSeconds += 1;
//     bump('activeSeconds');
//   }
// }, 1000);

// function resetActivityTime() {
//   activeSeconds = 0;
//   trackedSeconds = 0;
//   lastInputAt = 0;
// }

// // ------------------------------------------------------------------
// // Global input hooks (any tab, any app)
// // ------------------------------------------------------------------
// uIOhook.on('mousemove', (event) => {
//   if (!tracking || paused) return;

//   const current = { x: event.x, y: event.y };

//   if (
//     lastMouse &&
//     Math.hypot(current.x - lastMouse.x, current.y - lastMouse.y) >= 2
//   ) {
//     counts.mouseMoves += 1;
//     bump('mouseMoves');
//     lastInputAt = Date.now();
//   }

//   lastMouse = current;
// });

// uIOhook.on('mousedown', () => {
//   if (!tracking || paused) return;

//   counts.mouseClicks += 1;
//   bump('mouseClicks');
//   lastInputAt = Date.now();
// });

// uIOhook.on('keydown', () => {
//   // Intentionally ignore the event payload so no typed content is captured.
//   if (!tracking || paused) return;

//   counts.keyPresses += 1;
//   bump('keyPresses');
//   lastInputAt = Date.now();
// });

// // ------------------------------------------------------------------
// // Local HTTP API used by the dashboard
// // ------------------------------------------------------------------
// function send(res, status, body) {
//   const headers = {
//     'Content-Type': 'application/json; charset=utf-8',
//     'Access-Control-Allow-Origin': '*',
//     'Access-Control-Allow-Methods': 'POST, OPTIONS',
//     'Access-Control-Allow-Headers': 'Content-Type',
//     'Access-Control-Allow-Private-Network': 'true',
//     'Access-Control-Max-Age': '600',
//     'Cache-Control': 'no-store',
//   };
//   res.writeHead(status, headers);
//   if (status === 204) return res.end();
//   res.end(JSON.stringify(body));
// }

// const server = http.createServer((req, res) => {
//   if (req.method === 'OPTIONS') return send(res, 204, {});
//   if (req.method !== 'POST') return send(res, 405, { error: 'POST required' });

//   let body = '';
//   req.on('data', (chunk) => {
//     body += chunk;
//     if (body.length > 8192) req.destroy();
//   });

//   req.on('end', () => {
//     const action = (req.url || '').replace(/^\//, '');

//     try {
//       applyContext(body ? JSON.parse(body) : {});
//     } catch {
//       // body is optional
//     }

//     if (action === 'start') {
//       counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//       lastMouse = null;
//       resetActivityTime();
//       tracking = true;
//       paused = false;
//       todayBucket(); // make sure today's row exists even before the first input
//       return send(res, 200, { success: true, tracking, paused });
//     }

//     if (action === 'pause') {
//       paused = true;
//       lastInputAt = 0;
//       void flushDaily();
//       return send(res, 200, { success: true });
//     }

//     if (action === 'resume') {
//       if (tracking) {
//         lastInputAt = 0;
//         paused = false;
//       }
//       return send(res, 200, { success: true });
//     }

//     if (action === 'stop') {
//       tracking = false;
//       paused = false;
//       lastMouse = null;
//       resetActivityTime();
//       void flushDaily();
//       return send(res, 200, { success: true });
//     }

//     if (action === 'snapshot') {
//       const snapshot = {
//         ...counts,
//         activeSeconds,
//         trackedSeconds,
//         activityPercent:
//           trackedSeconds > 0
//             ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
//             : 0,
//       };

//       counts = { mouseMoves: 0, mouseClicks: 0, keyPresses: 0 };
//       resetActivityTime();
//       lastMouse = null;

//       return send(res, 200, { success: true, counts: snapshot });
//     }

//     return send(res, 404, { error: 'Unknown action' });
//   });
// });

// loadState();

// server.listen(PORT, HOST, () => {
//   console.log(`WorkMonitor activity agent listening on http://${HOST}:${PORT}`);
//   console.log('Global event counts are active only during Start Tracking; no key content is recorded.');
//   try {
//     uIOhook.start();
//   } catch (error) {
//     console.error('Could not start global input hook:', error);
//     process.exitCode = 1;
//   }
//   void flushDaily();
// });

// async function shutdown() {
//   tracking = false;
//   try { uIOhook.stop(); } catch {}
//   try { await flushDaily(); } catch {}
//   saveState();
//   server.close(() => process.exit(0));
//   setTimeout(() => process.exit(0), 2000).unref();
// }
// process.on('SIGINT', shutdown);
// process.on('SIGTERM', shutdown);
