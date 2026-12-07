// // FEATURE 15: cross-device timer sync (one active timer device per employee).
// // Backend is authoritative. No polling is added: the existing 30s
// // /api/tracker-status heartbeat carries the deviceId and gets the answer back.
// // Fail-open: any error here never breaks the timer.

// const FRESH_MS = 90 * 1000; // same stale rule as the admin live status
// let tableReady = false;

// const jsonRes = (data, status = 200) =>
//   new Response(JSON.stringify(data), {
//     status,
//     headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
//   });

// async function ensureTable(env) {
//   if (tableReady) return;
//   await env.DB.prepare(
//     `CREATE TABLE IF NOT EXISTS device_timer_sessions (
//       employee_id TEXT PRIMARY KEY, device_id TEXT NOT NULL,
//       version INTEGER NOT NULL DEFAULT 1, state TEXT NOT NULL DEFAULT 'stopped',
//       last_seen INTEGER NOT NULL, updated_at TEXT NOT NULL)`
//   ).run();
//   tableReady = true;
// }

// const cleanId = (v) => String(v || '').trim().slice(0, 100);
// const cleanState = (v) => (['active', 'paused', 'stopped'].includes(v) ? v : 'stopped');
// const getRow = (env, employeeId) =>
//   env.DB.prepare('SELECT * FROM device_timer_sessions WHERE employee_id = ?').bind(employeeId).first();

// // Another device is "really" holding the timer only if it is fresh AND not stopped.
// const heldByOther = (row, deviceId, now) =>
//   !!row && row.device_id !== deviceId && row.state !== 'stopped' && now - row.last_seen <= FRESH_MS;

// const publicView = (row, deviceId, now) => ({
//   version: row ? row.version : 0,
//   activeDeviceId: row ? row.device_id : null,
//   state: row ? row.state : 'stopped',
//   isMine: !!row && row.device_id === deviceId,
//   otherDeviceActive: heldByOther(row, deviceId, now),
// });

// // Compare-and-set take-over: only succeeds if nobody changed the row meanwhile.
// async function casTakeOver(env, employeeId, deviceId, expectedVersion, state, now) {
//   const r = await env.DB.prepare(
//     `UPDATE device_timer_sessions
//         SET device_id = ?, version = version + 1, state = ?, last_seen = ?, updated_at = ?
//       WHERE employee_id = ? AND version = ?`
//   ).bind(deviceId, state, now, new Date(now).toISOString(), employeeId, expectedVersion).run();
//   return (r?.meta?.changes || 0) > 0;
// }

// async function insertFirst(env, employeeId, deviceId, state, now) {
//   const r = await env.DB.prepare(
//     `INSERT OR IGNORE INTO device_timer_sessions (employee_id, device_id, version, state, last_seen, updated_at)
//      VALUES (?, ?, 1, ?, ?, ?)`
//   ).bind(employeeId, deviceId, state, now, new Date(now).toISOString()).run();
//   return (r?.meta?.changes || 0) > 0;
// }

// // Called from /api/tracker-status. Returns null (legacy/no deviceId or error)
// // or { mine, revoked, activeState, version }.
// export async function heartbeatDevice(env, employeeId, deviceIdRaw, statusRaw) {
//   try {
//     const deviceId = cleanId(deviceIdRaw);
//     if (!deviceId || !employeeId) return null;
//     await ensureTable(env);
//     const state = cleanState(statusRaw);
//     const now = Date.now();

//     for (let attempt = 0; attempt < 3; attempt++) {
//       const row = await getRow(env, employeeId);

//       if (!row) {
//         if (state === 'stopped') return { mine: true, revoked: false, activeState: 'stopped', version: 0 };
//         if (await insertFirst(env, employeeId, deviceId, state, now)) return { mine: true, revoked: false, activeState: state, version: 1 };
//         continue; // lost the insert race: re-read
//       }

//       if (row.device_id === deviceId) {
//         await env.DB.prepare(
//           'UPDATE device_timer_sessions SET state = ?, last_seen = ?, updated_at = ? WHERE employee_id = ? AND device_id = ?'
//         ).bind(state, now, new Date(now).toISOString(), employeeId, deviceId).run();
//         return { mine: true, revoked: false, activeState: state, version: row.version };
//       }

//       // A different device owns the row.
//       if (state === 'stopped') {
//         // A non-owner reporting "stopped" must never touch the owner's state.
//         return { mine: false, revoked: false, activeState: row.state, version: row.version };
//       }
//       if (heldByOther(row, deviceId, now)) {
//         return { mine: false, revoked: true, activeState: row.state, version: row.version };
//       }
//       // Owner is stale/stopped: this device may take over safely.
//       if (await casTakeOver(env, employeeId, deviceId, row.version, state, now)) {
//         return { mine: true, revoked: false, activeState: state, version: row.version + 1 };
//       }
//     }
//     return null;
//   } catch (error) {
//     console.warn('device heartbeat failed (ignored):', error?.message || error);
//     return null;
//   }
// }

// // Routes: POST /api/device-session  { action: status|claim|release, employeeId, deviceId, force? }
// export async function handleDeviceSession(request, env, url) {
//   if (url.pathname !== '/api/device-session') return null;
//   if (request.method !== 'POST') return jsonRes({ success: false, error: 'Method not allowed.' }, 405);

//   let body = {};
//   try { body = await request.json(); } catch { body = {}; }
//   const employeeId = cleanId(body.employeeId);
//   const deviceId = cleanId(body.deviceId);
//   const action = String(body.action || '');
//   if (!employeeId || !deviceId) return jsonRes({ success: false, error: 'employeeId and deviceId are required.' }, 400);

//   try {
//     await ensureTable(env);
//     const now = Date.now();

//     if (action === 'status') {
//       const row = await getRow(env, employeeId);
//       return jsonRes({ success: true, ...publicView(row, deviceId, now) });
//     }

//     if (action === 'release') {
//       await env.DB.prepare(
//         `UPDATE device_timer_sessions SET state = 'stopped', last_seen = ?, updated_at = ?
//           WHERE employee_id = ? AND device_id = ?`
//       ).bind(now, new Date(now).toISOString(), employeeId, deviceId).run();
//       return jsonRes({ success: true });
//     }

//     if (action === 'claim') {
//       const force = body.force === true;
//       for (let attempt = 0; attempt < 3; attempt++) {
//         const row = await getRow(env, employeeId);

//         if (!row) {
//           if (await insertFirst(env, employeeId, deviceId, 'active', now)) {
//             return jsonRes({ success: true, granted: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
//           }
//           continue;
//         }
//         if (row.device_id === deviceId) {
//           await env.DB.prepare(
//             `UPDATE device_timer_sessions SET state = 'active', last_seen = ?, updated_at = ?
//               WHERE employee_id = ? AND device_id = ?`
//           ).bind(now, new Date(now).toISOString(), employeeId, deviceId).run();
//           return jsonRes({ success: true, granted: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
//         }
//         if (heldByOther(row, deviceId, now) && !force) {
//           return jsonRes({ success: true, granted: false, conflict: true, ...publicView(row, deviceId, now) });
//         }
//         if (await casTakeOver(env, employeeId, deviceId, row.version, 'active', now)) {
//           return jsonRes({ success: true, granted: true, switched: true, ...publicView(await getRow(env, employeeId), deviceId, now) });
//         }
//       }
//       // Another device changed the row at the same moment: report, never double-activate.
//       const latest = await getRow(env, employeeId);
//       return jsonRes({ success: true, granted: false, retry: true, ...publicView(latest, deviceId, now) });
//     }

//     return jsonRes({ success: false, error: 'Unknown action.' }, 400);
//   } catch (error) {
//     return jsonRes({ success: false, error: 'Device session unavailable.' }, 500);
//   }
// }

// FEATURE 15: tiny helper for cross-device timer sync.
// The device id identifies this browser profile (kept in localStorage, so a
// refresh or a re-login keeps the same device). The server is authoritative.

const DEVICE_KEY = 'wm_device_id';

export const getDeviceId = (): string => {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `d-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return `d-tmp-${Date.now()}`;
  }
};

export interface DeviceSessionReply {
  success: boolean;
  granted?: boolean;
  conflict?: boolean;
  retry?: boolean;
  switched?: boolean;
  isMine?: boolean;
  otherDeviceActive?: boolean;
  state?: string;
  version?: number;
}

// Returns null on any failure so callers can fail open (timer keeps working).
export const callDeviceSession = async (
  backendUrl: string,
  action: 'status' | 'claim' | 'release',
  payload: { employeeId: string; deviceId: string; force?: boolean },
  keepalive = false
): Promise<DeviceSessionReply | null> => {
  try {
    const response = await fetch(`${backendUrl}/api/device-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
      cache: 'no-store',
      keepalive,
    });
    const data = await response.json();
    return response.ok && data?.success ? (data as DeviceSessionReply) : null;
  } catch {
    return null;
  }
};