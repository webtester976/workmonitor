// // Feature #15: Cross-browser / cross-device timer sync (Cloudflare D1).
// // Additive module. The server decides which device controls an employee's timer.
// // Existing timer / task / event code is not changed; tracker-status only calls
// // heartbeatDevice() below to piggyback device state (no extra requests).

// export const DEVICE_FRESH_MS = 90 * 1000; // 3x the 30s heartbeat

// const JSON_HEADERS = { 'Content-Type': 'application/json' };

// function json(data, status = 200) {
//   return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
// }

// function cleanId(v) {
//   return String(v || '').trim().slice(0, 120);
// }

// function istDateKey() {
//   const d = new Date(Date.now() + 330 * 60 * 1000);
//   return d.toISOString().slice(0, 10);
// }

// export async function ensureDeviceTable(env) {
//   await env.DB.prepare(
//     `CREATE TABLE IF NOT EXISTS employee_device_sessions (
//       employee_id TEXT PRIMARY KEY,
//       active_device_id TEXT NOT NULL DEFAULT '',
//       version INTEGER NOT NULL DEFAULT 1,
//       state TEXT NOT NULL DEFAULT 'stopped',
//       updated_at TEXT NOT NULL DEFAULT '',
//       last_seen_at TEXT NOT NULL DEFAULT ''
//     )`
//   ).run();
// }

// async function getRow(env, employeeId) {
//   return env.DB.prepare(
//     'SELECT active_device_id, version, state, last_seen_at FROM employee_device_sessions WHERE employee_id = ? LIMIT 1'
//   ).bind(employeeId).first();
// }

// function isLive(row) {
//   if (!row || !row.active_device_id) return false;
//   if (row.state === 'stopped') return false;
//   const seen = new Date(row.last_seen_at).getTime();
//   return Number.isFinite(seen) && Date.now() - seen <= DEVICE_FRESH_MS;
// }

// // What a device is told about the employee's timer ownership.
// function view(row, deviceId) {
//   const live = isLive(row);
//   return {
//     activeDeviceId: row ? row.active_device_id : '',
//     version: row ? Number(row.version) : 0,
//     state: row ? row.state : 'stopped',
//     otherDeviceActive: live && row.active_device_id !== deviceId,
//     isActiveDevice: !!row && row.active_device_id === deviceId,
//   };
// }

// async function todaySeconds(env, employeeId) {
//   try {
//     const r = await env.DB.prepare(
//       'SELECT total_seconds FROM tracker_time WHERE employee_id = ? AND date_key = ? LIMIT 1'
//     ).bind(employeeId, istDateKey()).first();
//     return Math.max(0, Number(r?.total_seconds) || 0);
//   } catch {
//     return 0;
//   }
// }

// async function employeeExists(env, employeeId) {
//   const e = await env.DB.prepare('SELECT id FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first();
//   return !!e;
// }

// // Compare-and-set claim. Returns { ok, row }.
// async function claim(env, employeeId, deviceId, force, expectedVersion) {
//   const now = new Date().toISOString();
//   const row = await getRow(env, employeeId);

//   if (!row) {
//     const ins = await env.DB.prepare(
//       `INSERT OR IGNORE INTO employee_device_sessions
//        (employee_id, active_device_id, version, state, updated_at, last_seen_at)
//        VALUES (?, ?, 1, 'paused', ?, ?)`
//     ).bind(employeeId, deviceId, now, now).run();
//     if (ins.meta && ins.meta.changes === 0) return { ok: false, row: await getRow(env, employeeId) };
//     return { ok: true, row: await getRow(env, employeeId) };
//   }

//   if (row.active_device_id === deviceId) {
//     await env.DB.prepare(
//       'UPDATE employee_device_sessions SET last_seen_at = ?, updated_at = ? WHERE employee_id = ? AND active_device_id = ?'
//     ).bind(now, now, employeeId, deviceId).run();
//     return { ok: true, row: await getRow(env, employeeId) };
//   }

//   const free = !isLive(row);
//   if (!free) {
//     if (!force) return { ok: false, row };
//     if (Number(expectedVersion) !== Number(row.version)) return { ok: false, row, stale: true };
//   }

//   // Only one writer can win: the UPDATE succeeds only if version is unchanged.
//   const upd = await env.DB.prepare(
//     `UPDATE employee_device_sessions
//      SET active_device_id = ?, version = version + 1, state = 'paused', updated_at = ?, last_seen_at = ?
//      WHERE employee_id = ? AND version = ?`
//   ).bind(deviceId, now, now, employeeId, row.version).run();

//   if (upd.meta && upd.meta.changes === 0) return { ok: false, row: await getRow(env, employeeId), stale: true };
//   return { ok: true, row: await getRow(env, employeeId) };
// }

// // Called from /api/tracker-status (the existing 30s heartbeat). One small D1
// // write, no extra HTTP request. Never throws: the timer must not depend on it.
// export async function heartbeatDevice(env, employeeId, deviceId, status) {
//   try {
//     deviceId = cleanId(deviceId);
//     if (!deviceId) return null; // old client without device id: behave as before
//     await ensureDeviceTable(env);
//     const now = new Date().toISOString();
//     let row = await getRow(env, employeeId);

//     if (!row || (row.active_device_id !== deviceId && !isLive(row))) {
//       // Nobody holds the timer (or the holder vanished): this device takes it.
//       const r = await claim(env, employeeId, deviceId, false, 0);
//       row = r.row;
//     }

//     if (row && row.active_device_id === deviceId) {
//       if (row.state !== status) {
//         await env.DB.prepare(
//           `UPDATE employee_device_sessions
//            SET state = ?, version = version + 1, updated_at = ?, last_seen_at = ?
//            WHERE employee_id = ? AND active_device_id = ?`
//         ).bind(status, now, now, employeeId, deviceId).run();
//       } else {
//         await env.DB.prepare(
//           'UPDATE employee_device_sessions SET last_seen_at = ? WHERE employee_id = ? AND active_device_id = ?'
//         ).bind(now, employeeId, deviceId).run();
//       }
//       row = await getRow(env, employeeId);
//     }
//     return view(row, deviceId);
//   } catch {
//     return null;
//   }
// }

// export async function handleDeviceSession(request, env, url) {
//   const path = url.pathname;
//   if (request.method !== 'POST' || !path.startsWith('/api/device-session/')) return null;

//   let body = {};
//   try { body = await request.json(); } catch { body = {}; }
//   const employeeId = cleanId(body.employeeId);
//   const deviceId = cleanId(body.deviceId);
//   if (!employeeId || !deviceId) return json({ success: false, error: 'employeeId and deviceId are required.' }, 400);

//   await ensureDeviceTable(env);
//   if (!(await employeeExists(env, employeeId))) return json({ success: false, error: 'Employee not found.' }, 404);

//   if (path === '/api/device-session/status') {
//     const row = await getRow(env, employeeId);
//     return json({ success: true, device: view(row, deviceId), totalSeconds: await todaySeconds(env, employeeId) });
//   }

//   if (path === '/api/device-session/claim') {
//     const force = body.force === true;
//     const r = await claim(env, employeeId, deviceId, force, body.expectedVersion);
//     const device = view(r.row, deviceId);
//     const totalSeconds = await todaySeconds(env, employeeId);
//     if (!r.ok) {
//       return json({ success: false, code: r.stale ? 'STALE' : 'OTHER_DEVICE_ACTIVE', device, totalSeconds }, 409);
//     }
//     return json({ success: true, device, totalSeconds });
//   }

//   if (path === '/api/device-session/release') {
//     await env.DB.prepare(
//       `UPDATE employee_device_sessions SET state = 'stopped', version = version + 1, updated_at = ?
//        WHERE employee_id = ? AND active_device_id = ?`
//     ).bind(new Date().toISOString(), employeeId, deviceId).run();
//     return json({ success: true });
//   }

//   return json({ success: false, error: 'Unknown device-session route.' }, 404);
// }

// // True when another device currently holds this employee's timer. Used by
// // /api/task/sync so a device that lost the timer cannot change the task.
// // Clients without a deviceId (old tabs) are never blocked.
// export async function deviceBlocks(env, employeeId, deviceId) {
//   try {
//     deviceId = cleanId(deviceId);
//     if (!deviceId) return false;
//     await ensureDeviceTable(env);
//     const row = await getRow(env, employeeId);
//     return !!row && isLive(row) && row.active_device_id !== deviceId;
//   } catch {
//     return false;
//   }
// }


// FEATURE 15: cross-device timer sync (one active timer device per employee).
// Backend is authoritative. No polling is added: the existing 30s
// /api/tracker-status heartbeat carries the deviceId and gets the answer back.
// Fail-open: any error here never breaks the timer.

const FRESH_MS = 90 * 1000; // same stale rule as the admin live status
let tableReady = false;

const jsonRes = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

async function ensureTable(env) {
  if (tableReady) return;
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS device_timer_sessions (
      employee_id TEXT PRIMARY KEY, device_id TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1, state TEXT NOT NULL DEFAULT 'stopped',
      last_seen INTEGER NOT NULL, updated_at TEXT NOT NULL)`
  ).run();
  tableReady = true;
}

const cleanId = (v) => String(v || '').trim().slice(0, 100);
const cleanState = (v) => (['active', 'paused', 'stopped'].includes(v) ? v : 'stopped');
const getRow = (env, employeeId) =>
  env.DB.prepare('SELECT * FROM device_timer_sessions WHERE employee_id = ?').bind(employeeId).first();

// Another device is "really" holding the timer only if it is fresh AND not stopped.
const heldByOther = (row, deviceId, now) =>
  !!row && row.device_id !== deviceId && row.state !== 'stopped' && now - row.last_seen <= FRESH_MS;

const publicView = (row, deviceId, now) => ({
  version: row ? row.version : 0,
  activeDeviceId: row ? row.device_id : null,
  state: row ? row.state : 'stopped',
  isMine: !!row && row.device_id === deviceId,
  otherDeviceActive: heldByOther(row, deviceId, now),
});

// Compare-and-set take-over: only succeeds if nobody changed the row meanwhile.
async function casTakeOver(env, employeeId, deviceId, expectedVersion, state, now) {
  const r = await env.DB.prepare(
    `UPDATE device_timer_sessions
        SET device_id = ?, version = version + 1, state = ?, last_seen = ?, updated_at = ?
      WHERE employee_id = ? AND version = ?`
  ).bind(deviceId, state, now, new Date(now).toISOString(), employeeId, expectedVersion).run();
  return (r?.meta?.changes || 0) > 0;
}

async function insertFirst(env, employeeId, deviceId, state, now) {
  const r = await env.DB.prepare(
    `INSERT OR IGNORE INTO device_timer_sessions (employee_id, device_id, version, state, last_seen, updated_at)
     VALUES (?, ?, 1, ?, ?, ?)`
  ).bind(employeeId, deviceId, state, now, new Date(now).toISOString()).run();
  return (r?.meta?.changes || 0) > 0;
}

// Called from /api/tracker-status. Returns null (legacy/no deviceId or error)
// or { mine, revoked, activeState, version }.
export async function heartbeatDevice(env, employeeId, deviceIdRaw, statusRaw) {
  try {
    const deviceId = cleanId(deviceIdRaw);
    if (!deviceId || !employeeId) return null;
    await ensureTable(env);
    const state = cleanState(statusRaw);
    const now = Date.now();

    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await getRow(env, employeeId);

      if (!row) {
        if (state === 'stopped') return { mine: true, revoked: false, activeState: 'stopped', version: 0 };
        if (await insertFirst(env, employeeId, deviceId, state, now)) return { mine: true, revoked: false, activeState: state, version: 1 };
        continue; // lost the insert race: re-read
      }

      if (row.device_id === deviceId) {
        await env.DB.prepare(
          'UPDATE device_timer_sessions SET state = ?, last_seen = ?, updated_at = ? WHERE employee_id = ? AND device_id = ?'
        ).bind(state, now, new Date(now).toISOString(), employeeId, deviceId).run();
        return { mine: true, revoked: false, activeState: state, version: row.version };
      }

      // A different device owns the row.
      if (state === 'stopped') {
        // A non-owner reporting "stopped" must never touch the owner's state.
        return { mine: false, revoked: false, activeState: row.state, version: row.version };
      }
      if (heldByOther(row, deviceId, now)) {
        return { mine: false, revoked: true, activeState: row.state, version: row.version };
      }
      // Owner is stale/stopped: this device may take over safely.
      if (await casTakeOver(env, employeeId, deviceId, row.version, state, now)) {
        return { mine: true, revoked: false, activeState: state, version: row.version + 1 };
      }
    }
    return null;
  } catch (error) {
    console.warn('device heartbeat failed (ignored):', error?.message || error);
    return null;
  }
}

// Routes: POST /api/device-session  { action: status|claim|release, employeeId, deviceId, force? }
export async function handleDeviceSession(request, env, url) {
  if (url.pathname !== '/api/device-session') return null;
  if (request.method !== 'POST') return jsonRes({ success: false, error: 'Method not allowed.' }, 405);

  let body = {};
  try { body = await request.json(); } catch { body = {}; }
  const employeeId = cleanId(body.employeeId);
  const deviceId = cleanId(body.deviceId);
  const action = String(body.action || '');
  if (!employeeId || !deviceId) return jsonRes({ success: false, error: 'employeeId and deviceId are required.' }, 400);

  try {
    await ensureTable(env);
    const now = Date.now();

    if (action === 'status') {
      const row = await getRow(env, employeeId);
      return jsonRes({ success: true, ...publicView(row, deviceId, now) });
    }

    if (action === 'release') {
      await env.DB.prepare(
        `UPDATE device_timer_sessions SET state = 'stopped', last_seen = ?, updated_at = ?
          WHERE employee_id = ? AND device_id = ?`
      ).bind(now, new Date(now).toISOString(), employeeId, deviceId).run();
      return jsonRes({ success: true });
    }

    if (action === 'claim') {
      const force = body.force === true;
      for (let attempt = 0; attempt < 3; attempt++) {
        const row = await getRow(env, employeeId);

        if (!row) {
          if (await insertFirst(env, employeeId, deviceId, 'active', now)) {
            return jsonRes({ success: true, granted: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
          }
          continue;
        }
        if (row.device_id === deviceId) {
          await env.DB.prepare(
            `UPDATE device_timer_sessions SET state = 'active', last_seen = ?, updated_at = ?
              WHERE employee_id = ? AND device_id = ?`
          ).bind(now, new Date(now).toISOString(), employeeId, deviceId).run();
          return jsonRes({ success: true, granted: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
        }
        if (heldByOther(row, deviceId, now) && !force) {
          return jsonRes({ success: true, granted: false, conflict: true, ...publicView(row, deviceId, now) });
        }
        if (await casTakeOver(env, employeeId, deviceId, row.version, 'active', now)) {
          return jsonRes({ success: true, granted: true, switched: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
        }
      }
      // Another device changed the row at the same moment: report, never double-activate.
      const latest = await getRow(env, employeeId);
      return jsonRes({ success: true, granted: false, retry: true, ...publicView(latest, deviceId, now) });
    }

    return jsonRes({ success: false, error: 'Unknown action.' }, 400);
  } catch (error) {
    return jsonRes({ success: false, error: 'Device session unavailable.' }, 500);
  }
}