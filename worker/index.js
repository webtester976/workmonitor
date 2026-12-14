// import { handleForgottenTime } from './forgotten-time.js';
// import { handleBroadcast } from './broadcast.js';

// // ====================================================
// // FORGOTTEN TIME: admin-approved seconds (D1: forgotten_time_requests)
// // Only status = 'approved' counts. Pending/declined are ignored.
// // Returns Map<dateKey, approvedSeconds>. Actual tracker time is never changed.
// // ====================================================
// async function getApprovedForgottenByDate(env, employeeId) {
//   const map = new Map();
//   try {
//     const rs = await env.DB
//       .prepare(`
//         SELECT date_key, COALESCE(SUM(approved_seconds), 0) AS total
//         FROM forgotten_time_requests
//         WHERE employee_id = ?
//           AND status = 'approved'
//         GROUP BY date_key
//       `)
//       .bind(employeeId)
//       .all();
//     for (const r of rs.results || []) {
//       map.set(r.date_key, Number(r.total) || 0);
//     }
//   } catch (error) {
//     console.warn('Forgotten time lookup failed:', error && error.message);
//   }
//   return map;
// }




// const ACTIVITY_SNAPSHOT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS activity_snapshots (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     date_key TEXT NOT NULL,
//     screenshot_key TEXT NOT NULL,
//     captured_at TEXT NOT NULL,
//     mouse_moves INTEGER NOT NULL DEFAULT 0,
//     mouse_clicks INTEGER NOT NULL DEFAULT 0,
//     key_presses INTEGER NOT NULL DEFAULT 0,
//     active_seconds INTEGER NOT NULL DEFAULT 0,
//     tracked_seconds INTEGER NOT NULL DEFAULT 0,
//     created_at TEXT NOT NULL,
//     UNIQUE(employee_id, date_key, screenshot_key)
//   )
// `;

// async function ensureActivitySnapshotSchema(env) {
//   await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();

//   const columns = [
//     'active_seconds',
//     'tracked_seconds',
//   ];

//   for (const column of columns) {
//     try {
//       await env.DB.prepare(
//         `ALTER TABLE activity_snapshots ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`
//       ).run();
//     } catch (error) {
//       const message = String(error?.message || error).toLowerCase();

//       if (!message.includes('duplicate column')) {
//         throw error;
//       }
//     }
//   }
// }


// function json(data, status = 200) {
//   return Response.json(data, {
//     status,
//     headers: {
//       'Access-Control-Allow-Origin': '*',
//       'Access-Control-Allow-Headers': 'Content-Type, Authorization, ngrok-skip-browser-warning',
//       'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//     },
//   });
// }

// function normalizeEmail(value) {
//   return String(value || '').trim().toLowerCase();
// }

// function getFullName(firstName, lastName, name) {
//   const combined = `${firstName || ''} ${lastName || ''}`.trim();
//   return combined || String(name || '').trim();
// }

// function employeeToPublic(row) {
//   if (!row) {
//     return null;
//   }

//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,

//     password:
//       row.password || '',

//     role: row.role,
//     approved: Boolean(row.approved),
//     createdAt: row.created_at,
//     approvedAt: row.approved_at,
//   };
// }

// function pendingToPublic(row) {
//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,
//     requestedAt: row.requested_at,
//     timestamp: row.requested_at,
//     status: row.status || 'pending',
//   };
// }

// async function parseBody(request) {
//   try {
//     return await request.json();
//   } catch {
//     return {};
//   }
// }

// function isDateKey(value) {
//   return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
// }

// function todayKey() {
//   // WorkMonitor daily totals use India Standard Time, not UTC. Using UTC
//   // here can put the API's 'today' record on a different date from the UI.
//   return indiaDateKey(new Date());
// }

// function monthKey() {
//   return todayKey().slice(0, 7);
// }

// function indiaDateKey(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
//   }).formatToParts(date);
//   const part = (type) => parts.find((item) => item.type === type)?.value || '';
//   return `${part('year')}-${part('month')}-${part('day')}`;
// }

// const SCREENSHOT_INDEX_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS screenshot_index (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     email TEXT,
//     date_key TEXT NOT NULL,
//     file_name TEXT NOT NULL,
//     storage_key TEXT NOT NULL UNIQUE,
//     content_type TEXT NOT NULL DEFAULT 'image/webp',
//     uploaded_at TEXT NOT NULL
//   )
// `;

// const SCREENSHOT_INDEX_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
//   ON screenshot_index (employee_id, date_key)
// `;

// const TRACKER_EVENT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS tracker_events (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     event_type TEXT NOT NULL,
//     event_at TEXT NOT NULL,
//     date_key TEXT NOT NULL
//   )
// `;

// // Index so "uploaded after X" queries (used by local-sync) read only the NEW rows
// // instead of scanning the whole screenshot_index table.
// const SCREENSHOT_UPLOADED_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
//   ON screenshot_index (uploaded_at, id)
// `;

// // Without this index every "events for employee + date" query scans the WHOLE table.
// const TRACKER_EVENT_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
//   ON tracker_events (employee_id, date_key)
// `;

// // Cache table setup per warm Worker isolate; do not issue CREATE TABLE on every event.
// let trackerEventTableReady = false;

// async function ensureTrackerEventTable(env) {
//   if (trackerEventTableReady) return;
//   await env.DB.prepare(TRACKER_EVENT_TABLE_SQL).run();
//   await env.DB.prepare(TRACKER_EVENT_INDEX_SQL).run();
//   trackerEventTableReady = true;
// }

// function safeFileName(
//   value,
//   fallback = `Screen_${Date.now()}.webp`
// ) {
//   const clean = String(value || '')
//     .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
//     .trim();

//   return clean || fallback;
// }

// function screenshotPrefix(
//   employeeId,
//   dateKey = ''
// ) {
//   return `shot:${employeeId}:${dateKey}`;
// }


// const INDIA_TIME_ZONE = 'Asia/Kolkata';
// const TRACKING_START_MINUTES = 8 * 60 + 30;
// const TRACKING_END_MINUTES = 20 * 60 + 30;

// function isScreenshotUploadWindowOpen(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-IN', {
//     timeZone: INDIA_TIME_ZONE,
//     hour: '2-digit',
//     minute: '2-digit',
//     hourCycle: 'h23',
//   }).formatToParts(date);

//   const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
//   const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
//   const minutes = hour * 60 + minute;

//   return minutes >= TRACKING_START_MINUTES && minutes <= TRACKING_END_MINUTES;
// }

// // Run the CREATE TABLE/INDEX statements only once per Worker instance.
// // Doing it for every screenshot burned 2 subrequests per file and made large
// // batches hit Cloudflare's subrequest limit.
// let screenshotIndexReady = false;

// // Hard cap per request so a batch can never exceed Worker memory/subrequest limits.
// const MAX_FILES_PER_BATCH_REQUEST = 12;

// // Changes whenever this file changes. Open /api/version to confirm which
// // Worker code is really live.
// const BUILD_ID = '2026-10-24-bundle-3-keep10d';

// const UPLOAD_ERRORS_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS upload_errors (
//     id INTEGER PRIMARY KEY AUTOINCREMENT,
//     at TEXT NOT NULL,
//     employee_id TEXT,
//     message TEXT,
//     failed_count INTEGER,
//     uploaded_count INTEGER
//   )
// `;

// async function ensureScreenshotIndex(env) {
//   if (screenshotIndexReady) return;
//   await env.DB.prepare(SCREENSHOT_INDEX_TABLE_SQL).run();
//   await env.DB.prepare(SCREENSHOT_INDEX_INDEX_SQL).run();
//   await env.DB.prepare(SCREENSHOT_UPLOADED_INDEX_SQL).run();
//   await env.DB.prepare(UPLOAD_ERRORS_TABLE_SQL).run();

//   // Bundle columns: several screenshots of one upload batch share ONE KV
//   // object (1 KV write per batch instead of 1 per screenshot).
//   const info = await env.DB.prepare(`PRAGMA table_info(screenshot_index)`).all();
//   const columns = new Set((info.results || []).map((row) => row.name));
//   for (const [name, type] of [
//     ['bundle_key', 'TEXT'],
//     ['bundle_offset', 'INTEGER'],
//     ['bundle_length', 'INTEGER'],
//     ['purged_at', 'TEXT'],
//   ]) {
//     if (columns.has(name)) continue;
//     try {
//       await env.DB.prepare(`ALTER TABLE screenshot_index ADD COLUMN ${name} ${type}`).run();
//     } catch (error) {
//       if (!/duplicate column/i.test(String(error?.message || error))) throw error;
//     }
//   }

//   await env.DB.prepare(`
//     CREATE INDEX IF NOT EXISTS idx_screenshot_purge
//     ON screenshot_index (purged_at, date_key)
//   `).run();

//   screenshotIndexReady = true;
// }

// // ======================================================
// // CLEANUP: keeps Cloudflare KV from filling up.
// // Screenshots older than RETENTION_DAYS are removed from KV (the copies on the
// // admin PC D: drive stay forever). The index rows stay, so history/counts
// // still show; only the old image itself is gone from the cloud.
// // Runs from the cron trigger in wrangler.jsonc (night time, IST).
// // ======================================================

// const DEFAULT_RETENTION_DAYS = 10;
// const PURGE_KV_DELETES_PER_RUN = 100; // 8 runs/night = 800 < 1000 free deletes/day

// async function purgeOldScreenshots(env) {
//   await ensureScreenshotIndex(env);

//   const retentionDays = Math.max(
//     2,
//     Number(env.RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
//   );
//   const cutoffDate = new Date(
//     Date.now() + 5.5 * 60 * 60 * 1000 - retentionDays * 24 * 60 * 60 * 1000
//   ).toISOString().slice(0, 10);

//   const result = await env.DB
//     .prepare(`
//       SELECT id, storage_key, bundle_key
//       FROM screenshot_index
//       WHERE purged_at IS NULL AND date_key < ?
//       ORDER BY date_key ASC
//       LIMIT 1500
//     `)
//     .bind(cutoffDate)
//     .all();

//   const rows = result.results || [];
//   if (rows.length === 0) return { deleted: 0, rows: 0, cutoffDate };

//   // One KV object per bundle, or one per old single-file screenshot.
//   const keyToRowIds = new Map();
//   for (const row of rows) {
//     const kvKey = row.bundle_key || row.storage_key;
//     if (!keyToRowIds.has(kvKey)) {
//       if (keyToRowIds.size >= PURGE_KV_DELETES_PER_RUN) continue;
//       keyToRowIds.set(kvKey, []);
//     }
//     keyToRowIds.get(kvKey).push(row.id);
//   }

//   const purgedAt = new Date().toISOString();
//   const rowIds = [];
//   let deleted = 0;

//   for (const [kvKey, ids] of keyToRowIds) {
//     try {
//       await env.SCREENSHOTS.delete(kvKey);
//       deleted += 1;
//       rowIds.push(...ids);
//     } catch (error) {
//       console.error('Purge: KV delete failed (probably daily delete limit):', error);
//       break;
//     }
//   }

//   for (let i = 0; i < rowIds.length; i += 90) {
//     await env.DB.batch(
//       rowIds.slice(i, i + 90).map((id) =>
//         env.DB.prepare(`UPDATE screenshot_index SET purged_at = ? WHERE id = ?`)
//           .bind(purgedAt, id)
//       )
//     );
//   }

//   return { deleted, rows: rowIds.length, cutoffDate };
// }

// async function logUploadError(env, employeeIds, message, failedCount, uploadedCount) {
//   try {
//     await env.DB.prepare(`
//       INSERT INTO upload_errors (at, employee_id, message, failed_count, uploaded_count)
//       VALUES (?, ?, ?, ?, ?)
//     `).bind(
//       new Date().toISOString(),
//       [...new Set(employeeIds)].join(',').slice(0, 200),
//       String(message || '').slice(0, 400),
//       failedCount,
//       uploadedCount
//     ).run();
//     // Keep the table small.
//     await env.DB.prepare(`DELETE FROM upload_errors WHERE at < ?`)
//       .bind(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
//       .run();
//   } catch (error) {
//     console.error('Could not log upload error:', error);
//   }
// }

// // Stores all screenshots of one upload batch as ONE KV object and indexes
// // every screenshot in D1 with its byte range inside that object.
// async function storeScreenshotBundle(env, entries) {
//   await ensureScreenshotIndex(env);

//   const uploadedAt = new Date().toISOString();
//   const prepared = [];
//   const buffers = [];
//   let totalBytes = 0;

//   for (const entry of entries) {
//     const buffer = await entry.file.arrayBuffer();
//     const dateKey = isDateKey(entry.requestedDateKey) ? entry.requestedDateKey : todayKey();
//     const fileName = safeFileName(entry.requestedFileName || entry.file.name, `Screen_${Date.now()}.webp`);
//     const storageKey = `shot:${entry.employee.id}:${dateKey}:${Date.now()}:${crypto.randomUUID()}:${fileName}`;

//     prepared.push({
//       employee: entry.employee,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType: entry.file.type || 'image/webp',
//       offset: totalBytes,
//       length: buffer.byteLength,
//     });
//     buffers.push(buffer);
//     totalBytes += buffer.byteLength;
//   }

//   const bundle = new Uint8Array(totalBytes);
//   let position = 0;
//   for (const buffer of buffers) {
//     bundle.set(new Uint8Array(buffer), position);
//     position += buffer.byteLength;
//   }

//   const bundleKey = `bundle:${Date.now()}:${crypto.randomUUID()}`;
// await env.SCREENSHOTS.put(bundleKey, bundle, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: { bundle: true, count: prepared.length, uploadedAt },
// });

//   try {
//     await env.DB.batch(
//       prepared.map((item) =>
//         env.DB.prepare(`
//           INSERT INTO screenshot_index (
//             id, employee_id, employee_name, email, date_key,
//             file_name, storage_key, content_type, uploaded_at,
//             bundle_key, bundle_offset, bundle_length
//           )
//           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//           ON CONFLICT(storage_key) DO NOTHING
//         `).bind(
//           item.storageKey,
//           item.employee.id,
//           item.employee.name,
//           item.employee.email,
//           item.dateKey,
//           item.fileName,
//           item.storageKey,
//           item.contentType,
//           uploadedAt,
//           bundleKey,
//           item.offset,
//           item.length
//         )
//       )
//     );
//   } catch (error) {
//     await env.SCREENSHOTS.delete(bundleKey).catch(() => {});
//     throw error;
//   }
// }

// async function storeScreenshot(env, employee, file, requestedFileName, requestedDateKey, origin) {
//   await ensureScreenshotIndex(env);
//   const dateKey = isDateKey(requestedDateKey) ? requestedDateKey : todayKey();
//   const fileName = safeFileName(requestedFileName || file.name, `Screen_${Date.now()}.webp`);
//   const uniqueId = crypto.randomUUID();
//   const storageKey = `shot:${employee.id}:${dateKey}:${Date.now()}:${uniqueId}:${fileName}`;
//   const arrayBuffer = await file.arrayBuffer();
//   const uploadedAt = new Date().toISOString();
//   const contentType = file.type || 'image/webp';

//   await env.SCREENSHOTS.put(storageKey, arrayBuffer, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: {
//     fileName,
//     employeeId: employee.id,
//     employeeName: employee.name,
//     email: employee.email,
//     dateKey,
//     contentType,
//     uploadedAt,
//   },
// });

//   try {
//     await env.DB.prepare(`
//       INSERT INTO screenshot_index (
//         id, employee_id, employee_name, email, date_key,
//         file_name, storage_key, content_type, uploaded_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(storage_key)
//       DO UPDATE SET
//         employee_id = excluded.employee_id,
//         employee_name = excluded.employee_name,
//         email = excluded.email,
//         date_key = excluded.date_key,
//         file_name = excluded.file_name,
//         content_type = excluded.content_type,
//         uploaded_at = excluded.uploaded_at
//     `).bind(
//       storageKey,
//       employee.id,
//       employee.name,
//       employee.email,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType,
//       uploadedAt
//     ).run();
//   } catch (error) {
//     await env.SCREENSHOTS.delete(storageKey);
//     throw error;
//   }

//   return {
//     fileId: storageKey,
//     fileName,
//     filePath: storageKey,
//     employeeId: employee.id,
//     firstName: employee.first_name || '',
//     lastName: employee.last_name || '',
//     employeeName: employee.name,
//     email: employee.email,
//     monthFolder: dateKey.slice(0, 7),
//     dateKey,
//     localUrl: `${origin}/api/screenshot-file?key=${encodeURIComponent(storageKey)}`,
//   };
// }


// // ====================================================
// // SCREENSHOT COUNT - D1
// // ====================================================

// async function countScreenshots(
//   env,
//   employeeId,
//   dateKey
// ) {
//   const row = await env.DB
//     .prepare(`
//       SELECT COUNT(*) AS total
//       FROM screenshot_index
//       WHERE employee_id = ?
//         AND date_key = ?
//     `)
//     .bind(
//       employeeId,
//       dateKey
//     )
//     .first();

//   return Number(
//     row?.total || 0
//   );
// }


// // ====================================================
// // GET SCREENSHOT KEYS FOR EMPLOYEE - D1
// // Used when deleting an employee.
// // No KV list() call.
// // ====================================================

// async function listAllScreenshotKeys(
//   env,
//   employeeId
// ) {
//   const result = await env.DB
//     .prepare(`
//       SELECT storage_key AS name
//       FROM screenshot_index
//       WHERE employee_id = ?
//       ORDER BY uploaded_at DESC
//     `)
//     .bind(
//       employeeId
//     )
//     .all();

//   return (
//     result.results ||
//     []
//   );
// }


// // ====================================================
// // API
// // ====================================================

// async function handleApi(
//   request,
//   env
// ) {
//   const url =
//     new URL(
//       request.url
//     );

//   const pathname =
//     url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

//   const method =
//     request.method;


//   // ====================================================
//   // OPTIONS / CORS
//   // ====================================================

//   if (
//     method ===
//     'OPTIONS'
//   ) {
//     return new Response(
//       null,
//       {
//         status: 204,

//         headers: {
//           'Access-Control-Allow-Origin':
//             '*',

//           'Access-Control-Allow-Headers':
//             'Content-Type, Authorization, ngrok-skip-browser-warning',

//           'Access-Control-Allow-Methods':
//             'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//         },
//       }
//     );
//   }



//   // ====================================================
//   // FORGOTTEN TIME (D1) - routes live in ./forgotten-time.js
//   // ====================================================

//   {
//     const forgottenResponse = await handleForgottenTime(request, env, url);

//     if (forgottenResponse) {
//       return forgottenResponse;
//     }
//   }

//   {
//     const broadcastResponse = await handleBroadcast(request, env, url);

//     if (broadcastResponse) {
//       return broadcastResponse;
//     }
//   }

//   // ====================================================
//   // HEALTH
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/health'
//   ) {
//     return json({
//       success: true,

//       ok: true,

//       storage:
//         'Cloudflare D1',

//       screenshotStorageMode:
//         env.SCREENSHOTS
//           ? 'Cloudflare KV'
//           : 'disabled',

//       screenshotUploadEnabled:
//         Boolean(
//           env.SCREENSHOTS
//         ),

//       database:
//         'workmonitor-db',

//       serverTime:
//         new Date()
//           .toISOString(),
//     });
//   }


//   // ====================================================
//   // EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           ORDER BY created_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       employees:
//         result.results.map(
//           employeeToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // REQUEST SIGNUP
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/request-signup'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );

//     const firstName =
//       String(
//         body.firstName ||
//         ''
//       ).trim();

//     const lastName =
//       String(
//         body.lastName ||
//         ''
//       ).trim();

//     const name =
//       getFullName(
//         firstName,
//         lastName,
//         body.name
//       );

//     const email =
//       normalizeEmail(
//         body.email
//       );

//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !name ||
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'First name, last name, email and password are required.',
//         },
//         400
//       );
//     }


//     const active =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (active) {
//       return json(
//         {
//           success: false,

//           error:
//             'An active employee account already exists with this email.',
//         },
//         409
//       );
//     }


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (pending) {
//       return json(
//         {
//           success: false,

//           pending: true,

//           error:
//             'Your signup request is already waiting for administrator approval.',
//         },
//         409
//       );
//     }


//     const id =
//       body.id ||
//       `pending-${Date.now()}`;

//     const requestedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO pending_signups (
//           id,
//           first_name,
//           last_name,
//           name,
//           email,
//           password,
//           requested_at,
//           status
//         )
//         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
//       `)
//       .bind(
//         id,
//         firstName,
//         lastName,
//         name,
//         email,
//         password,
//         requestedAt
//       )
//       .run();


//     return json(
//       {
//         success: true,

//         pending: true,

//         signup: {
//           id,
//           firstName,
//           lastName,
//           name,
//           email,
//           requestedAt,

//           timestamp:
//             requestedAt,

//           status:
//             'pending',
//         },

//         message:
//           'Signup request sent. Please wait for administrator approval.',
//       },
//       202
//     );
//   }


//   // ====================================================
//   // PENDING EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/pending-employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           ORDER BY requested_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       pending:
//         result.results.map(
//           pendingToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // APPROVE EMPLOYEE
//   // ====================================================

//   const approveMatch =
//     pathname.match(
//       /^\/api\/approve-employee\/([^/]+)$/
//     );


//   if (
//     method === 'POST' &&
//     approveMatch
//   ) {
//     const pendingId =
//       decodeURIComponent(
//         approveMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           pendingId
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           pending.email
//         )
//         .first();


//     if (existing) {
//       await env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         )
//         .run();


//       return json(
//         {
//           success: false,

//           error:
//             'Employee is already active.',
//         },
//         409
//       );
//     }


//     const employeeId =
//       `emp-${Date.now()}-${crypto
//         .randomUUID()
//         .slice(
//           0,
//           6
//         )}`;


//     const now =
//       new Date()
//         .toISOString();


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           INSERT INTO employees (
//             id,
//             first_name,
//             last_name,
//             name,
//             email,
//             password,
//             role,
//             approved,
//             created_at,
//             approved_at
//           )
//           VALUES (?, ?, ?, ?, ?, ?, 'employee', 1, ?, ?)
//         `)
//         .bind(
//           employeeId,
//           pending.first_name ||
//             '',
//           pending.last_name ||
//             '',
//           pending.name,
//           pending.email,
//           pending.password,
//           now,
//           now
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         ),
//     ]);


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // REJECT EMPLOYEE
//   // ====================================================

//   const rejectMatch =
//     pathname.match(
//       /^\/api\/reject-employee\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     rejectMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         rejectMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     await env.DB
//       .prepare(`
//         DELETE FROM pending_signups
//         WHERE id = ?
//       `)
//       .bind(
//         id
//       )
//       .run();


//     return json({
//       success: true,
//     });
//   }


//   // ====================================================
//   // DIRECT REGISTRATION DISABLED
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/register-employee'
//   ) {
//     return json(
//       {
//         success: false,

//         error:
//           'Direct registration is disabled. Use /api/request-signup.',
//       },
//       410
//     );
//   }


//   // ====================================================
//   // LOGIN BOOTSTRAP DATA
//   // ====================================================

//   async function getCaptureSettingsRow() {
//     const row = await env.DB
//       .prepare(`
//         SELECT *
//         FROM capture_settings
//         WHERE id = 1
//       `)
//       .first();

//     return {
//       captureMode: row?.capture_mode || 'random_count_window',
//       captureWindowSeconds: Number(row?.capture_window_seconds || 600),
//       screenshotsPerWindow: Number(row?.screenshots_per_window || 5),
//       presetId: row?.preset_id || '10m-5',
//       lockIntervalForEmployees: Boolean(row?.lock_interval_for_employees ?? 1),
//       captureIntervalSeconds: Number(row?.capture_window_seconds || 600),
//       autoCaptureIntervalMinutes: Math.max(1, Math.round(Number(row?.capture_window_seconds || 600) / 60)),
//       allowedIntervals: [10, 60, 120, 300, 600, 900],
//       updatedAt: row?.updated_at || null,
//     };
//   }

//   // ====================================================
//   // ADMIN LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-admin'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const admin =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM admins
//           WHERE email = ?
//             AND active = 1
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (!admin) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const encoder =
//       new TextEncoder();


//     const passwordKey =
//       await crypto.subtle.importKey(
//         'raw',

//         encoder.encode(
//           password
//         ),

//         {
//           name:
//             'PBKDF2',
//         },

//         false,

//         [
//           'deriveBits',
//         ]
//       );


//     const saltBytes =
//       encoder.encode(
//         String(
//           admin.password_salt
//         )
//       );


//     const derivedBits =
//       await crypto.subtle.deriveBits(
//         {
//           name:
//             'PBKDF2',

//           hash:
//             'SHA-256',

//           salt:
//             saltBytes,

//           iterations:
//             Number(
//               admin.iterations ||
//               100000
//             ),
//         },

//         passwordKey,

//         256
//       );


//     const derivedHash =
//       Array.from(
//         new Uint8Array(
//           derivedBits
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     if (
//       derivedHash !==
//       String(
//         admin.password_hash
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const now =
//       new Date()
//         .toISOString();


//     // ----------------------------------------------------
//     // Update last login
//     // ----------------------------------------------------

//     await env.DB
//       .prepare(`
//         UPDATE admins
//         SET last_login_at = ?
//         WHERE id = ?
//       `)
//       .bind(
//         now,
//         admin.id
//       )
//       .run();


//     // ----------------------------------------------------
//     // Generate secure session token
//     // ----------------------------------------------------

//     const tokenBytes =
//       crypto.getRandomValues(
//         new Uint8Array(
//           32
//         )
//       );


//     const sessionToken =
//       Array.from(
//         tokenBytes
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const tokenHashBuffer =
//       await crypto.subtle.digest(
//         'SHA-256',

//         new TextEncoder()
//           .encode(
//             sessionToken
//           )
//       );


//     const tokenHash =
//       Array.from(
//         new Uint8Array(
//           tokenHashBuffer
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const expiresAt =
//       new Date(
//         Date.now() +
//         7 *
//           24 *
//           60 *
//           60 *
//           1000
//       )
//         .toISOString();


//     const sessionId =
//       `session-${crypto.randomUUID()}`;


//     // Remove expired sessions

//     await env.DB
//       .prepare(`
//         DELETE FROM admin_sessions
//         WHERE expires_at <= ?
//       `)
//       .bind(
//         now
//       )
//       .run();


//     // Save hashed session token

//     await env.DB
//       .prepare(`
//         INSERT INTO admin_sessions (
//           id,
//           admin_id,
//           token_hash,
//           created_at,
//           expires_at,
//           last_used_at
//         )
//         VALUES (?, ?, ?, ?, ?, ?)
//       `)
//       .bind(
//         sessionId,
//         admin.id,
//         tokenHash,
//         now,
//         expiresAt,
//         now
//       )
//       .run();


//     const [employeesResult, pendingResult, captureSettings] = await Promise.all([
//       env.DB.prepare(`SELECT * FROM employees WHERE approved = 1 ORDER BY created_at DESC`).all(),
//       env.DB.prepare(`SELECT * FROM pending_signups ORDER BY requested_at DESC`).all(),
//       getCaptureSettingsRow(),
//     ]);

//     const bootstrapSummary = [];
//     const bootstrapToday = todayKey();
//     const bootstrapMonth = monthKey();
//     for (const employee of employeesResult.results) {
//       const [todayRecord, monthResult, todayScreenshots] = await Promise.all([
//         env.DB.prepare(`SELECT total_seconds FROM tracker_time WHERE employee_id = ? AND date_key = ? LIMIT 1`).bind(employee.id, bootstrapToday).first(),
//         env.DB.prepare(`SELECT COALESCE(SUM(total_seconds), 0) AS total FROM tracker_time WHERE employee_id = ? AND date_key LIKE ?`).bind(employee.id, `${bootstrapMonth}%`).first(),
//         countScreenshots(env, employee.id, bootstrapToday),
//       ]);
//       bootstrapSummary.push({
//         employeeId: employee.id,
//         employeeName: employee.name,
//         firstName: employee.first_name || '',
//         lastName: employee.last_name || '',
//         email: employee.email,
//         today: bootstrapToday,
//         monthKey: bootstrapMonth,
//         todaySeconds: Number(todayRecord?.total_seconds || 0),
//         monthlySeconds: Number(monthResult?.total || 0),
//         todayScreenshots,
//       });
//     }

//     return json({
//       success: true,
//       token: sessionToken,
//       expiresAt,
//       admin: {
//         id: admin.id,
//         name: admin.name,
//         email: admin.email,
//         role: 'admin',
//         approved: true,
//         createdAt: admin.created_at,
//         lastActive: now,
//       },
//       bootstrap: {
//         employees: employeesResult.results.map(employeeToPublic),
//         pending: pendingResult.results.map(pendingToPublic),
//         captureSettings,
//         summary: bootstrapSummary,
//       },
//     });
//   }


//   // ====================================================
//   // EMPLOYEE LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE email = ?
//             AND password = ?
//             AND approved = 1
//           LIMIT 1
//         `)
//         .bind(
//           email,
//           password
//         )
//         .first();


//     if (!employee) {
//       const pending =
//         await env.DB
//           .prepare(`
//             SELECT id
//             FROM pending_signups
//             WHERE email = ?
//             LIMIT 1
//           `)
//           .bind(
//             email
//           )
//           .first();


//       if (pending) {
//         return json(
//           {
//             success: false,

//             pending: true,

//             error:
//               'Your account is waiting for administrator approval.',
//           },
//           403
//         );
//       }


//       return json(
//         {
//           success: false,

//           error:
//             'Invalid email or password.',
//         },
//         401
//       );
//     }


//     const captureSettings = await getCaptureSettingsRow();

//     return json({
//       success: true,
//       employee: employeeToPublic(employee),
//       bootstrap: {
//         captureSettings,
//       },
//     });
//   }


//   // ====================================================
//   // DELETE EMPLOYEE
//   // ====================================================

//   const employeeDeleteMatch =
//     pathname.match(
//       /^\/api\/employees\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     employeeDeleteMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         employeeDeleteMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     if (
//       env.SCREENSHOTS
//     ) {
//       const keys =
//         await listAllScreenshotKeys(
//           env,
//           id
//         );


//       for (
//         const item of
//         keys
//       ) {
//         await env.SCREENSHOTS.delete(
//           item.name
//         );
//       }
//     }


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           DELETE FROM screenshot_index
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM tracker_time
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         ),
//     ]);


//     return json({
//       success: true,

//       message:
//         'Employee account removed.',
//     });
//   }


//   // ====================================================
//   // PROVISION EMPLOYEE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/provision-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     return json({
//       success: true,

//       employeeId:
//         employee.id,

//       firstName:
//         employee.first_name ||
//         '',

//       lastName:
//         employee.last_name ||
//         '',

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       dateKey:
//         body.dateKey ||
//         todayKey(),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // LIVE TIMER STATUS (Cloudflare D1)
//   if (method === 'POST' && pathname === '/api/tracker-status') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const status = String(body.status || '').toLowerCase();
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);

//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const updatedAt = new Date().toISOString();
//     await env.DB.prepare("INSERT INTO tracker_status (employee_id, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at").bind(employeeId, status, updatedAt).run();
//     return json({ success: true, employeeId, status, updatedAt });
//   }

//   if (method === 'GET' && pathname === '/api/admin/tracker-status') {
//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const result = await env.DB.prepare("SELECT employee_id, status, updated_at FROM tracker_status").all();
//     const now = Date.now();
//     const statuses = {};
//     for (const row of (result.results || [])) {
//       let status = row.status;
//       if (status !== 'stopped' && now - new Date(row.updated_at).getTime() > 90000) status = 'stopped';
//       statuses[row.employee_id] = { status, updatedAt: row.updated_at };
//     }
//     return json({ success: true, statuses });
//   }
//   // TRACKER START / PAUSE / RESUME / STOP EVENT
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/tracker-event') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '');
//     const eventType = String(body.eventType || '').toLowerCase();
//     const allowedEvents = new Set(['start', 'pause', 'resume', 'stop']);
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!allowedEvents.has(eventType)) return json({ success: false, error: 'Invalid eventType.' }, 400);

//     const employee = await env.DB.prepare(
//       'SELECT id, name FROM employees WHERE id = ? LIMIT 1'
//     ).bind(employeeId).first();
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

//     await ensureTrackerEventTable(env);
//     const eventAt = new Date().toISOString();
//     const dateKey = indiaDateKey(new Date(eventAt));
//     const eventId = crypto.randomUUID();
//     await env.DB.prepare(`
//       INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
//       VALUES (?, ?, ?, ?, ?, ?)
//     `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', eventType, eventAt, dateKey).run();
//     return json({ success: true, event: { id: eventId, employeeId, eventType, eventAt, dateKey } });
//   }

//   // ====================================================
//   // TRACKER SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/tracker-time'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     const dateKey =
//       isDateKey(
//         body.dateKey
//       )
//         ? String(
//             body.dateKey
//           )
//         : todayKey();


//     const incoming =
//       Math.max(
//         0,

//         Math.floor(
//           Number(
//             body.totalSeconds
//           ) ||
//           0
//         )
//       );


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds, updated_at
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();

//     const existingSeconds = Math.max(
//       0,
//       Math.floor(Number(existing?.total_seconds) || 0)
//     );

//     // Reject stale browser tabs that try to restore a previous day's much
//     // larger total after an administrator corrects today's D1 record. A valid
//     // running tracker can only advance by elapsed wall-clock time, with a
//     // five-minute allowance for timer/network drift.
//     if (existing && incoming > existingSeconds) {
//       const lastUpdatedMs = Date.parse(String(existing.updated_at || ''));
//       const elapsedSeconds = Number.isFinite(lastUpdatedMs)
//         ? Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000))
//         : 0;
//       const maxPlausibleSeconds = existingSeconds + elapsedSeconds + 300;

//       if (incoming > maxPlausibleSeconds) {
//         return json({
//           success: true,
//           ignoredStaleUpdate: true,
//           employeeId,
//           dateKey,
//           totalSeconds: existingSeconds,
//           warning: 'Ignored a stale tracker total; central daily total remains authoritative.',
//         });
//       }
//     }

//     // Totals are monotonic for a given IST day. Corrections are made in D1;
//     // after that correction, implausibly high stale client values are rejected
//     // by the guard above instead of being merged back into the database.
//     const finalSeconds = Math.max(existingSeconds, incoming);


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO tracker_time (
//           employee_id,
//           date_key,
//           employee_name,
//           total_seconds,
//           updated_at
//         )
//         VALUES (?, ?, ?, ?, ?)
//         ON CONFLICT(employee_id, date_key)
//         DO UPDATE SET
//           employee_name = excluded.employee_name,
//           total_seconds = excluded.total_seconds,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         employeeId,
//         dateKey,
//         body.employeeName ||
//           'Employee',
//         finalSeconds,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         finalSeconds,
//     });
//   }


//   // ====================================================
//   // TRACKER BY DATE
//   // ====================================================

//   const trackerDateMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     trackerDateMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerDateMatch[1]
//       );


//     const dateKey =
//       trackerDateMatch[2];


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       updatedAt:
//         record
//           ?.updated_at ||
//         null,
//     });
//   }


//   // ====================================================
//   // TRACKER HISTORY
//   // ====================================================

//   const trackerHistoryMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     trackerHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerHistoryMatch[1]
//       );


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           updatedAt:
//             row.updated_at,
//         })
//       );


//     const totalSeconds =
//       records.reduce(
//         (
//           total,
//           record
//         ) =>
//           total +
//           record.totalSeconds,

//         0
//       );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         result.results[0]
//           ?.employee_name ||
//         '',

//       records,

//       totalSeconds,
//     });
//   }


//   // ====================================================
//   // MONTH TRACKER
//   // ====================================================

//   const monthMatch =
//     pathname.match(
//       /^\/api\/tracker-month\/([^/]+)\/(\d{4}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     monthMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         monthMatch[1]
//       );


//     const selectedMonth =
//       monthMatch[2];


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key LIKE ?
//           ORDER BY date_key
//         `)
//         .bind(
//           employeeId,
//           `${selectedMonth}%`
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),
//         })
//       );


//     return json({
//       success: true,

//       employeeId,

//       monthKey:
//         selectedMonth,

//       totalSeconds:
//         records.reduce(
//           (
//             total,
//             item
//           ) =>
//             total +
//             item.totalSeconds,

//           0
//         ),

//       records,
//     });
//   }



//   // ====================================================
//   // SCREENSHOT ACTIVITY SNAPSHOT SAVE / READ
//   // Counts only; never accepts or stores typed keyboard text.
//   // screenshotKey should be the stable screenshot fileName.
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/activity-snapshot') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const dateKey = String(body.dateKey || '');
//     const screenshotKey = safeFileName(String(body.screenshotKey || body.fileName || ''), '');
//     const capturedAt = String(body.capturedAt || new Date().toISOString());
//     const employee = employeeId
//       ? await env.DB.prepare('SELECT id, name FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first()
//       : null;

//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);
//     if (!isDateKey(dateKey)) return json({ success: false, error: 'Valid dateKey (YYYY-MM-DD) is required.' }, 400);
//     if (!screenshotKey) return json({ success: false, error: 'screenshotKey or fileName is required.' }, 400);
//     if (!Number.isFinite(Date.parse(capturedAt))) return json({ success: false, error: 'capturedAt must be a valid timestamp.' }, 400);

//     const toCount = (value) => {
//       const number = Number(value);
//       return Number.isFinite(number) ? Math.max(0, Math.min(1000000000, Math.floor(number))) : 0;
//     };
//     const mouseMoves = toCount(body.mouseMoves);
//     const mouseClicks = toCount(body.mouseClicks);
//     const keyPresses = toCount(body.keyPresses);
//     const activeSeconds = toCount(body.activeSeconds);
// const trackedSeconds = toCount(body.trackedSeconds);
//     const createdAt = new Date().toISOString();

//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     await env.DB.prepare(`
//       INSERT INTO activity_snapshots (
//        id, employee_id, employee_name, date_key, screenshot_key,
// captured_at, mouse_moves, mouse_clicks, key_presses,
// active_seconds, tracked_seconds, created_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(employee_id, date_key, screenshot_key)
//       DO UPDATE SET
//         employee_name = excluded.employee_name,
//         captured_at = excluded.captured_at,
//         mouse_moves = excluded.mouse_moves,
// mouse_clicks = excluded.mouse_clicks,
// key_presses = excluded.key_presses,
// active_seconds = excluded.active_seconds,
// tracked_seconds = excluded.tracked_seconds
//     `).bind(
//       crypto.randomUUID(), employeeId, employee.name || 'Employee', dateKey,
//       screenshotKey, capturedAt, mouseMoves, mouseClicks, keyPresses, activeSeconds, trackedSeconds, createdAt
//     ).run();

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       screenshotKey,
//       capturedAt,
//       activityCounts: { mouseMoves, mouseClicks, keyPresses },
//     });
//   }

//   const activitySnapshotsMatch = pathname.match(
//     /^\/api\/activity-snapshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//   );

//   if (method === 'GET' && activitySnapshotsMatch) {
//     const employeeId = decodeURIComponent(activitySnapshotsMatch[1]);
//     const dateKey = activitySnapshotsMatch[2];
//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     const result = await env.DB.prepare(`
//       SELECT screenshot_key AS screenshotKey, captured_at AS capturedAt,
//        mouse_moves AS mouseMoves, mouse_clicks AS mouseClicks,
//        key_presses AS keyPresses,
//        active_seconds AS activeSeconds,
//        tracked_seconds AS trackedSeconds
//       FROM activity_snapshots
//       WHERE employee_id = ? AND date_key = ?
//       ORDER BY captured_at DESC
//     `).bind(employeeId, dateKey).all();

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       // snapshots: (result.results || []).map((row) => ({
//       //   ...row,
//       //   mouseMoves: Number(row.mouseMoves || 0),
//       //   mouseClicks: Number(row.mouseClicks || 0),
//       //   keyPresses: Number(row.keyPresses || 0),
//       // })),

// snapshots: (result.results || []).map((row) => {
//   const activeSeconds = Number(row.activeSeconds || 0);
//   const trackedSeconds = Number(row.trackedSeconds || 0);

//   const activityPercent = trackedSeconds > 0
//     ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
//     : 0;

//   return {
//     ...row,
//     mouseMoves: Number(row.mouseMoves || 0),
//     mouseClicks: Number(row.mouseClicks || 0),
//     keyPresses: Number(row.keyPresses || 0),
//     activeSeconds,
//     trackedSeconds,
//     activityPercent,
//   };
// }),

//     });
//   }

//   // ====================================================
//   // ACTIVITY HISTORY
//   // ====================================================

//   const activityHistoryMatch =
//     pathname.match(
//       /^\/api\/activity-history\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     activityHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityHistoryMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const trackerResult =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const byDate =
//       new Map();


//     for (
//       const row of
//       trackerResult.results
//     ) {
//       byDate.set(
//         row.date_key,
//         {
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           screenshotCount:
//             0,
//         }
//       );
//     }


//     // Screenshot count comes from D1.
//     // No KV list() call.

//     const screenshotCounts =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             COUNT(*) AS screenshot_count
//           FROM screenshot_index
//           WHERE employee_id = ?
//           GROUP BY date_key
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     for (
//       const row of
//       screenshotCounts.results ||
//       []
//     ) {
//       const dateKey =
//         row.date_key;


//       if (
//         !isDateKey(
//           dateKey
//         )
//       ) {
//         continue;
//       }


//       if (
//         !byDate.has(
//           dateKey
//         )
//       ) {
//         byDate.set(
//           dateKey,
//           {
//             dateKey,

//             totalSeconds:
//               0,

//             screenshotCount:
//               0,
//           }
//         );
//       }


//       byDate.get(
//         dateKey
//       ).screenshotCount =
//         Number(
//           row.screenshot_count ||
//           0
//         );
//     }


//     // Merge admin-approved Forgotten Time (separate from actual tracked time).
//     const approvedByDate =
//       await getApprovedForgottenByDate(
//         env,
//         employeeId
//       );

//     for (const [dateKey, approved] of approvedByDate) {
//       if (!isDateKey(dateKey)) {
//         continue;
//       }

//       if (!byDate.has(dateKey)) {
//         byDate.set(dateKey, {
//           dateKey,
//           totalSeconds: 0,
//           screenshotCount: 0,
//         });
//       }
//     }

//     for (const record of byDate.values()) {
//       record.approvedSeconds =
//         approvedByDate.get(record.dateKey) || 0;
//     }

//     const records =
//       Array.from(
//         byDate.values()
//       )
//         .sort(
//           (
//             a,
//             b
//           ) =>
//             b.dateKey
//               .localeCompare(
//                 a.dateKey
//               )
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       records,
//     });
//   }


//   // ====================================================
//   // ACTIVITY FOR DATE
//   // ====================================================

//   const activityMatch =
//     pathname.match(
//       /^\/api\/activity\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     activityMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityMatch[1]
//       );


//     const dateKey =
//       activityMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     const screenshotRows =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         screenshotRows.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             id:
//               row.storage_key,

//             fileName:
//               row.file_name,

//             userId:
//               employee.id,

//             userName:
//               employee.name,

//             employeeId:
//               employee.id,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             dateKey,

//             uploadedAt:
//               row.uploaded_at,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             filePath:
//               row.storage_key,
//           })
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       approvedSeconds:
//         (await getApprovedForgottenByDate(env, employeeId)).get(dateKey) || 0,

//       screenshotCount:
//         items.length,

//       screenshots:
//         items,
//     });
//   }


//   // ====================================================
//   // ADMIN ACTIVITY SUMMARY
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/admin/activity-summary'
//   ) {
//     const today =
//       indiaDateKey();


//     const requestedMonth =
//       String(
//         url.searchParams.get(
//           'month'
//         ) ||
//         ''
//       );


//     const selectedMonth =
//       /^\d{4}-\d{2}$/.test(
//         requestedMonth
//       )
//         ? requestedMonth
//         : monthKey();


//     const employeesResult =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE approved = 1
//           ORDER BY created_at DESC
//         `)
//         .all();


//     const summaries =
//       [];

//     for (
//       const employee of
//       employeesResult.results
//     ) {
//       const todayRecord =
//         await env.DB
//           .prepare(`
//             SELECT total_seconds
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key = ?
//             LIMIT 1
//           `)
//           .bind(
//             employee.id,
//             today
//           )
//           .first();


//       const monthResult =
//         await env.DB
//           .prepare(`
//             SELECT
//               COALESCE(
//                 SUM(total_seconds),
//                 0
//               ) AS total
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key LIKE ?
//           `)
//           .bind(
//             employee.id,
//             `${selectedMonth}%`
//           )
//           .first();


//       const todayScreenshots =
//         await countScreenshots(
//           env,
//           employee.id,
//           today
//         );


//       summaries.push({
//         employeeId:
//           employee.id,

//         employeeName:
//           employee.name,

//         firstName:
//           employee.first_name ||
//           '',

//         lastName:
//           employee.last_name ||
//           '',

//         email:
//           employee.email,

//         today,

//         monthKey:
//           selectedMonth,

//         todaySeconds:
//           Number(
//             todayRecord
//               ?.total_seconds ||
//             0
//           ),

//         monthlySeconds:
//           Number(
//             monthResult
//               ?.total ||
//             0
//           ),

//         todayScreenshots,
//       });
//     }


//     // Add admin-approved Forgotten Time to today / month totals.
//     for (const summary of summaries) {
//       const approvedByDate =
//         await getApprovedForgottenByDate(
//           env,
//           summary.employeeId
//         );

//       let monthApproved = 0;

//       for (const [dateKey, approved] of approvedByDate) {
//         if (String(dateKey).startsWith(selectedMonth)) {
//           monthApproved += approved;
//         }
//       }

//       summary.todaySeconds =
//         (Number(summary.todaySeconds) || 0) +
//         (approvedByDate.get(today) || 0);

//       summary.monthlySeconds =
//         (Number(summary.monthlySeconds) || 0) +
//         monthApproved;
//     }


//     return json({
//       success: true,

//       today,

//       monthKey:
//         selectedMonth,

//       employees:
//         summaries,
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS GET
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const row =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM capture_settings
//           WHERE id = 1
//         `)
//         .first();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           row?.capture_mode ||
//           'random_count_window',

//         captureWindowSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         screenshotsPerWindow:
//           Number(
//             row
//               ?.screenshots_per_window ||
//             5
//           ),

//         presetId:
//           row?.preset_id ||
//           '10m-5',

//         lockIntervalForEmployees:
//           Boolean(
//             row
//               ?.lock_interval_for_employees ??
//             1
//           ),

//         captureIntervalSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               Number(
//                 row
//                   ?.capture_window_seconds ||
//                 600
//               ) /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt:
//           row
//             ?.updated_at ||
//           null,
//       },
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     let windowSeconds =
//       Math.floor(
//         Number(
//           body.captureWindowSeconds ||
//           body.captureIntervalSeconds ||
//           600
//         )
//       );


//     let screenshots =
//       Math.floor(
//         Number(
//           body.screenshotsPerWindow ||
//           5
//         )
//       );


//     windowSeconds =
//       Math.max(
//         5,

//         Math.min(
//           windowSeconds,
//           86400
//         )
//       );


//     screenshots =
//       Math.max(
//         1,

//         Math.min(
//           screenshots,
//           500
//         )
//       );


//     const presetId =
//       String(
//         body.presetId ||
//         'custom'
//       );


//     const locked =
//       body.lockIntervalForEmployees ===
//       false
//         ? 0
//         : 1;


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO capture_settings (
//           id,
//           capture_mode,
//           capture_window_seconds,
//           screenshots_per_window,
//           preset_id,
//           lock_interval_for_employees,
//           updated_at
//         )
//         VALUES (1, ?, ?, ?, ?, ?, ?)
//         ON CONFLICT(id)
//         DO UPDATE SET
//           capture_mode = excluded.capture_mode,
//           capture_window_seconds = excluded.capture_window_seconds,
//           screenshots_per_window = excluded.screenshots_per_window,
//           preset_id = excluded.preset_id,
//           lock_interval_for_employees = excluded.lock_interval_for_employees,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         'random_count_window',
//         windowSeconds,
//         screenshots,
//         presetId,
//         locked,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           'random_count_window',

//         captureWindowSeconds:
//           windowSeconds,

//         screenshotsPerWindow:
//           screenshots,

//         presetId,

//         lockIntervalForEmployees:
//           Boolean(
//             locked
//           ),

//         captureIntervalSeconds:
//           windowSeconds,

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               windowSeconds /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt,
//       },
//     });
//   }


//   // ====================================================
//   // SCREENSHOT UPLOAD - KV + D1 INDEX
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/upload-screenshot'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           screenshotStorageDisabled:
//             true,

//           error:
//             'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//         },
//         501
//       );
//     }


//     const form =
//       await request.formData();


//     const file =
//       form.get(
//         'file'
//       );


//     const employeeId =
//       String(
//         form.get(
//           'employeeId'
//         ) ||
//         ''
//       ).trim();


//     const requestedFileName =
//       String(
//         form.get(
//           'fileName'
//         ) ||
//         ''
//       ).trim();


//     const requestedDateKey =
//       String(
//         form.get(
//           'dateKey'
//         ) ||
//         ''
//       ).trim();


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     if (
//       !(
//         file instanceof
//         File
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot file is required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const stored = await storeScreenshot(
//       env,
//       employee,
//       file,
//       requestedFileName,
//       requestedDateKey,
//       url.origin
//     );

//     return json({
//       success: true,
//       ...stored,
//     });
//   }

//   // ====================================================
//   // SCREENSHOT BATCH UPLOAD - HOURLY QUEUE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname === '/api/upload-screenshot-batch'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (!env.SCREENSHOTS) {
//       return json({
//         success: false,
//         screenshotStorageDisabled: true,
//         error: 'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//       }, 501);
//     }

//     const form = await request.formData();
//     let files = form.getAll('files').filter((value) => value instanceof File);
//     let metadata = [];

//     try {
//       const parsed = JSON.parse(String(form.get('metadata') || '[]'));
//       metadata = Array.isArray(parsed) ? parsed : [];
//     } catch {
//       return json({ success: false, error: 'Invalid screenshot batch metadata.' }, 400);
//     }

//     if (!files.length || !metadata.length || files.length !== metadata.length) {
//       return json({
//         success: false,
//         error: 'Screenshot batch is empty or metadata does not match the file count.',
//       }, 400);
//     }

//     const uploadedIds = [];
//     const failed = [];
//     const pending = [];
//     const employeeCache = new Map();

//     // Anything beyond the cap is simply not processed. It is NOT reported as
//     // uploaded, so the browser keeps it in its queue for the next run.
//     const deferredCount = Math.max(0, files.length - MAX_FILES_PER_BATCH_REQUEST);
//     if (deferredCount > 0) {
//       files = files.slice(0, MAX_FILES_PER_BATCH_REQUEST);
//     }

//     for (let index = 0; index < files.length; index += 1) {
//       const item = metadata[index] || {};
//       const employeeId = String(item.employeeId || '').trim();
//       const queueId = String(item.queueId || '').trim();

//       if (!employeeId || !queueId) {
//         failed.push({ queueId, error: 'employeeId and queueId are required.' });
//         continue;
//       }

//       let employee = employeeCache.get(employeeId);
//       if (employee === undefined) {
//         employee = await env.DB
//           .prepare(`SELECT * FROM employees WHERE id = ? LIMIT 1`)
//           .bind(employeeId)
//           .first();
//         employeeCache.set(employeeId, employee || null);
//       }

//       if (!employee) {
//         failed.push({ queueId, error: 'Employee not found.' });
//         continue;
//       }

//       pending.push({
//         queueId,
//         employee,
//         file: files[index],
//         requestedFileName: String(item.fileName || files[index].name || ''),
//         requestedDateKey: String(item.dateKey || ''),
//       });
//     }

//     if (pending.length > 0) {
//       try {
//         await storeScreenshotBundle(env, pending);
//         for (const entry of pending) uploadedIds.push(entry.queueId);
//       } catch (error) {
//         const rawMessage = String(error?.message || error || 'Screenshot upload failed.');
//         const quotaExceeded = /KV put\(\) limit exceeded|daily.*write.*limit|write.*limit.*exceeded|limit exceeded/i.test(rawMessage);
//         const safeMessage = quotaExceeded
//           ? 'Cloudflare KV daily write limit is exhausted. Screenshot remains queued on this employee device and can upload after the daily quota resets.'
//           : rawMessage;
//         console.error('Screenshot batch upload failed:', safeMessage);
//         for (const entry of pending) {
//           failed.push({ queueId: entry.queueId, error: safeMessage, quotaExceeded });
//         }
//       }
//     }

//     if (failed.length > 0) {
//       await logUploadError(
//         env,
//         metadata.map((item) => String(item?.employeeId || '')),
//         failed[0]?.error || 'Screenshot upload failed.',
//         failed.length,
//         uploadedIds.length
//       );
//     }

//     const kvQuotaExceeded = failed.length > 0 && failed.every((item) => item.quotaExceeded);
//     return json({
//       success: uploadedIds.length > 0 || failed.length === 0,
//       uploadedIds,
//       uploadedCount: uploadedIds.length,
//       failedCount: failed.length,
//       deferredCount,
//       quotaExceeded: kvQuotaExceeded,
//       retryAfterUtc: kvQuotaExceeded ? '00:00 UTC (daily quota reset; 05:30 IST)' : null,
//       failed,
//     }, uploadedIds.length || failed.length === 0 ? 200 : (kvQuotaExceeded ? 429 : 500));
//   }


//   // ====================================================
//   // VERSION + UPLOAD DIAGNOSTICS (open in a browser)
//   // ====================================================

//   if (method === 'GET' && pathname === '/api/version') {
//     return json({ success: true, build: BUILD_ID });
//   }

//   if (method === 'GET' && pathname === '/api/upload-diagnostics') {
//     await ensureScreenshotIndex(env);

//     const todayStart = new Date(`${todayKey()}T00:00:00+05:30`).toISOString();

//     const perEmployee = await env.DB
//       .prepare(`
//         SELECT employee_id, employee_name,
//                COUNT(*) AS screenshots_today,
//                MAX(uploaded_at) AS last_upload_utc
//         FROM screenshot_index
//         WHERE uploaded_at >= ?
//         GROUP BY employee_id
//       `)
//       .bind(todayStart)
//       .all();

//     const errors = await env.DB
//       .prepare(`
//         SELECT at, employee_id, message, failed_count, uploaded_count
//         FROM upload_errors
//         ORDER BY id DESC
//         LIMIT 20
//       `)
//       .all();

//     return json({
//       success: true,
//       build: BUILD_ID,
//       nowUtc: new Date().toISOString(),
//       todayIst: todayKey(),
//       uploadedToday: perEmployee.results || [],
//       recentUploadErrors: errors.results || [],
//     });
//   }


//   // ====================================================
//   // SYNC FEED - used by local-sync.js
//   // Returns ONLY screenshots uploaded after the given cursor.
//   // D1 rows read per call = rows returned (0 when nothing is new),
//   // instead of re-listing every screenshot of every employee.
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/sync/screenshots'
//   ) {
//     await ensureScreenshotIndex(env);

//     const sinceRaw = String(url.searchParams.get('since') || '');
//     const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(sinceRaw)
//       ? sinceRaw
//       : '1970-01-01T00:00:00.000Z';
//     const afterId = String(url.searchParams.get('afterId') || '');
//     const limit = Math.min(
//       Math.max(Number(url.searchParams.get('limit')) || 200, 1),
//       500
//     );

//     const result = await env.DB
//       .prepare(`
//         SELECT
//           id, employee_id, employee_name, email,
//           date_key, file_name, storage_key, uploaded_at
//         FROM screenshot_index
//         WHERE uploaded_at >= ?1
//           AND (uploaded_at > ?1 OR id > ?2)
//         ORDER BY uploaded_at ASC, id ASC
//         LIMIT ?3
//       `)
//       .bind(since, afterId, limit + 1)
//       .all();

//     const rows = result.results || [];
//     const hasMore = rows.length > limit;
//     const page = hasMore ? rows.slice(0, limit) : rows;

//     return json({
//       success: true,
//       hasMore,
//       items: page.map((row) => ({
//         id: row.id,
//         employeeId: row.employee_id,
//         employeeName: row.employee_name || '',
//         email: row.email || '',
//         dateKey: row.date_key,
//         fileName: row.file_name,
//         uploadedAt: row.uploaded_at,
//         localUrl: `${url.origin}/api/screenshot-file?key=${encodeURIComponent(row.storage_key)}`,
//       })),
//     });
//   }


//   // ====================================================
//   // SCREENSHOT BINARY FILE
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/screenshot-file'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return new Response(
//         'Screenshot storage is disabled.',
//         {
//           status: 404,
//         }
//       );
//     }


//     const key =
//       url.searchParams.get(
//         'key'
//       );


//     if (!key) {
//       return new Response(
//         'Missing screenshot key.',
//         {
//           status: 400,
//         }
//       );
//     }


//     const result =
//       await env.SCREENSHOTS
//         .getWithMetadata(
//           key,
//           'arrayBuffer'
//         );

//     let body = result.value;
//     let contentType = result.metadata?.contentType || 'image/webp';

//     // Screenshots uploaded in a batch live inside one shared KV object.
//     if (!body) {
//       const row = await env.DB
//         .prepare(`
//           SELECT bundle_key, bundle_offset, bundle_length, content_type
//           FROM screenshot_index
//           WHERE storage_key = ?
//           LIMIT 1
//         `)
//         .bind(key)
//         .first()
//         .catch(() => null);

//       if (row?.bundle_key) {
//         const bundle = await env.SCREENSHOTS.get(row.bundle_key, {
//           type: 'arrayBuffer',
//           cacheTtl: 3600,
//         });
//         if (bundle) {
//           const start = Number(row.bundle_offset || 0);
//           body = bundle.slice(start, start + Number(row.bundle_length || 0));
//           contentType = row.content_type || contentType;
//         }
//       }
//     }

//     if (!body) {
//       return new Response(
//         'Screenshot not found.',
//         {
//           status: 404,
//         }
//       );
//     }

//     return new Response(
//       body,
//       {
//         status: 200,

//         headers: {
//           'Content-Type': contentType,

//           // Screenshots never change, so let the browser keep them.
//           'Cache-Control':
//             'private, max-age=86400',

//           'Access-Control-Allow-Origin':
//             '*',
//         },
//       }
//     );
//   }


//   // ====================================================
//   // SCREENSHOT LIST - D1
//   // ====================================================

//   const screenshotsMatch =
//     pathname.match(
//       /^\/api\/screenshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     screenshotsMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         screenshotsMatch[1]
//       );


//     const dateKey =
//       screenshotsMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         result.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             fileName:
//               row.file_name,

//             filePath:
//               row.storage_key,

//             employeeId,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             monthFolder:
//               dateKey.slice(
//                 0,
//                 7
//               ),

//             dateKey,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             uploadedAt:
//               row.uploaded_at,
//           })
//         );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       monthFolder:
//         dateKey.slice(
//           0,
//           7
//         ),

//       dateKey,

//       screenshotCount:
//         items.length,

//       files:
//         items.map(
//           (item) =>
//             item.fileName
//         ),

//       items,
//     });
//   }


//   // ====================================================
//   // DELETE SCREENSHOT
//   // ====================================================

//   if (
//     method === 'DELETE' &&
//     pathname ===
//       '/api/screenshot'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot storage is disabled.',
//         },
//         501
//       );
//     }


//     const body =
//       await parseBody(
//         request
//       );


//     const filePath =
//       String(
//         body.filePath ||
//         body.fileId ||
//         ''
//       ).trim();


//     if (!filePath) {
//       return json(
//         {
//           success: false,

//           error:
//             'filePath is required.',
//         },
//         400
//       );
//     }


//     await env.SCREENSHOTS.delete(
//       filePath
//     );


//     await env.DB
//       .prepare(`
//         DELETE FROM screenshot_index
//         WHERE storage_key = ?
//       `)
//       .bind(
//         filePath
//       )
//       .run();


//     return json({
//       success: true,

//       message:
//         'Screenshot deleted.',
//     });
//   }


//   // ====================================================
//   // API NOT FOUND
//   // ====================================================

//   return json(
//     {
//       success: false,

//       error:
//         `API endpoint not found: ${method} ${pathname}`,
//     },
//     404
//   );
// }


// // ====================================================
// // WORKER
// // ====================================================

// export default {
//   async scheduled(event, env, ctx) {
//     ctx.waitUntil(
//       purgeOldScreenshots(env)
//         .then((info) => console.log('Purge finished:', JSON.stringify(info)))
//         .catch((error) => console.error('Purge failed:', error))
//     );
//   },

//   async fetch(
//     request,
//     env
//   ) {
//     const url =
//       new URL(
//         request.url
//       );


//     if (
//       url.pathname.startsWith(
//         '/api/'
//       )
//     ) {
//       try {
//         return await handleApi(
//           request,
//           env
//         );

//       } catch (
//         error
//       ) {
//         console.error(
//           'Worker API error:',
//           error
//         );


//         return json(
//           {
//             success: false,

//             error:
//               error
//                 ?.message ||
//               'Internal server error.',
//           },
//           500
//         );
//       }
//     }


//     return env.ASSETS.fetch(
//       request
//     );
//   },
// };
// -------------------------



// import { handleForgottenTime } from './forgotten-time.js';
// import { handleBroadcast } from './broadcast.js';
// import { handleDeviceSession, heartbeatDevice } from './device-session.js';

// // ====================================================
// // FORGOTTEN TIME: admin-approved seconds (D1: forgotten_time_requests)
// // Only status = 'approved' counts. Pending/declined are ignored.
// // Returns Map<dateKey, approvedSeconds>. Actual tracker time is never changed.
// // ====================================================
// async function getApprovedForgottenByDate(env, employeeId) {
//   const map = new Map();
//   try {
//     const rs = await env.DB
//       .prepare(`
//         SELECT date_key, COALESCE(SUM(approved_seconds), 0) AS total
//         FROM forgotten_time_requests
//         WHERE employee_id = ?
//           AND status = 'approved'
//         GROUP BY date_key
//       `)
//       .bind(employeeId)
//       .all();
//     for (const r of rs.results || []) {
//       map.set(r.date_key, Number(r.total) || 0);
//     }
//   } catch (error) {
//     console.warn('Forgotten time lookup failed:', error && error.message);
//   }
//   return map;
// }




// const ACTIVITY_SNAPSHOT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS activity_snapshots (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     date_key TEXT NOT NULL,
//     screenshot_key TEXT NOT NULL,
//     captured_at TEXT NOT NULL,
//     mouse_moves INTEGER NOT NULL DEFAULT 0,
//     mouse_clicks INTEGER NOT NULL DEFAULT 0,
//     key_presses INTEGER NOT NULL DEFAULT 0,
//     active_seconds INTEGER NOT NULL DEFAULT 0,
//     tracked_seconds INTEGER NOT NULL DEFAULT 0,
//     created_at TEXT NOT NULL,
//     UNIQUE(employee_id, date_key, screenshot_key)
//   )
// `;

// async function ensureActivitySnapshotSchema(env) {
//   await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();

//   const columns = [
//     'active_seconds',
//     'tracked_seconds',
//   ];

//   for (const column of columns) {
//     try {
//       await env.DB.prepare(
//         `ALTER TABLE activity_snapshots ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`
//       ).run();
//     } catch (error) {
//       const message = String(error?.message || error).toLowerCase();

//       if (!message.includes('duplicate column')) {
//         throw error;
//       }
//     }
//   }
// }


// function json(data, status = 200) {
//   return Response.json(data, {
//     status,
//     headers: {
//       'Access-Control-Allow-Origin': '*',
//       'Access-Control-Allow-Headers': 'Content-Type, Authorization, ngrok-skip-browser-warning',
//       'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//     },
//   });
// }

// function normalizeEmail(value) {
//   return String(value || '').trim().toLowerCase();
// }

// function getFullName(firstName, lastName, name) {
//   const combined = `${firstName || ''} ${lastName || ''}`.trim();
//   return combined || String(name || '').trim();
// }

// function employeeToPublic(row) {
//   if (!row) {
//     return null;
//   }

//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,

//     password:
//       row.password || '',

//     role: row.role,
//     approved: Boolean(row.approved),
//     createdAt: row.created_at,
//     approvedAt: row.approved_at,
//   };
// }

// function pendingToPublic(row) {
//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,
//     requestedAt: row.requested_at,
//     timestamp: row.requested_at,
//     status: row.status || 'pending',
//   };
// }

// async function parseBody(request) {
//   try {
//     return await request.json();
//   } catch {
//     return {};
//   }
// }

// function isDateKey(value) {
//   return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
// }

// function todayKey() {
//   // WorkMonitor daily totals use India Standard Time, not UTC. Using UTC
//   // here can put the API's 'today' record on a different date from the UI.
//   return indiaDateKey(new Date());
// }

// function monthKey() {
//   return todayKey().slice(0, 7);
// }

// function indiaDateKey(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
//   }).formatToParts(date);
//   const part = (type) => parts.find((item) => item.type === type)?.value || '';
//   return `${part('year')}-${part('month')}-${part('day')}`;
// }

// const SCREENSHOT_INDEX_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS screenshot_index (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     email TEXT,
//     date_key TEXT NOT NULL,
//     file_name TEXT NOT NULL,
//     storage_key TEXT NOT NULL UNIQUE,
//     content_type TEXT NOT NULL DEFAULT 'image/webp',
//     uploaded_at TEXT NOT NULL
//   )
// `;

// const SCREENSHOT_INDEX_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
//   ON screenshot_index (employee_id, date_key)
// `;

// const TRACKER_EVENT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS tracker_events (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     event_type TEXT NOT NULL,
//     event_at TEXT NOT NULL,
//     date_key TEXT NOT NULL
//   )
// `;

// // Index so "uploaded after X" queries (used by local-sync) read only the NEW rows
// // instead of scanning the whole screenshot_index table.
// const SCREENSHOT_UPLOADED_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
//   ON screenshot_index (uploaded_at, id)
// `;

// // Without this index every "events for employee + date" query scans the WHOLE table.
// const TRACKER_EVENT_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
//   ON tracker_events (employee_id, date_key)
// `;

// // Cache table setup per warm Worker isolate; do not issue CREATE TABLE on every event.
// let trackerEventTableReady = false;

// // ======================================================
// // FEATURE 13 helpers: task-wise work tracking
// // ======================================================
// const TASK_NAME_MAX_LENGTH = 120;
// const TASK_STALE_MS = 90 * 1000; // no task heartbeat for 90s => interval ends at last heartbeat
// const TASK_IST_OFFSET_MS = 330 * 60 * 1000;

// function normalizeTaskName(value) {
//   return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, TASK_NAME_MAX_LENGTH);
// }

// // [startMs, endMs) of an IST calendar day, or null when dateKey is invalid.
// function istDayBounds(dateKey) {
//   if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) return null;
//   const startUtc = Date.parse(`${dateKey}T00:00:00.000Z`);
//   if (!Number.isFinite(startUtc)) return null;
//   const start = startUtc - TASK_IST_OFFSET_MS;
//   return [start, start + 24 * 60 * 60 * 1000];
// }

// let taskTablesReady = false;
// async function ensureTaskTables(env) {
//   if (taskTablesReady) return;
//   await env.DB.batch([
//     env.DB.prepare(`CREATE TABLE IF NOT EXISTS task_intervals (
//       id TEXT PRIMARY KEY,
//       employee_id TEXT NOT NULL,
//       task_name TEXT NOT NULL,
//       started_at TEXT NOT NULL,
//       last_seen_at TEXT NOT NULL,
//       ended_at TEXT
//     )`),
//     env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_task_intervals_employee_start ON task_intervals (employee_id, started_at)'),
//     // Guarantees at most ONE open interval per employee => overlapping time is impossible.
//     env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_task_intervals_one_open ON task_intervals (employee_id) WHERE ended_at IS NULL'),
//     env.DB.prepare(`CREATE TABLE IF NOT EXISTS screenshot_tasks (
//       employee_id TEXT NOT NULL,
//       date_key TEXT NOT NULL,
//       screenshot_key TEXT NOT NULL,
//       task_name TEXT NOT NULL,
//       PRIMARY KEY (employee_id, date_key, screenshot_key)
//     )`),
//   ]);
//   taskTablesReady = true;
// }

// // FEATURE 14: current timer session state per employee (compare-and-swap target).
// const TIMER_EVENT_DUPLICATE_WINDOW_MS = 2000;
// let timerEventStateReady = false;
// async function ensureTimerEventState(env) {
//   if (timerEventStateReady) return;
//   await env.DB.prepare(`CREATE TABLE IF NOT EXISTS timer_event_state (
//     employee_id TEXT PRIMARY KEY,
//     session_id TEXT NOT NULL DEFAULT '',
//     state TEXT NOT NULL DEFAULT 'stopped',
//     date_key TEXT NOT NULL DEFAULT '',
//     last_event_type TEXT NOT NULL DEFAULT '',
//     last_event_at TEXT NOT NULL DEFAULT ''
//   )`).run();
//   timerEventStateReady = true;
// }

// async function ensureTrackerEventTable(env) {
//   if (trackerEventTableReady) return;
//   await env.DB.prepare(TRACKER_EVENT_TABLE_SQL).run();
//   await env.DB.prepare(TRACKER_EVENT_INDEX_SQL).run();
//   trackerEventTableReady = true;
// }

// function safeFileName(
//   value,
//   fallback = `Screen_${Date.now()}.webp`
// ) {
//   const clean = String(value || '')
//     .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
//     .trim();

//   return clean || fallback;
// }

// function screenshotPrefix(
//   employeeId,
//   dateKey = ''
// ) {
//   return `shot:${employeeId}:${dateKey}`;
// }


// const INDIA_TIME_ZONE = 'Asia/Kolkata';
// const TRACKING_START_MINUTES = 8 * 60 + 30;
// const TRACKING_END_MINUTES = 20 * 60 + 30;

// function isScreenshotUploadWindowOpen(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-IN', {
//     timeZone: INDIA_TIME_ZONE,
//     hour: '2-digit',
//     minute: '2-digit',
//     hourCycle: 'h23',
//   }).formatToParts(date);

//   const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
//   const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
//   const minutes = hour * 60 + minute;

//   return minutes >= TRACKING_START_MINUTES && minutes <= TRACKING_END_MINUTES;
// }

// // Run the CREATE TABLE/INDEX statements only once per Worker instance.
// // Doing it for every screenshot burned 2 subrequests per file and made large
// // batches hit Cloudflare's subrequest limit.
// let screenshotIndexReady = false;

// // Hard cap per request so a batch can never exceed Worker memory/subrequest limits.
// const MAX_FILES_PER_BATCH_REQUEST = 12;

// // Changes whenever this file changes. Open /api/version to confirm which
// // Worker code is really live.
// const BUILD_ID = '2026-10-24-bundle-3-keep10d';

// const UPLOAD_ERRORS_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS upload_errors (
//     id INTEGER PRIMARY KEY AUTOINCREMENT,
//     at TEXT NOT NULL,
//     employee_id TEXT,
//     message TEXT,
//     failed_count INTEGER,
//     uploaded_count INTEGER
//   )
// `;

// async function ensureScreenshotIndex(env) {
//   if (screenshotIndexReady) return;
//   await env.DB.prepare(SCREENSHOT_INDEX_TABLE_SQL).run();
//   await env.DB.prepare(SCREENSHOT_INDEX_INDEX_SQL).run();
//   await env.DB.prepare(SCREENSHOT_UPLOADED_INDEX_SQL).run();
//   await env.DB.prepare(UPLOAD_ERRORS_TABLE_SQL).run();

//   // Bundle columns: several screenshots of one upload batch share ONE KV
//   // object (1 KV write per batch instead of 1 per screenshot).
//   const info = await env.DB.prepare(`PRAGMA table_info(screenshot_index)`).all();
//   const columns = new Set((info.results || []).map((row) => row.name));
//   for (const [name, type] of [
//     ['bundle_key', 'TEXT'],
//     ['bundle_offset', 'INTEGER'],
//     ['bundle_length', 'INTEGER'],
//     ['purged_at', 'TEXT'],
//   ]) {
//     if (columns.has(name)) continue;
//     try {
//       await env.DB.prepare(`ALTER TABLE screenshot_index ADD COLUMN ${name} ${type}`).run();
//     } catch (error) {
//       if (!/duplicate column/i.test(String(error?.message || error))) throw error;
//     }
//   }

//   await env.DB.prepare(`
//     CREATE INDEX IF NOT EXISTS idx_screenshot_purge
//     ON screenshot_index (purged_at, date_key)
//   `).run();

//   screenshotIndexReady = true;
// }

// // ======================================================
// // CLEANUP: keeps Cloudflare KV from filling up.
// // Screenshots older than RETENTION_DAYS are removed from KV (the copies on the
// // admin PC D: drive stay forever). The index rows stay, so history/counts
// // still show; only the old image itself is gone from the cloud.
// // Runs from the cron trigger in wrangler.jsonc (night time, IST).
// // ======================================================

// const DEFAULT_RETENTION_DAYS = 10;
// const PURGE_KV_DELETES_PER_RUN = 100; // 8 runs/night = 800 < 1000 free deletes/day

// async function purgeOldScreenshots(env) {
//   await ensureScreenshotIndex(env);

//   const retentionDays = Math.max(
//     2,
//     Number(env.RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
//   );
//   const cutoffDate = new Date(
//     Date.now() + 5.5 * 60 * 60 * 1000 - retentionDays * 24 * 60 * 60 * 1000
//   ).toISOString().slice(0, 10);

//   const result = await env.DB
//     .prepare(`
//       SELECT id, storage_key, bundle_key
//       FROM screenshot_index
//       WHERE purged_at IS NULL AND date_key < ?
//       ORDER BY date_key ASC
//       LIMIT 1500
//     `)
//     .bind(cutoffDate)
//     .all();

//   const rows = result.results || [];
//   if (rows.length === 0) return { deleted: 0, rows: 0, cutoffDate };

//   // One KV object per bundle, or one per old single-file screenshot.
//   const keyToRowIds = new Map();
//   for (const row of rows) {
//     const kvKey = row.bundle_key || row.storage_key;
//     if (!keyToRowIds.has(kvKey)) {
//       if (keyToRowIds.size >= PURGE_KV_DELETES_PER_RUN) continue;
//       keyToRowIds.set(kvKey, []);
//     }
//     keyToRowIds.get(kvKey).push(row.id);
//   }

//   const purgedAt = new Date().toISOString();
//   const rowIds = [];
//   let deleted = 0;

//   for (const [kvKey, ids] of keyToRowIds) {
//     try {
//       await env.SCREENSHOTS.delete(kvKey);
//       deleted += 1;
//       rowIds.push(...ids);
//     } catch (error) {
//       console.error('Purge: KV delete failed (probably daily delete limit):', error);
//       break;
//     }
//   }

//   for (let i = 0; i < rowIds.length; i += 90) {
//     await env.DB.batch(
//       rowIds.slice(i, i + 90).map((id) =>
//         env.DB.prepare(`UPDATE screenshot_index SET purged_at = ? WHERE id = ?`)
//           .bind(purgedAt, id)
//       )
//     );
//   }

//   return { deleted, rows: rowIds.length, cutoffDate };
// }

// async function logUploadError(env, employeeIds, message, failedCount, uploadedCount) {
//   try {
//     await env.DB.prepare(`
//       INSERT INTO upload_errors (at, employee_id, message, failed_count, uploaded_count)
//       VALUES (?, ?, ?, ?, ?)
//     `).bind(
//       new Date().toISOString(),
//       [...new Set(employeeIds)].join(',').slice(0, 200),
//       String(message || '').slice(0, 400),
//       failedCount,
//       uploadedCount
//     ).run();
//     // Keep the table small.
//     await env.DB.prepare(`DELETE FROM upload_errors WHERE at < ?`)
//       .bind(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
//       .run();
//   } catch (error) {
//     console.error('Could not log upload error:', error);
//   }
// }

// // Stores all screenshots of one upload batch as ONE KV object and indexes
// // every screenshot in D1 with its byte range inside that object.
// async function storeScreenshotBundle(env, entries) {
//   await ensureScreenshotIndex(env);

//   const uploadedAt = new Date().toISOString();
//   const prepared = [];
//   const buffers = [];
//   let totalBytes = 0;

//   for (const entry of entries) {
//     const buffer = await entry.file.arrayBuffer();
//     const dateKey = isDateKey(entry.requestedDateKey) ? entry.requestedDateKey : todayKey();
//     const fileName = safeFileName(entry.requestedFileName || entry.file.name, `Screen_${Date.now()}.webp`);
//     const storageKey = `shot:${entry.employee.id}:${dateKey}:${Date.now()}:${crypto.randomUUID()}:${fileName}`;

//     prepared.push({
//       employee: entry.employee,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType: entry.file.type || 'image/webp',
//       offset: totalBytes,
//       length: buffer.byteLength,
//     });
//     buffers.push(buffer);
//     totalBytes += buffer.byteLength;
//   }

//   const bundle = new Uint8Array(totalBytes);
//   let position = 0;
//   for (const buffer of buffers) {
//     bundle.set(new Uint8Array(buffer), position);
//     position += buffer.byteLength;
//   }

//   const bundleKey = `bundle:${Date.now()}:${crypto.randomUUID()}`;
// await env.SCREENSHOTS.put(bundleKey, bundle, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: { bundle: true, count: prepared.length, uploadedAt },
// });

//   try {
//     await env.DB.batch(
//       prepared.map((item) =>
//         env.DB.prepare(`
//           INSERT INTO screenshot_index (
//             id, employee_id, employee_name, email, date_key,
//             file_name, storage_key, content_type, uploaded_at,
//             bundle_key, bundle_offset, bundle_length
//           )
//           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//           ON CONFLICT(storage_key) DO NOTHING
//         `).bind(
//           item.storageKey,
//           item.employee.id,
//           item.employee.name,
//           item.employee.email,
//           item.dateKey,
//           item.fileName,
//           item.storageKey,
//           item.contentType,
//           uploadedAt,
//           bundleKey,
//           item.offset,
//           item.length
//         )
//       )
//     );
//   } catch (error) {
//     await env.SCREENSHOTS.delete(bundleKey).catch(() => {});
//     throw error;
//   }
// }

// async function storeScreenshot(env, employee, file, requestedFileName, requestedDateKey, origin) {
//   await ensureScreenshotIndex(env);
//   const dateKey = isDateKey(requestedDateKey) ? requestedDateKey : todayKey();
//   const fileName = safeFileName(requestedFileName || file.name, `Screen_${Date.now()}.webp`);
//   const uniqueId = crypto.randomUUID();
//   const storageKey = `shot:${employee.id}:${dateKey}:${Date.now()}:${uniqueId}:${fileName}`;
//   const arrayBuffer = await file.arrayBuffer();
//   const uploadedAt = new Date().toISOString();
//   const contentType = file.type || 'image/webp';

//   await env.SCREENSHOTS.put(storageKey, arrayBuffer, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: {
//     fileName,
//     employeeId: employee.id,
//     employeeName: employee.name,
//     email: employee.email,
//     dateKey,
//     contentType,
//     uploadedAt,
//   },
// });

//   try {
//     await env.DB.prepare(`
//       INSERT INTO screenshot_index (
//         id, employee_id, employee_name, email, date_key,
//         file_name, storage_key, content_type, uploaded_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(storage_key)
//       DO UPDATE SET
//         employee_id = excluded.employee_id,
//         employee_name = excluded.employee_name,
//         email = excluded.email,
//         date_key = excluded.date_key,
//         file_name = excluded.file_name,
//         content_type = excluded.content_type,
//         uploaded_at = excluded.uploaded_at
//     `).bind(
//       storageKey,
//       employee.id,
//       employee.name,
//       employee.email,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType,
//       uploadedAt
//     ).run();
//   } catch (error) {
//     await env.SCREENSHOTS.delete(storageKey);
//     throw error;
//   }

//   return {
//     fileId: storageKey,
//     fileName,
//     filePath: storageKey,
//     employeeId: employee.id,
//     firstName: employee.first_name || '',
//     lastName: employee.last_name || '',
//     employeeName: employee.name,
//     email: employee.email,
//     monthFolder: dateKey.slice(0, 7),
//     dateKey,
//     localUrl: `${origin}/api/screenshot-file?key=${encodeURIComponent(storageKey)}`,
//   };
// }


// // ====================================================
// // SCREENSHOT COUNT - D1
// // ====================================================

// async function countScreenshots(
//   env,
//   employeeId,
//   dateKey
// ) {
//   const row = await env.DB
//     .prepare(`
//       SELECT COUNT(*) AS total
//       FROM screenshot_index
//       WHERE employee_id = ?
//         AND date_key = ?
//     `)
//     .bind(
//       employeeId,
//       dateKey
//     )
//     .first();

//   return Number(
//     row?.total || 0
//   );
// }


// // ====================================================
// // GET SCREENSHOT KEYS FOR EMPLOYEE - D1
// // Used when deleting an employee.
// // No KV list() call.
// // ====================================================

// async function listAllScreenshotKeys(
//   env,
//   employeeId
// ) {
//   const result = await env.DB
//     .prepare(`
//       SELECT storage_key AS name
//       FROM screenshot_index
//       WHERE employee_id = ?
//       ORDER BY uploaded_at DESC
//     `)
//     .bind(
//       employeeId
//     )
//     .all();

//   return (
//     result.results ||
//     []
//   );
// }


// // ====================================================
// // API
// // ====================================================

// async function handleApi(
//   request,
//   env
// ) {
//   const url =
//     new URL(
//       request.url
//     );

//   const pathname =
//     url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

//   const method =
//     request.method;


//   // ====================================================
//   // OPTIONS / CORS
//   // ====================================================

//   if (
//     method ===
//     'OPTIONS'
//   ) {
//     return new Response(
//       null,
//       {
//         status: 204,

//         headers: {
//           'Access-Control-Allow-Origin':
//             '*',

//           'Access-Control-Allow-Headers':
//             'Content-Type, Authorization, ngrok-skip-browser-warning',

//           'Access-Control-Allow-Methods':
//             'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//         },
//       }
//     );
//   }



//   // ====================================================
//   // FORGOTTEN TIME (D1) - routes live in ./forgotten-time.js
//   // ====================================================

//   {
//     const forgottenResponse = await handleForgottenTime(request, env, url);

//     if (forgottenResponse) {
//       return forgottenResponse;
//     }
//   }

//   {
//     const broadcastResponse = await handleBroadcast(request, env, url);

//     if (broadcastResponse) {
//       return broadcastResponse;
//     }
//   }

//   // FEATURE 15: cross-device timer sync (route: POST /api/device-session)
//   {
//     const deviceResponse = await handleDeviceSession(request, env, url);

//     if (deviceResponse) {
//       return deviceResponse;
//     }
//   }

//   // ====================================================
//   // HEALTH
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/health'
//   ) {
//     return json({
//       success: true,

//       ok: true,

//       storage:
//         'Cloudflare D1',

//       screenshotStorageMode:
//         env.SCREENSHOTS
//           ? 'Cloudflare KV'
//           : 'disabled',

//       screenshotUploadEnabled:
//         Boolean(
//           env.SCREENSHOTS
//         ),

//       database:
//         'workmonitor-db',

//       serverTime:
//         new Date()
//           .toISOString(),
//     });
//   }


//   // ====================================================
//   // EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           ORDER BY created_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       employees:
//         result.results.map(
//           employeeToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // REQUEST SIGNUP
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/request-signup'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );

//     const firstName =
//       String(
//         body.firstName ||
//         ''
//       ).trim();

//     const lastName =
//       String(
//         body.lastName ||
//         ''
//       ).trim();

//     const name =
//       getFullName(
//         firstName,
//         lastName,
//         body.name
//       );

//     const email =
//       normalizeEmail(
//         body.email
//       );

//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !name ||
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'First name, last name, email and password are required.',
//         },
//         400
//       );
//     }


//     const active =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (active) {
//       return json(
//         {
//           success: false,

//           error:
//             'An active employee account already exists with this email.',
//         },
//         409
//       );
//     }


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (pending) {
//       return json(
//         {
//           success: false,

//           pending: true,

//           error:
//             'Your signup request is already waiting for administrator approval.',
//         },
//         409
//       );
//     }


//     const id =
//       body.id ||
//       `pending-${Date.now()}`;

//     const requestedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO pending_signups (
//           id,
//           first_name,
//           last_name,
//           name,
//           email,
//           password,
//           requested_at,
//           status
//         )
//         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
//       `)
//       .bind(
//         id,
//         firstName,
//         lastName,
//         name,
//         email,
//         password,
//         requestedAt
//       )
//       .run();


//     return json(
//       {
//         success: true,

//         pending: true,

//         signup: {
//           id,
//           firstName,
//           lastName,
//           name,
//           email,
//           requestedAt,

//           timestamp:
//             requestedAt,

//           status:
//             'pending',
//         },

//         message:
//           'Signup request sent. Please wait for administrator approval.',
//       },
//       202
//     );
//   }


//   // ====================================================
//   // PENDING EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/pending-employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           ORDER BY requested_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       pending:
//         result.results.map(
//           pendingToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // APPROVE EMPLOYEE
//   // ====================================================

//   const approveMatch =
//     pathname.match(
//       /^\/api\/approve-employee\/([^/]+)$/
//     );


//   if (
//     method === 'POST' &&
//     approveMatch
//   ) {
//     const pendingId =
//       decodeURIComponent(
//         approveMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           pendingId
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           pending.email
//         )
//         .first();


//     if (existing) {
//       await env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         )
//         .run();


//       return json(
//         {
//           success: false,

//           error:
//             'Employee is already active.',
//         },
//         409
//       );
//     }


//     const employeeId =
//       `emp-${Date.now()}-${crypto
//         .randomUUID()
//         .slice(
//           0,
//           6
//         )}`;


//     const now =
//       new Date()
//         .toISOString();


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           INSERT INTO employees (
//             id,
//             first_name,
//             last_name,
//             name,
//             email,
//             password,
//             role,
//             approved,
//             created_at,
//             approved_at
//           )
//           VALUES (?, ?, ?, ?, ?, ?, 'employee', 1, ?, ?)
//         `)
//         .bind(
//           employeeId,
//           pending.first_name ||
//             '',
//           pending.last_name ||
//             '',
//           pending.name,
//           pending.email,
//           pending.password,
//           now,
//           now
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         ),
//     ]);


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // REJECT EMPLOYEE
//   // ====================================================

//   const rejectMatch =
//     pathname.match(
//       /^\/api\/reject-employee\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     rejectMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         rejectMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     await env.DB
//       .prepare(`
//         DELETE FROM pending_signups
//         WHERE id = ?
//       `)
//       .bind(
//         id
//       )
//       .run();


//     return json({
//       success: true,
//     });
//   }


//   // ====================================================
//   // DIRECT REGISTRATION DISABLED
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/register-employee'
//   ) {
//     return json(
//       {
//         success: false,

//         error:
//           'Direct registration is disabled. Use /api/request-signup.',
//       },
//       410
//     );
//   }


//   // ====================================================
//   // LOGIN BOOTSTRAP DATA
//   // ====================================================

//   async function getCaptureSettingsRow() {
//     const row = await env.DB
//       .prepare(`
//         SELECT *
//         FROM capture_settings
//         WHERE id = 1
//       `)
//       .first();

//     return {
//       captureMode: row?.capture_mode || 'random_count_window',
//       captureWindowSeconds: Number(row?.capture_window_seconds || 600),
//       screenshotsPerWindow: Number(row?.screenshots_per_window || 5),
//       presetId: row?.preset_id || '10m-5',
//       lockIntervalForEmployees: Boolean(row?.lock_interval_for_employees ?? 1),
//       captureIntervalSeconds: Number(row?.capture_window_seconds || 600),
//       autoCaptureIntervalMinutes: Math.max(1, Math.round(Number(row?.capture_window_seconds || 600) / 60)),
//       allowedIntervals: [10, 60, 120, 300, 600, 900],
//       updatedAt: row?.updated_at || null,
//     };
//   }

//   // ====================================================
//   // ADMIN LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-admin'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const admin =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM admins
//           WHERE email = ?
//             AND active = 1
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (!admin) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const encoder =
//       new TextEncoder();


//     const passwordKey =
//       await crypto.subtle.importKey(
//         'raw',

//         encoder.encode(
//           password
//         ),

//         {
//           name:
//             'PBKDF2',
//         },

//         false,

//         [
//           'deriveBits',
//         ]
//       );


//     const saltBytes =
//       encoder.encode(
//         String(
//           admin.password_salt
//         )
//       );


//     const derivedBits =
//       await crypto.subtle.deriveBits(
//         {
//           name:
//             'PBKDF2',

//           hash:
//             'SHA-256',

//           salt:
//             saltBytes,

//           iterations:
//             Number(
//               admin.iterations ||
//               100000
//             ),
//         },

//         passwordKey,

//         256
//       );


//     const derivedHash =
//       Array.from(
//         new Uint8Array(
//           derivedBits
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     if (
//       derivedHash !==
//       String(
//         admin.password_hash
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const now =
//       new Date()
//         .toISOString();


//     // ----------------------------------------------------
//     // Update last login
//     // ----------------------------------------------------

//     await env.DB
//       .prepare(`
//         UPDATE admins
//         SET last_login_at = ?
//         WHERE id = ?
//       `)
//       .bind(
//         now,
//         admin.id
//       )
//       .run();


//     // ----------------------------------------------------
//     // Generate secure session token
//     // ----------------------------------------------------

//     const tokenBytes =
//       crypto.getRandomValues(
//         new Uint8Array(
//           32
//         )
//       );


//     const sessionToken =
//       Array.from(
//         tokenBytes
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const tokenHashBuffer =
//       await crypto.subtle.digest(
//         'SHA-256',

//         new TextEncoder()
//           .encode(
//             sessionToken
//           )
//       );


//     const tokenHash =
//       Array.from(
//         new Uint8Array(
//           tokenHashBuffer
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const expiresAt =
//       new Date(
//         Date.now() +
//         7 *
//           24 *
//           60 *
//           60 *
//           1000
//       )
//         .toISOString();


//     const sessionId =
//       `session-${crypto.randomUUID()}`;


//     // Remove expired sessions

//     await env.DB
//       .prepare(`
//         DELETE FROM admin_sessions
//         WHERE expires_at <= ?
//       `)
//       .bind(
//         now
//       )
//       .run();


//     // Save hashed session token

//     await env.DB
//       .prepare(`
//         INSERT INTO admin_sessions (
//           id,
//           admin_id,
//           token_hash,
//           created_at,
//           expires_at,
//           last_used_at
//         )
//         VALUES (?, ?, ?, ?, ?, ?)
//       `)
//       .bind(
//         sessionId,
//         admin.id,
//         tokenHash,
//         now,
//         expiresAt,
//         now
//       )
//       .run();


//     const [employeesResult, pendingResult, captureSettings] = await Promise.all([
//       env.DB.prepare(`SELECT * FROM employees WHERE approved = 1 ORDER BY created_at DESC`).all(),
//       env.DB.prepare(`SELECT * FROM pending_signups ORDER BY requested_at DESC`).all(),
//       getCaptureSettingsRow(),
//     ]);

//     const bootstrapSummary = [];
//     const bootstrapToday = todayKey();
//     const bootstrapMonth = monthKey();
//     for (const employee of employeesResult.results) {
//       const [todayRecord, monthResult, todayScreenshots] = await Promise.all([
//         env.DB.prepare(`SELECT total_seconds FROM tracker_time WHERE employee_id = ? AND date_key = ? LIMIT 1`).bind(employee.id, bootstrapToday).first(),
//         env.DB.prepare(`SELECT COALESCE(SUM(total_seconds), 0) AS total FROM tracker_time WHERE employee_id = ? AND date_key LIKE ?`).bind(employee.id, `${bootstrapMonth}%`).first(),
//         countScreenshots(env, employee.id, bootstrapToday),
//       ]);
//       bootstrapSummary.push({
//         employeeId: employee.id,
//         employeeName: employee.name,
//         firstName: employee.first_name || '',
//         lastName: employee.last_name || '',
//         email: employee.email,
//         today: bootstrapToday,
//         monthKey: bootstrapMonth,
//         todaySeconds: Number(todayRecord?.total_seconds || 0),
//         monthlySeconds: Number(monthResult?.total || 0),
//         todayScreenshots,
//       });
//     }

//     return json({
//       success: true,
//       token: sessionToken,
//       expiresAt,
//       admin: {
//         id: admin.id,
//         name: admin.name,
//         email: admin.email,
//         role: 'admin',
//         approved: true,
//         createdAt: admin.created_at,
//         lastActive: now,
//       },
//       bootstrap: {
//         employees: employeesResult.results.map(employeeToPublic),
//         pending: pendingResult.results.map(pendingToPublic),
//         captureSettings,
//         summary: bootstrapSummary,
//       },
//     });
//   }


//   // ====================================================
//   // EMPLOYEE LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE email = ?
//             AND password = ?
//             AND approved = 1
//           LIMIT 1
//         `)
//         .bind(
//           email,
//           password
//         )
//         .first();


//     if (!employee) {
//       const pending =
//         await env.DB
//           .prepare(`
//             SELECT id
//             FROM pending_signups
//             WHERE email = ?
//             LIMIT 1
//           `)
//           .bind(
//             email
//           )
//           .first();


//       if (pending) {
//         return json(
//           {
//             success: false,

//             pending: true,

//             error:
//               'Your account is waiting for administrator approval.',
//           },
//           403
//         );
//       }


//       return json(
//         {
//           success: false,

//           error:
//             'Invalid email or password.',
//         },
//         401
//       );
//     }


//     const captureSettings = await getCaptureSettingsRow();

//     return json({
//       success: true,
//       employee: employeeToPublic(employee),
//       bootstrap: {
//         captureSettings,
//       },
//     });
//   }


//   // ====================================================
//   // DELETE EMPLOYEE
//   // ====================================================

//   const employeeDeleteMatch =
//     pathname.match(
//       /^\/api\/employees\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     employeeDeleteMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         employeeDeleteMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     if (
//       env.SCREENSHOTS
//     ) {
//       const keys =
//         await listAllScreenshotKeys(
//           env,
//           id
//         );


//       for (
//         const item of
//         keys
//       ) {
//         await env.SCREENSHOTS.delete(
//           item.name
//         );
//       }
//     }


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           DELETE FROM screenshot_index
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM tracker_time
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         ),
//     ]);


//     return json({
//       success: true,

//       message:
//         'Employee account removed.',
//     });
//   }


//   // ====================================================
//   // PROVISION EMPLOYEE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/provision-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     return json({
//       success: true,

//       employeeId:
//         employee.id,

//       firstName:
//         employee.first_name ||
//         '',

//       lastName:
//         employee.last_name ||
//         '',

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       dateKey:
//         body.dateKey ||
//         todayKey(),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // LIVE TIMER STATUS (Cloudflare D1)
//   if (method === 'POST' && pathname === '/api/tracker-status') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const status = String(body.status || '').toLowerCase();
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);

//     // FEATURE 15: only the device that owns the timer may update live status.
//     const deviceInfo = body.deviceId
//       ? await heartbeatDevice(env, employeeId, String(body.deviceId), status)
//       : null;
//     if (deviceInfo && deviceInfo.revoked) {
//       return json({ success: true, employeeId, status, ignored: true, device: deviceInfo });
//     }

//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const updatedAt = new Date().toISOString();
//     await env.DB.prepare("INSERT INTO tracker_status (employee_id, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at").bind(employeeId, status, updatedAt).run();
//     return json({ success: true, employeeId, status, updatedAt, device: deviceInfo });
//   }

//   if (method === 'GET' && pathname === '/api/admin/tracker-status') {
//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const result = await env.DB.prepare("SELECT employee_id, status, updated_at FROM tracker_status").all();
//     const now = Date.now();
//     const statuses = {};
//     for (const row of (result.results || [])) {
//       let status = row.status;
//       if (status !== 'stopped' && now - new Date(row.updated_at).getTime() > 90000) status = 'stopped';
//       statuses[row.employee_id] = { status, updatedAt: row.updated_at };
//     }
//     return json({ success: true, statuses });
//   }
//   // FEATURE 14: Admin - timer events of one employee on one IST date, oldest first.
//   {
//     const trackerEventsMatch = pathname.match(/^\/api\/admin\/tracker-events\/([^/]+)\/([^/]+)$/);
//     if (method === 'GET' && trackerEventsMatch) {
//       const employeeId = decodeURIComponent(trackerEventsMatch[1]);
//       const dateKey = decodeURIComponent(trackerEventsMatch[2]);
//       if (!isDateKey(dateKey)) return json({ success: false, error: 'Invalid date.' }, 400);

//       await ensureTrackerEventTable(env);
//       const result = await env.DB.prepare(`
//         SELECT id, event_type, event_at, date_key FROM tracker_events
//         WHERE employee_id = ? AND date_key = ?
//         ORDER BY event_at ASC, id ASC
//       `).bind(employeeId, dateKey).all();

//       return json({
//         success: true,
//         employeeId,
//         dateKey,
//         events: (result.results || []).map((r) => ({
//           id: r.id,
//           eventType: r.event_type,
//           eventAt: r.event_at,
//           dateKey: r.date_key,
//         })),
//       });
//     }
//   }

//   // ====================================================
//   // FEATURE 13: DAILY TASK-WISE WORK TRACKING (Cloudflare D1)
//   // Additive only: new tables, new endpoints. Existing timer/screenshot code untouched.
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/task/sync') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const status = String(body.status || '').toLowerCase();
//     const taskName = normalizeTaskName(body.taskName);

//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);
//     if (String(body.taskName ?? '').trim().length > TASK_NAME_MAX_LENGTH * 2) return json({ success: false, error: 'Task name is too long.' }, 400);

//     const employee = await env.DB.prepare('SELECT id FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first();
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

//     await ensureTaskTables(env);

//     const nowMs = Date.now();
//     const nowIso = new Date(nowMs).toISOString();
//     const wantOpen = status === 'active' && taskName !== '';
//     const wantKey = taskName.toLowerCase();

//     const openRows = (await env.DB.prepare(
//       'SELECT id, task_name, started_at, last_seen_at FROM task_intervals WHERE employee_id = ? AND ended_at IS NULL'
//     ).bind(employeeId).all()).results || [];

//     const statements = [];
//     let keptOpenName = null;

//     for (const row of openRows) {
//       const lastSeen = Date.parse(row.last_seen_at || row.started_at);
//       const stale = nowMs - lastSeen > TASK_STALE_MS;
//       if (wantOpen && !stale && keptOpenName === null && String(row.task_name).toLowerCase() === wantKey) {
//         statements.push(env.DB.prepare('UPDATE task_intervals SET last_seen_at = ? WHERE id = ?').bind(nowIso, row.id));
//         keptOpenName = row.task_name;
//       } else {
//         const endMs = Math.max(Date.parse(row.started_at), stale ? lastSeen : nowMs);
//         statements.push(env.DB.prepare('UPDATE task_intervals SET ended_at = ? WHERE id = ?').bind(new Date(endMs).toISOString(), row.id));
//       }
//     }

//     if (wantOpen && keptOpenName === null) {
//       statements.push(env.DB.prepare(
//         'INSERT INTO task_intervals (id, employee_id, task_name, started_at, last_seen_at, ended_at) VALUES (?, ?, ?, ?, ?, NULL)'
//       ).bind(crypto.randomUUID(), employeeId, taskName, nowIso, nowIso));
//       keptOpenName = taskName;
//     }

//     if (statements.length) {
//       try {
//         await env.DB.batch(statements); // one transaction: close old + open new, no overlap
//       } catch (error) {
//         // A concurrent request already opened an interval (unique open-interval index): safe to ignore.
//         console.warn('task sync conflict:', error && error.message);
//       }
//     }

//     return json({ success: true, employeeId, status, activeTask: keptOpenName });
//   }

//   {
//     const taskSummaryMatch = pathname.match(/^\/api\/admin\/task-summary\/([^/]+)\/([^/]+)$/);
//     if (method === 'GET' && taskSummaryMatch) {
//       const employeeId = decodeURIComponent(taskSummaryMatch[1]);
//       const dateKey = decodeURIComponent(taskSummaryMatch[2]);
//       const bounds = istDayBounds(dateKey);
//       if (!bounds) return json({ success: false, error: 'Invalid date.' }, 400);

//       await ensureTaskTables(env);
//       await ensureActivitySnapshotSchema(env);

//       const [dayStart, dayEnd] = bounds;
//       const nowMs = Date.now();
//       const groups = new Map();
//       const group = (name) => {
//         const key = normalizeTaskName(name).toLowerCase();
//         if (!groups.has(key)) groups.set(key, { taskName: normalizeTaskName(name), ms: 0, screenshots: 0 });
//         return groups.get(key);
//       };

//       const intervals = (await env.DB.prepare(`
//         SELECT task_name, started_at, last_seen_at, ended_at FROM task_intervals
//         WHERE employee_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at > ?)
//       `).bind(employeeId, new Date(dayEnd).toISOString(), new Date(dayStart).toISOString()).all()).results || [];

//       for (const row of intervals) {
//         const startMs = Date.parse(row.started_at);
//         let endMs;
//         if (row.ended_at) {
//           endMs = Date.parse(row.ended_at);
//         } else {
//           const lastSeen = Date.parse(row.last_seen_at || row.started_at);
//           endMs = Math.max(startMs, nowMs - lastSeen > TASK_STALE_MS ? lastSeen : nowMs);
//         }
//         const from = Math.max(startMs, dayStart);
//         const to = Math.min(endMs, dayEnd);
//         if (Number.isFinite(from) && Number.isFinite(to) && to > from) group(row.task_name).ms += to - from;
//       }

//       const tagged = (await env.DB.prepare(
//         'SELECT task_name, COUNT(*) AS c FROM screenshot_tasks WHERE employee_id = ? AND date_key = ? GROUP BY task_name'
//       ).bind(employeeId, dateKey).all()).results || [];
//       let taggedTotal = 0;
//       for (const row of tagged) {
//         group(row.task_name).screenshots += Number(row.c) || 0;
//         taggedTotal += Number(row.c) || 0;
//       }

//       const totalRow = await env.DB.prepare(
//         'SELECT COUNT(*) AS c FROM activity_snapshots WHERE employee_id = ? AND date_key = ?'
//       ).bind(employeeId, dateKey).first();
//       const unassignedScreenshots = Math.max(0, (Number(totalRow?.c) || 0) - taggedTotal);

//       const tasks = Array.from(groups.values())
//         .map((g) => ({ taskName: g.taskName, seconds: Math.round(g.ms / 1000), screenshots: g.screenshots }))
//         .sort((a, b) => b.seconds - a.seconds || a.taskName.localeCompare(b.taskName));

//       return json({
//         success: true,
//         employeeId,
//         dateKey,
//         tasks,
//         unassignedScreenshots,
//         totalTaskSeconds: tasks.reduce((sum, t) => sum + t.seconds, 0),
//       });
//     }
//   }

//   // TRACKER START / PAUSE / RESUME / STOP EVENT
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/tracker-event') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '');
//     const eventType = String(body.eventType || '').toLowerCase();
//     const allowedEvents = new Set(['start', 'pause', 'resume', 'stop']);
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!allowedEvents.has(eventType)) return json({ success: false, error: 'Invalid eventType.' }, 400);

//     const employee = await env.DB.prepare(
//       'SELECT id, name FROM employees WHERE id = ? LIMIT 1'
//     ).bind(employeeId).first();
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

//     // FEATURE 14: clients that send a sessionId get validated, duplicate-free events.
//     // (Requests without sessionId keep the original behaviour below.)
//     const timerSessionId = String(body.sessionId || '').trim().slice(0, 80);
//     if (timerSessionId) {
//       await ensureTrackerEventTable(env);
//       await ensureTimerEventState(env);

//       const nowMs = Date.now();
//       const nowIso = new Date(nowMs).toISOString();
//       const todayKey = indiaDateKey(new Date(nowMs));

//       await env.DB.prepare(
//         "INSERT OR IGNORE INTO timer_event_state (employee_id, session_id, state, date_key, last_event_type, last_event_at) VALUES (?, '', 'stopped', '', '', '')"
//       ).bind(employeeId).run();
//       const row = await env.DB.prepare(
//         'SELECT session_id, state, date_key, last_event_type, last_event_at FROM timer_event_state WHERE employee_id = ?'
//       ).bind(employeeId).first();

//       const sameSession = row.session_id === timerSessionId;
//       const sameDay = row.date_key === todayKey;
//       let finalType = null;
//       let reason = '';

//       if (eventType === 'start') {
//         if (row.state === 'stopped' || !sameSession || !sameDay) finalType = 'start';
//         else if (row.state === 'paused') finalType = 'resume';
//         else reason = 'already running';
//       } else if (eventType === 'pause') {
//         if (row.state === 'running' && sameSession) finalType = 'pause';
//         else reason = row.state === 'paused' ? 'already paused' : 'not running';
//       } else if (eventType === 'resume') {
//         if (row.state === 'paused' && sameSession) finalType = 'resume';
//         else reason = row.state === 'running' ? 'already running' : 'not paused';
//       } else if (eventType === 'stop') {
//         if (row.state !== 'stopped' && sameSession) finalType = 'stop';
//         else reason = 'already stopped';
//       }

//       if (
//         finalType &&
//         row.last_event_type === finalType &&
//         row.last_event_at &&
//         nowMs - Date.parse(row.last_event_at) < TIMER_EVENT_DUPLICATE_WINDOW_MS
//       ) {
//         finalType = null;
//         reason = 'duplicate';
//       }

//       if (!finalType) return json({ success: true, recorded: false, reason });

//       const newState = finalType === 'pause' ? 'paused' : finalType === 'stop' ? 'stopped' : 'running';
//       const eventId = crypto.randomUUID();

//       // Atomic compare-and-swap: only one of several simultaneous identical
//       // requests can change the state row, and only that one inserts the event.
//       const results = await env.DB.batch([
//         env.DB.prepare(`
//           UPDATE timer_event_state
//           SET session_id = ?, state = ?, date_key = ?, last_event_type = ?, last_event_at = ?
//           WHERE employee_id = ? AND state = ? AND session_id = ? AND last_event_at = ?
//         `).bind(timerSessionId, newState, todayKey, finalType, nowIso, employeeId, row.state, row.session_id, row.last_event_at),
//         env.DB.prepare(`
//           INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
//           SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0
//         `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', finalType, nowIso, todayKey),
//       ]);

//       const recorded = Number(results?.[1]?.meta?.changes) > 0;
//       if (!recorded) return json({ success: true, recorded: false, reason: 'duplicate' });
//       return json({
//         success: true,
//         recorded: true,
//         event: { id: eventId, employeeId, eventType: finalType, eventAt: nowIso, dateKey: todayKey },
//       });
//     }

//     await ensureTrackerEventTable(env);
//     const eventAt = new Date().toISOString();
//     const dateKey = indiaDateKey(new Date(eventAt));
//     const eventId = crypto.randomUUID();
//     await env.DB.prepare(`
//       INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
//       VALUES (?, ?, ?, ?, ?, ?)
//     `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', eventType, eventAt, dateKey).run();
//     return json({ success: true, event: { id: eventId, employeeId, eventType, eventAt, dateKey } });
//   }

//   // ====================================================
//   // TRACKER SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/tracker-time'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     const dateKey =
//       isDateKey(
//         body.dateKey
//       )
//         ? String(
//             body.dateKey
//           )
//         : todayKey();


//     const incoming =
//       Math.max(
//         0,

//         Math.floor(
//           Number(
//             body.totalSeconds
//           ) ||
//           0
//         )
//       );


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds, updated_at
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();

//     const existingSeconds = Math.max(
//       0,
//       Math.floor(Number(existing?.total_seconds) || 0)
//     );

//     // Reject stale browser tabs that try to restore a previous day's much
//     // larger total after an administrator corrects today's D1 record. A valid
//     // running tracker can only advance by elapsed wall-clock time, with a
//     // five-minute allowance for timer/network drift.
//     if (existing && incoming > existingSeconds) {
//       const lastUpdatedMs = Date.parse(String(existing.updated_at || ''));
//       const elapsedSeconds = Number.isFinite(lastUpdatedMs)
//         ? Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000))
//         : 0;
//       const maxPlausibleSeconds = existingSeconds + elapsedSeconds + 300;

//       if (incoming > maxPlausibleSeconds) {
//         return json({
//           success: true,
//           ignoredStaleUpdate: true,
//           employeeId,
//           dateKey,
//           totalSeconds: existingSeconds,
//           warning: 'Ignored a stale tracker total; central daily total remains authoritative.',
//         });
//       }
//     }

//     // Totals are monotonic for a given IST day. Corrections are made in D1;
//     // after that correction, implausibly high stale client values are rejected
//     // by the guard above instead of being merged back into the database.
//     const finalSeconds = Math.max(existingSeconds, incoming);


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO tracker_time (
//           employee_id,
//           date_key,
//           employee_name,
//           total_seconds,
//           updated_at
//         )
//         VALUES (?, ?, ?, ?, ?)
//         ON CONFLICT(employee_id, date_key)
//         DO UPDATE SET
//           employee_name = excluded.employee_name,
//           total_seconds = excluded.total_seconds,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         employeeId,
//         dateKey,
//         body.employeeName ||
//           'Employee',
//         finalSeconds,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         finalSeconds,
//     });
//   }


//   // ====================================================
//   // TRACKER BY DATE
//   // ====================================================

//   const trackerDateMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     trackerDateMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerDateMatch[1]
//       );


//     const dateKey =
//       trackerDateMatch[2];


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       updatedAt:
//         record
//           ?.updated_at ||
//         null,
//     });
//   }


//   // ====================================================
//   // TRACKER HISTORY
//   // ====================================================

//   const trackerHistoryMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     trackerHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerHistoryMatch[1]
//       );


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           updatedAt:
//             row.updated_at,
//         })
//       );


//     const totalSeconds =
//       records.reduce(
//         (
//           total,
//           record
//         ) =>
//           total +
//           record.totalSeconds,

//         0
//       );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         result.results[0]
//           ?.employee_name ||
//         '',

//       records,

//       totalSeconds,
//     });
//   }


//   // ====================================================
//   // MONTH TRACKER
//   // ====================================================

//   const monthMatch =
//     pathname.match(
//       /^\/api\/tracker-month\/([^/]+)\/(\d{4}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     monthMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         monthMatch[1]
//       );


//     const selectedMonth =
//       monthMatch[2];


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key LIKE ?
//           ORDER BY date_key
//         `)
//         .bind(
//           employeeId,
//           `${selectedMonth}%`
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),
//         })
//       );


//     return json({
//       success: true,

//       employeeId,

//       monthKey:
//         selectedMonth,

//       totalSeconds:
//         records.reduce(
//           (
//             total,
//             item
//           ) =>
//             total +
//             item.totalSeconds,

//           0
//         ),

//       records,
//     });
//   }



//   // ====================================================
//   // SCREENSHOT ACTIVITY SNAPSHOT SAVE / READ
//   // Counts only; never accepts or stores typed keyboard text.
//   // screenshotKey should be the stable screenshot fileName.
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/activity-snapshot') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const dateKey = String(body.dateKey || '');
//     const screenshotKey = safeFileName(String(body.screenshotKey || body.fileName || ''), '');
//     const capturedAt = String(body.capturedAt || new Date().toISOString());
//     const employee = employeeId
//       ? await env.DB.prepare('SELECT id, name FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first()
//       : null;

//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);
//     if (!isDateKey(dateKey)) return json({ success: false, error: 'Valid dateKey (YYYY-MM-DD) is required.' }, 400);
//     if (!screenshotKey) return json({ success: false, error: 'screenshotKey or fileName is required.' }, 400);
//     if (!Number.isFinite(Date.parse(capturedAt))) return json({ success: false, error: 'capturedAt must be a valid timestamp.' }, 400);

//     const toCount = (value) => {
//       const number = Number(value);
//       return Number.isFinite(number) ? Math.max(0, Math.min(1000000000, Math.floor(number))) : 0;
//     };
//     const mouseMoves = toCount(body.mouseMoves);
//     const mouseClicks = toCount(body.mouseClicks);
//     const keyPresses = toCount(body.keyPresses);
//     const activeSeconds = toCount(body.activeSeconds);
// const trackedSeconds = toCount(body.trackedSeconds);
//     const createdAt = new Date().toISOString();

//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     await env.DB.prepare(`
//       INSERT INTO activity_snapshots (
//        id, employee_id, employee_name, date_key, screenshot_key,
// captured_at, mouse_moves, mouse_clicks, key_presses,
// active_seconds, tracked_seconds, created_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(employee_id, date_key, screenshot_key)
//       DO UPDATE SET
//         employee_name = excluded.employee_name,
//         captured_at = excluded.captured_at,
//         mouse_moves = excluded.mouse_moves,
// mouse_clicks = excluded.mouse_clicks,
// key_presses = excluded.key_presses,
// active_seconds = excluded.active_seconds,
// tracked_seconds = excluded.tracked_seconds
//     `).bind(
//       crypto.randomUUID(), employeeId, employee.name || 'Employee', dateKey,
//       screenshotKey, capturedAt, mouseMoves, mouseClicks, keyPresses, activeSeconds, trackedSeconds, createdAt
//     ).run();

//     // Feature 13: remember which task was active for this screenshot.
//     // Best-effort: a failure here must never break the snapshot save above.
//     const snapshotTask = normalizeTaskName(body.taskName);
//     if (snapshotTask) {
//       try {
//         await ensureTaskTables(env);
//         await env.DB.prepare(`
//           INSERT INTO screenshot_tasks (employee_id, date_key, screenshot_key, task_name)
//           VALUES (?, ?, ?, ?)
//           ON CONFLICT(employee_id, date_key, screenshot_key) DO UPDATE SET task_name = excluded.task_name
//         `).bind(employeeId, dateKey, screenshotKey, snapshotTask).run();
//       } catch (taskError) {
//         console.warn('screenshot task tag failed:', taskError && taskError.message);
//       }
//     }

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       screenshotKey,
//       capturedAt,
//       activityCounts: { mouseMoves, mouseClicks, keyPresses },
//     });
//   }

//   const activitySnapshotsMatch = pathname.match(
//     /^\/api\/activity-snapshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//   );

//   if (method === 'GET' && activitySnapshotsMatch) {
//     const employeeId = decodeURIComponent(activitySnapshotsMatch[1]);
//     const dateKey = activitySnapshotsMatch[2];
//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     const result = await env.DB.prepare(`
//       SELECT screenshot_key AS screenshotKey, captured_at AS capturedAt,
//        mouse_moves AS mouseMoves, mouse_clicks AS mouseClicks,
//        key_presses AS keyPresses,
//        active_seconds AS activeSeconds,
//        tracked_seconds AS trackedSeconds
//       FROM activity_snapshots
//       WHERE employee_id = ? AND date_key = ?
//       ORDER BY captured_at DESC
//     `).bind(employeeId, dateKey).all();

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       // snapshots: (result.results || []).map((row) => ({
//       //   ...row,
//       //   mouseMoves: Number(row.mouseMoves || 0),
//       //   mouseClicks: Number(row.mouseClicks || 0),
//       //   keyPresses: Number(row.keyPresses || 0),
//       // })),

// snapshots: (result.results || []).map((row) => {
//   const activeSeconds = Number(row.activeSeconds || 0);
//   const trackedSeconds = Number(row.trackedSeconds || 0);

//   const activityPercent = trackedSeconds > 0
//     ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
//     : 0;

//   return {
//     ...row,
//     mouseMoves: Number(row.mouseMoves || 0),
//     mouseClicks: Number(row.mouseClicks || 0),
//     keyPresses: Number(row.keyPresses || 0),
//     activeSeconds,
//     trackedSeconds,
//     activityPercent,
//   };
// }),

//     });
//   }

//   // ====================================================
//   // ACTIVITY HISTORY
//   // ====================================================

//   const activityHistoryMatch =
//     pathname.match(
//       /^\/api\/activity-history\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     activityHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityHistoryMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const trackerResult =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const byDate =
//       new Map();


//     for (
//       const row of
//       trackerResult.results
//     ) {
//       byDate.set(
//         row.date_key,
//         {
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           screenshotCount:
//             0,
//         }
//       );
//     }


//     // Screenshot count comes from D1.
//     // No KV list() call.

//     const screenshotCounts =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             COUNT(*) AS screenshot_count
//           FROM screenshot_index
//           WHERE employee_id = ?
//           GROUP BY date_key
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     for (
//       const row of
//       screenshotCounts.results ||
//       []
//     ) {
//       const dateKey =
//         row.date_key;


//       if (
//         !isDateKey(
//           dateKey
//         )
//       ) {
//         continue;
//       }


//       if (
//         !byDate.has(
//           dateKey
//         )
//       ) {
//         byDate.set(
//           dateKey,
//           {
//             dateKey,

//             totalSeconds:
//               0,

//             screenshotCount:
//               0,
//           }
//         );
//       }


//       byDate.get(
//         dateKey
//       ).screenshotCount =
//         Number(
//           row.screenshot_count ||
//           0
//         );
//     }


//     // Merge admin-approved Forgotten Time (separate from actual tracked time).
//     const approvedByDate =
//       await getApprovedForgottenByDate(
//         env,
//         employeeId
//       );

//     for (const [dateKey, approved] of approvedByDate) {
//       if (!isDateKey(dateKey)) {
//         continue;
//       }

//       if (!byDate.has(dateKey)) {
//         byDate.set(dateKey, {
//           dateKey,
//           totalSeconds: 0,
//           screenshotCount: 0,
//         });
//       }
//     }

//     for (const record of byDate.values()) {
//       record.approvedSeconds =
//         approvedByDate.get(record.dateKey) || 0;
//     }

//     const records =
//       Array.from(
//         byDate.values()
//       )
//         .sort(
//           (
//             a,
//             b
//           ) =>
//             b.dateKey
//               .localeCompare(
//                 a.dateKey
//               )
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       records,
//     });
//   }


//   // ====================================================
//   // ACTIVITY FOR DATE
//   // ====================================================

//   const activityMatch =
//     pathname.match(
//       /^\/api\/activity\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     activityMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityMatch[1]
//       );


//     const dateKey =
//       activityMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     const screenshotRows =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         screenshotRows.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             id:
//               row.storage_key,

//             fileName:
//               row.file_name,

//             userId:
//               employee.id,

//             userName:
//               employee.name,

//             employeeId:
//               employee.id,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             dateKey,

//             uploadedAt:
//               row.uploaded_at,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             filePath:
//               row.storage_key,
//           })
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       approvedSeconds:
//         (await getApprovedForgottenByDate(env, employeeId)).get(dateKey) || 0,

//       screenshotCount:
//         items.length,

//       screenshots:
//         items,
//     });
//   }


//   // ====================================================
//   // ADMIN ACTIVITY SUMMARY
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/admin/activity-summary'
//   ) {
//     const today =
//       indiaDateKey();


//     const requestedMonth =
//       String(
//         url.searchParams.get(
//           'month'
//         ) ||
//         ''
//       );


//     const selectedMonth =
//       /^\d{4}-\d{2}$/.test(
//         requestedMonth
//       )
//         ? requestedMonth
//         : monthKey();


//     const employeesResult =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE approved = 1
//           ORDER BY created_at DESC
//         `)
//         .all();


//     const summaries =
//       [];

//     for (
//       const employee of
//       employeesResult.results
//     ) {
//       const todayRecord =
//         await env.DB
//           .prepare(`
//             SELECT total_seconds
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key = ?
//             LIMIT 1
//           `)
//           .bind(
//             employee.id,
//             today
//           )
//           .first();


//       const monthResult =
//         await env.DB
//           .prepare(`
//             SELECT
//               COALESCE(
//                 SUM(total_seconds),
//                 0
//               ) AS total
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key LIKE ?
//           `)
//           .bind(
//             employee.id,
//             `${selectedMonth}%`
//           )
//           .first();


//       const todayScreenshots =
//         await countScreenshots(
//           env,
//           employee.id,
//           today
//         );


//       summaries.push({
//         employeeId:
//           employee.id,

//         employeeName:
//           employee.name,

//         firstName:
//           employee.first_name ||
//           '',

//         lastName:
//           employee.last_name ||
//           '',

//         email:
//           employee.email,

//         today,

//         monthKey:
//           selectedMonth,

//         todaySeconds:
//           Number(
//             todayRecord
//               ?.total_seconds ||
//             0
//           ),

//         monthlySeconds:
//           Number(
//             monthResult
//               ?.total ||
//             0
//           ),

//         todayScreenshots,
//       });
//     }


//     // Add admin-approved Forgotten Time to today / month totals.
//     for (const summary of summaries) {
//       const approvedByDate =
//         await getApprovedForgottenByDate(
//           env,
//           summary.employeeId
//         );

//       let monthApproved = 0;

//       for (const [dateKey, approved] of approvedByDate) {
//         if (String(dateKey).startsWith(selectedMonth)) {
//           monthApproved += approved;
//         }
//       }

//       summary.todaySeconds =
//         (Number(summary.todaySeconds) || 0) +
//         (approvedByDate.get(today) || 0);

//       summary.monthlySeconds =
//         (Number(summary.monthlySeconds) || 0) +
//         monthApproved;
//     }


//     return json({
//       success: true,

//       today,

//       monthKey:
//         selectedMonth,

//       employees:
//         summaries,
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS GET
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const row =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM capture_settings
//           WHERE id = 1
//         `)
//         .first();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           row?.capture_mode ||
//           'random_count_window',

//         captureWindowSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         screenshotsPerWindow:
//           Number(
//             row
//               ?.screenshots_per_window ||
//             5
//           ),

//         presetId:
//           row?.preset_id ||
//           '10m-5',

//         lockIntervalForEmployees:
//           Boolean(
//             row
//               ?.lock_interval_for_employees ??
//             1
//           ),

//         captureIntervalSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               Number(
//                 row
//                   ?.capture_window_seconds ||
//                 600
//               ) /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt:
//           row
//             ?.updated_at ||
//           null,
//       },
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     let windowSeconds =
//       Math.floor(
//         Number(
//           body.captureWindowSeconds ||
//           body.captureIntervalSeconds ||
//           600
//         )
//       );


//     let screenshots =
//       Math.floor(
//         Number(
//           body.screenshotsPerWindow ||
//           5
//         )
//       );


//     windowSeconds =
//       Math.max(
//         5,

//         Math.min(
//           windowSeconds,
//           86400
//         )
//       );


//     screenshots =
//       Math.max(
//         1,

//         Math.min(
//           screenshots,
//           500
//         )
//       );


//     const presetId =
//       String(
//         body.presetId ||
//         'custom'
//       );


//     const locked =
//       body.lockIntervalForEmployees ===
//       false
//         ? 0
//         : 1;


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO capture_settings (
//           id,
//           capture_mode,
//           capture_window_seconds,
//           screenshots_per_window,
//           preset_id,
//           lock_interval_for_employees,
//           updated_at
//         )
//         VALUES (1, ?, ?, ?, ?, ?, ?)
//         ON CONFLICT(id)
//         DO UPDATE SET
//           capture_mode = excluded.capture_mode,
//           capture_window_seconds = excluded.capture_window_seconds,
//           screenshots_per_window = excluded.screenshots_per_window,
//           preset_id = excluded.preset_id,
//           lock_interval_for_employees = excluded.lock_interval_for_employees,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         'random_count_window',
//         windowSeconds,
//         screenshots,
//         presetId,
//         locked,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           'random_count_window',

//         captureWindowSeconds:
//           windowSeconds,

//         screenshotsPerWindow:
//           screenshots,

//         presetId,

//         lockIntervalForEmployees:
//           Boolean(
//             locked
//           ),

//         captureIntervalSeconds:
//           windowSeconds,

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               windowSeconds /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt,
//       },
//     });
//   }


//   // ====================================================
//   // SCREENSHOT UPLOAD - KV + D1 INDEX
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/upload-screenshot'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           screenshotStorageDisabled:
//             true,

//           error:
//             'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//         },
//         501
//       );
//     }


//     const form =
//       await request.formData();


//     const file =
//       form.get(
//         'file'
//       );


//     const employeeId =
//       String(
//         form.get(
//           'employeeId'
//         ) ||
//         ''
//       ).trim();


//     const requestedFileName =
//       String(
//         form.get(
//           'fileName'
//         ) ||
//         ''
//       ).trim();


//     const requestedDateKey =
//       String(
//         form.get(
//           'dateKey'
//         ) ||
//         ''
//       ).trim();


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     if (
//       !(
//         file instanceof
//         File
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot file is required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const stored = await storeScreenshot(
//       env,
//       employee,
//       file,
//       requestedFileName,
//       requestedDateKey,
//       url.origin
//     );

//     return json({
//       success: true,
//       ...stored,
//     });
//   }

//   // ====================================================
//   // SCREENSHOT BATCH UPLOAD - HOURLY QUEUE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname === '/api/upload-screenshot-batch'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (!env.SCREENSHOTS) {
//       return json({
//         success: false,
//         screenshotStorageDisabled: true,
//         error: 'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//       }, 501);
//     }

//     const form = await request.formData();
//     let files = form.getAll('files').filter((value) => value instanceof File);
//     let metadata = [];

//     try {
//       const parsed = JSON.parse(String(form.get('metadata') || '[]'));
//       metadata = Array.isArray(parsed) ? parsed : [];
//     } catch {
//       return json({ success: false, error: 'Invalid screenshot batch metadata.' }, 400);
//     }

//     if (!files.length || !metadata.length || files.length !== metadata.length) {
//       return json({
//         success: false,
//         error: 'Screenshot batch is empty or metadata does not match the file count.',
//       }, 400);
//     }

//     const uploadedIds = [];
//     const failed = [];
//     const pending = [];
//     const employeeCache = new Map();

//     // Anything beyond the cap is simply not processed. It is NOT reported as
//     // uploaded, so the browser keeps it in its queue for the next run.
//     const deferredCount = Math.max(0, files.length - MAX_FILES_PER_BATCH_REQUEST);
//     if (deferredCount > 0) {
//       files = files.slice(0, MAX_FILES_PER_BATCH_REQUEST);
//     }

//     for (let index = 0; index < files.length; index += 1) {
//       const item = metadata[index] || {};
//       const employeeId = String(item.employeeId || '').trim();
//       const queueId = String(item.queueId || '').trim();

//       if (!employeeId || !queueId) {
//         failed.push({ queueId, error: 'employeeId and queueId are required.' });
//         continue;
//       }

//       let employee = employeeCache.get(employeeId);
//       if (employee === undefined) {
//         employee = await env.DB
//           .prepare(`SELECT * FROM employees WHERE id = ? LIMIT 1`)
//           .bind(employeeId)
//           .first();
//         employeeCache.set(employeeId, employee || null);
//       }

//       if (!employee) {
//         failed.push({ queueId, error: 'Employee not found.' });
//         continue;
//       }

//       pending.push({
//         queueId,
//         employee,
//         file: files[index],
//         requestedFileName: String(item.fileName || files[index].name || ''),
//         requestedDateKey: String(item.dateKey || ''),
//       });
//     }

//     if (pending.length > 0) {
//       try {
//         await storeScreenshotBundle(env, pending);
//         for (const entry of pending) uploadedIds.push(entry.queueId);
//       } catch (error) {
//         const rawMessage = String(error?.message || error || 'Screenshot upload failed.');
//         const quotaExceeded = /KV put\(\) limit exceeded|daily.*write.*limit|write.*limit.*exceeded|limit exceeded/i.test(rawMessage);
//         const safeMessage = quotaExceeded
//           ? 'Cloudflare KV daily write limit is exhausted. Screenshot remains queued on this employee device and can upload after the daily quota resets.'
//           : rawMessage;
//         console.error('Screenshot batch upload failed:', safeMessage);
//         for (const entry of pending) {
//           failed.push({ queueId: entry.queueId, error: safeMessage, quotaExceeded });
//         }
//       }
//     }

//     if (failed.length > 0) {
//       await logUploadError(
//         env,
//         metadata.map((item) => String(item?.employeeId || '')),
//         failed[0]?.error || 'Screenshot upload failed.',
//         failed.length,
//         uploadedIds.length
//       );
//     }

//     const kvQuotaExceeded = failed.length > 0 && failed.every((item) => item.quotaExceeded);
//     return json({
//       success: uploadedIds.length > 0 || failed.length === 0,
//       uploadedIds,
//       uploadedCount: uploadedIds.length,
//       failedCount: failed.length,
//       deferredCount,
//       quotaExceeded: kvQuotaExceeded,
//       retryAfterUtc: kvQuotaExceeded ? '00:00 UTC (daily quota reset; 05:30 IST)' : null,
//       failed,
//     }, uploadedIds.length || failed.length === 0 ? 200 : (kvQuotaExceeded ? 429 : 500));
//   }


//   // ====================================================
//   // VERSION + UPLOAD DIAGNOSTICS (open in a browser)
//   // ====================================================

//   if (method === 'GET' && pathname === '/api/version') {
//     return json({ success: true, build: BUILD_ID });
//   }

//   if (method === 'GET' && pathname === '/api/upload-diagnostics') {
//     await ensureScreenshotIndex(env);

//     const todayStart = new Date(`${todayKey()}T00:00:00+05:30`).toISOString();

//     const perEmployee = await env.DB
//       .prepare(`
//         SELECT employee_id, employee_name,
//                COUNT(*) AS screenshots_today,
//                MAX(uploaded_at) AS last_upload_utc
//         FROM screenshot_index
//         WHERE uploaded_at >= ?
//         GROUP BY employee_id
//       `)
//       .bind(todayStart)
//       .all();

//     const errors = await env.DB
//       .prepare(`
//         SELECT at, employee_id, message, failed_count, uploaded_count
//         FROM upload_errors
//         ORDER BY id DESC
//         LIMIT 20
//       `)
//       .all();

//     return json({
//       success: true,
//       build: BUILD_ID,
//       nowUtc: new Date().toISOString(),
//       todayIst: todayKey(),
//       uploadedToday: perEmployee.results || [],
//       recentUploadErrors: errors.results || [],
//     });
//   }


//   // ====================================================
//   // SYNC FEED - used by local-sync.js
//   // Returns ONLY screenshots uploaded after the given cursor.
//   // D1 rows read per call = rows returned (0 when nothing is new),
//   // instead of re-listing every screenshot of every employee.
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/sync/screenshots'
//   ) {
//     await ensureScreenshotIndex(env);

//     const sinceRaw = String(url.searchParams.get('since') || '');
//     const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(sinceRaw)
//       ? sinceRaw
//       : '1970-01-01T00:00:00.000Z';
//     const afterId = String(url.searchParams.get('afterId') || '');
//     const limit = Math.min(
//       Math.max(Number(url.searchParams.get('limit')) || 200, 1),
//       500
//     );

//     const result = await env.DB
//       .prepare(`
//         SELECT
//           id, employee_id, employee_name, email,
//           date_key, file_name, storage_key, uploaded_at
//         FROM screenshot_index
//         WHERE uploaded_at >= ?1
//           AND (uploaded_at > ?1 OR id > ?2)
//         ORDER BY uploaded_at ASC, id ASC
//         LIMIT ?3
//       `)
//       .bind(since, afterId, limit + 1)
//       .all();

//     const rows = result.results || [];
//     const hasMore = rows.length > limit;
//     const page = hasMore ? rows.slice(0, limit) : rows;

//     return json({
//       success: true,
//       hasMore,
//       items: page.map((row) => ({
//         id: row.id,
//         employeeId: row.employee_id,
//         employeeName: row.employee_name || '',
//         email: row.email || '',
//         dateKey: row.date_key,
//         fileName: row.file_name,
//         uploadedAt: row.uploaded_at,
//         localUrl: `${url.origin}/api/screenshot-file?key=${encodeURIComponent(row.storage_key)}`,
//       })),
//     });
//   }


//   // ====================================================
//   // SCREENSHOT BINARY FILE
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/screenshot-file'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return new Response(
//         'Screenshot storage is disabled.',
//         {
//           status: 404,
//         }
//       );
//     }


//     const key =
//       url.searchParams.get(
//         'key'
//       );


//     if (!key) {
//       return new Response(
//         'Missing screenshot key.',
//         {
//           status: 400,
//         }
//       );
//     }


//     const result =
//       await env.SCREENSHOTS
//         .getWithMetadata(
//           key,
//           'arrayBuffer'
//         );

//     let body = result.value;
//     let contentType = result.metadata?.contentType || 'image/webp';

//     // Screenshots uploaded in a batch live inside one shared KV object.
//     if (!body) {
//       const row = await env.DB
//         .prepare(`
//           SELECT bundle_key, bundle_offset, bundle_length, content_type
//           FROM screenshot_index
//           WHERE storage_key = ?
//           LIMIT 1
//         `)
//         .bind(key)
//         .first()
//         .catch(() => null);

//       if (row?.bundle_key) {
//         const bundle = await env.SCREENSHOTS.get(row.bundle_key, {
//           type: 'arrayBuffer',
//           cacheTtl: 3600,
//         });
//         if (bundle) {
//           const start = Number(row.bundle_offset || 0);
//           body = bundle.slice(start, start + Number(row.bundle_length || 0));
//           contentType = row.content_type || contentType;
//         }
//       }
//     }

//     if (!body) {
//       return new Response(
//         'Screenshot not found.',
//         {
//           status: 404,
//         }
//       );
//     }

//     return new Response(
//       body,
//       {
//         status: 200,

//         headers: {
//           'Content-Type': contentType,

//           // Screenshots never change, so let the browser keep them.
//           'Cache-Control':
//             'private, max-age=86400',

//           'Access-Control-Allow-Origin':
//             '*',
//         },
//       }
//     );
//   }


//   // ====================================================
//   // SCREENSHOT LIST - D1
//   // ====================================================

//   const screenshotsMatch =
//     pathname.match(
//       /^\/api\/screenshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     screenshotsMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         screenshotsMatch[1]
//       );


//     const dateKey =
//       screenshotsMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         result.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             fileName:
//               row.file_name,

//             filePath:
//               row.storage_key,

//             employeeId,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             monthFolder:
//               dateKey.slice(
//                 0,
//                 7
//               ),

//             dateKey,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             uploadedAt:
//               row.uploaded_at,
//           })
//         );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       monthFolder:
//         dateKey.slice(
//           0,
//           7
//         ),

//       dateKey,

//       screenshotCount:
//         items.length,

//       files:
//         items.map(
//           (item) =>
//             item.fileName
//         ),

//       items,
//     });
//   }


//   // ====================================================
//   // DELETE SCREENSHOT
//   // ====================================================

//   if (
//     method === 'DELETE' &&
//     pathname ===
//       '/api/screenshot'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot storage is disabled.',
//         },
//         501
//       );
//     }


//     const body =
//       await parseBody(
//         request
//       );


//     const filePath =
//       String(
//         body.filePath ||
//         body.fileId ||
//         ''
//       ).trim();


//     if (!filePath) {
//       return json(
//         {
//           success: false,

//           error:
//             'filePath is required.',
//         },
//         400
//       );
//     }


//     await env.SCREENSHOTS.delete(
//       filePath
//     );


//     await env.DB
//       .prepare(`
//         DELETE FROM screenshot_index
//         WHERE storage_key = ?
//       `)
//       .bind(
//         filePath
//       )
//       .run();


//     return json({
//       success: true,

//       message:
//         'Screenshot deleted.',
//     });
//   }


//   // ====================================================
//   // API NOT FOUND
//   // ====================================================

//   return json(
//     {
//       success: false,

//       error:
//         `API endpoint not found: ${method} ${pathname}`,
//     },
//     404
//   );
// }


// // ====================================================
// // WORKER
// // ====================================================

// export default {
//   async scheduled(event, env, ctx) {
//     ctx.waitUntil(
//       purgeOldScreenshots(env)
//         .then((info) => console.log('Purge finished:', JSON.stringify(info)))
//         .catch((error) => console.error('Purge failed:', error))
//     );
//   },

//   async fetch(
//     request,
//     env
//   ) {
//     const url =
//       new URL(
//         request.url
//       );


//     if (
//       url.pathname.startsWith(
//         '/api/'
//       )
//     ) {
//       try {
//         return await handleApi(
//           request,
//           env
//         );

//       } catch (
//         error
//       ) {
//         console.error(
//           'Worker API error:',
//           error
//         );


//         return json(
//           {
//             success: false,

//             error:
//               error
//                 ?.message ||
//               'Internal server error.',
//           },
//           500
//         );
//       }
//     }


//     return env.ASSETS.fetch(
//       request
//     );
//   },
// };
// import { handleForgottenTime } from './forgotten-time.js';
// import { handleBroadcast } from './broadcast.js';

// // ====================================================
// // FORGOTTEN TIME: admin-approved seconds (D1: forgotten_time_requests)
// // Only status = 'approved' counts. Pending/declined are ignored.
// // Returns Map<dateKey, approvedSeconds>. Actual tracker time is never changed.
// // ====================================================
// async function getApprovedForgottenByDate(env, employeeId) {
//   const map = new Map();
//   try {
//     const rs = await env.DB
//       .prepare(`
//         SELECT date_key, COALESCE(SUM(approved_seconds), 0) AS total
//         FROM forgotten_time_requests
//         WHERE employee_id = ?
//           AND status = 'approved'
//         GROUP BY date_key
//       `)
//       .bind(employeeId)
//       .all();
//     for (const r of rs.results || []) {
//       map.set(r.date_key, Number(r.total) || 0);
//     }
//   } catch (error) {
//     console.warn('Forgotten time lookup failed:', error && error.message);
//   }
//   return map;
// }




// const ACTIVITY_SNAPSHOT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS activity_snapshots (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     date_key TEXT NOT NULL,
//     screenshot_key TEXT NOT NULL,
//     captured_at TEXT NOT NULL,
//     mouse_moves INTEGER NOT NULL DEFAULT 0,
//     mouse_clicks INTEGER NOT NULL DEFAULT 0,
//     key_presses INTEGER NOT NULL DEFAULT 0,
//     active_seconds INTEGER NOT NULL DEFAULT 0,
//     tracked_seconds INTEGER NOT NULL DEFAULT 0,
//     created_at TEXT NOT NULL,
//     UNIQUE(employee_id, date_key, screenshot_key)
//   )
// `;

// async function ensureActivitySnapshotSchema(env) {
//   await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();

//   const columns = [
//     'active_seconds',
//     'tracked_seconds',
//   ];

//   for (const column of columns) {
//     try {
//       await env.DB.prepare(
//         `ALTER TABLE activity_snapshots ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`
//       ).run();
//     } catch (error) {
//       const message = String(error?.message || error).toLowerCase();

//       if (!message.includes('duplicate column')) {
//         throw error;
//       }
//     }
//   }
// }


// function json(data, status = 200) {
//   return Response.json(data, {
//     status,
//     headers: {
//       'Access-Control-Allow-Origin': '*',
//       'Access-Control-Allow-Headers': 'Content-Type, Authorization, ngrok-skip-browser-warning',
//       'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//     },
//   });
// }

// function normalizeEmail(value) {
//   return String(value || '').trim().toLowerCase();
// }

// function getFullName(firstName, lastName, name) {
//   const combined = `${firstName || ''} ${lastName || ''}`.trim();
//   return combined || String(name || '').trim();
// }

// function employeeToPublic(row) {
//   if (!row) {
//     return null;
//   }

//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,

//     password:
//       row.password || '',

//     role: row.role,
//     approved: Boolean(row.approved),
//     createdAt: row.created_at,
//     approvedAt: row.approved_at,
//   };
// }

// function pendingToPublic(row) {
//   return {
//     id: row.id,
//     firstName: row.first_name || '',
//     lastName: row.last_name || '',
//     name: row.name,
//     email: row.email,
//     requestedAt: row.requested_at,
//     timestamp: row.requested_at,
//     status: row.status || 'pending',
//   };
// }

// async function parseBody(request) {
//   try {
//     return await request.json();
//   } catch {
//     return {};
//   }
// }

// function isDateKey(value) {
//   return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
// }

// function todayKey() {
//   // WorkMonitor daily totals use India Standard Time, not UTC. Using UTC
//   // here can put the API's 'today' record on a different date from the UI.
//   return indiaDateKey(new Date());
// }

// function monthKey() {
//   return todayKey().slice(0, 7);
// }

// function indiaDateKey(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-CA', {
//     timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
//   }).formatToParts(date);
//   const part = (type) => parts.find((item) => item.type === type)?.value || '';
//   return `${part('year')}-${part('month')}-${part('day')}`;
// }

// const SCREENSHOT_INDEX_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS screenshot_index (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     email TEXT,
//     date_key TEXT NOT NULL,
//     file_name TEXT NOT NULL,
//     storage_key TEXT NOT NULL UNIQUE,
//     content_type TEXT NOT NULL DEFAULT 'image/webp',
//     uploaded_at TEXT NOT NULL
//   )
// `;

// const SCREENSHOT_INDEX_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
//   ON screenshot_index (employee_id, date_key)
// `;

// const TRACKER_EVENT_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS tracker_events (
//     id TEXT PRIMARY KEY,
//     employee_id TEXT NOT NULL,
//     employee_name TEXT,
//     event_type TEXT NOT NULL,
//     event_at TEXT NOT NULL,
//     date_key TEXT NOT NULL
//   )
// `;

// // Index so "uploaded after X" queries (used by local-sync) read only the NEW rows
// // instead of scanning the whole screenshot_index table.
// const SCREENSHOT_UPLOADED_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
//   ON screenshot_index (uploaded_at, id)
// `;

// // Without this index every "events for employee + date" query scans the WHOLE table.
// const TRACKER_EVENT_INDEX_SQL = `
//   CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
//   ON tracker_events (employee_id, date_key)
// `;

// // Cache table setup per warm Worker isolate; do not issue CREATE TABLE on every event.
// let trackerEventTableReady = false;

// // ======================================================
// // FEATURE 13 helpers: task-wise work tracking
// // ======================================================
// const TASK_NAME_MAX_LENGTH = 120;
// const TASK_STALE_MS = 90 * 1000; // no task heartbeat for 90s => interval ends at last heartbeat
// const TASK_IST_OFFSET_MS = 330 * 60 * 1000;

// function normalizeTaskName(value) {
//   return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, TASK_NAME_MAX_LENGTH);
// }

// // [startMs, endMs) of an IST calendar day, or null when dateKey is invalid.
// function istDayBounds(dateKey) {
//   if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) return null;
//   const startUtc = Date.parse(`${dateKey}T00:00:00.000Z`);
//   if (!Number.isFinite(startUtc)) return null;
//   const start = startUtc - TASK_IST_OFFSET_MS;
//   return [start, start + 24 * 60 * 60 * 1000];
// }

// let taskTablesReady = false;
// async function ensureTaskTables(env) {
//   if (taskTablesReady) return;
//   await env.DB.batch([
//     env.DB.prepare(`CREATE TABLE IF NOT EXISTS task_intervals (
//       id TEXT PRIMARY KEY,
//       employee_id TEXT NOT NULL,
//       task_name TEXT NOT NULL,
//       started_at TEXT NOT NULL,
//       last_seen_at TEXT NOT NULL,
//       ended_at TEXT
//     )`),
//     env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_task_intervals_employee_start ON task_intervals (employee_id, started_at)'),
//     // Guarantees at most ONE open interval per employee => overlapping time is impossible.
//     env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_task_intervals_one_open ON task_intervals (employee_id) WHERE ended_at IS NULL'),
//     env.DB.prepare(`CREATE TABLE IF NOT EXISTS screenshot_tasks (
//       employee_id TEXT NOT NULL,
//       date_key TEXT NOT NULL,
//       screenshot_key TEXT NOT NULL,
//       task_name TEXT NOT NULL,
//       PRIMARY KEY (employee_id, date_key, screenshot_key)
//     )`),
//   ]);
//   taskTablesReady = true;
// }

// // FEATURE 14: current timer session state per employee (compare-and-swap target).
// const TIMER_EVENT_DUPLICATE_WINDOW_MS = 2000;
// let timerEventStateReady = false;
// async function ensureTimerEventState(env) {
//   if (timerEventStateReady) return;
//   await env.DB.prepare(`CREATE TABLE IF NOT EXISTS timer_event_state (
//     employee_id TEXT PRIMARY KEY,
//     session_id TEXT NOT NULL DEFAULT '',
//     state TEXT NOT NULL DEFAULT 'stopped',
//     date_key TEXT NOT NULL DEFAULT '',
//     last_event_type TEXT NOT NULL DEFAULT '',
//     last_event_at TEXT NOT NULL DEFAULT ''
//   )`).run();
//   timerEventStateReady = true;
// }

// async function ensureTrackerEventTable(env) {
//   if (trackerEventTableReady) return;
//   await env.DB.prepare(TRACKER_EVENT_TABLE_SQL).run();
//   await env.DB.prepare(TRACKER_EVENT_INDEX_SQL).run();
//   trackerEventTableReady = true;
// }

// function safeFileName(
//   value,
//   fallback = `Screen_${Date.now()}.webp`
// ) {
//   const clean = String(value || '')
//     .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
//     .trim();

//   return clean || fallback;
// }

// function screenshotPrefix(
//   employeeId,
//   dateKey = ''
// ) {
//   return `shot:${employeeId}:${dateKey}`;
// }


// const INDIA_TIME_ZONE = 'Asia/Kolkata';
// const TRACKING_START_MINUTES = 8 * 60 + 30;
// const TRACKING_END_MINUTES = 20 * 60 + 30;

// function isScreenshotUploadWindowOpen(date = new Date()) {
//   const parts = new Intl.DateTimeFormat('en-IN', {
//     timeZone: INDIA_TIME_ZONE,
//     hour: '2-digit',
//     minute: '2-digit',
//     hourCycle: 'h23',
//   }).formatToParts(date);

//   const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
//   const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
//   const minutes = hour * 60 + minute;

//   return minutes >= TRACKING_START_MINUTES && minutes <= TRACKING_END_MINUTES;
// }

// // Run the CREATE TABLE/INDEX statements only once per Worker instance.
// // Doing it for every screenshot burned 2 subrequests per file and made large
// // batches hit Cloudflare's subrequest limit.
// let screenshotIndexReady = false;

// // Hard cap per request so a batch can never exceed Worker memory/subrequest limits.
// const MAX_FILES_PER_BATCH_REQUEST = 12;

// // Changes whenever this file changes. Open /api/version to confirm which
// // Worker code is really live.
// const BUILD_ID = '2026-10-24-bundle-3-keep10d';

// const UPLOAD_ERRORS_TABLE_SQL = `
//   CREATE TABLE IF NOT EXISTS upload_errors (
//     id INTEGER PRIMARY KEY AUTOINCREMENT,
//     at TEXT NOT NULL,
//     employee_id TEXT,
//     message TEXT,
//     failed_count INTEGER,
//     uploaded_count INTEGER
//   )
// `;

// async function ensureScreenshotIndex(env) {
//   if (screenshotIndexReady) return;
//   await env.DB.prepare(SCREENSHOT_INDEX_TABLE_SQL).run();
//   await env.DB.prepare(SCREENSHOT_INDEX_INDEX_SQL).run();
//   await env.DB.prepare(SCREENSHOT_UPLOADED_INDEX_SQL).run();
//   await env.DB.prepare(UPLOAD_ERRORS_TABLE_SQL).run();

//   // Bundle columns: several screenshots of one upload batch share ONE KV
//   // object (1 KV write per batch instead of 1 per screenshot).
//   const info = await env.DB.prepare(`PRAGMA table_info(screenshot_index)`).all();
//   const columns = new Set((info.results || []).map((row) => row.name));
//   for (const [name, type] of [
//     ['bundle_key', 'TEXT'],
//     ['bundle_offset', 'INTEGER'],
//     ['bundle_length', 'INTEGER'],
//     ['purged_at', 'TEXT'],
//   ]) {
//     if (columns.has(name)) continue;
//     try {
//       await env.DB.prepare(`ALTER TABLE screenshot_index ADD COLUMN ${name} ${type}`).run();
//     } catch (error) {
//       if (!/duplicate column/i.test(String(error?.message || error))) throw error;
//     }
//   }

//   await env.DB.prepare(`
//     CREATE INDEX IF NOT EXISTS idx_screenshot_purge
//     ON screenshot_index (purged_at, date_key)
//   `).run();

//   screenshotIndexReady = true;
// }

// // ======================================================
// // CLEANUP: keeps Cloudflare KV from filling up.
// // Screenshots older than RETENTION_DAYS are removed from KV (the copies on the
// // admin PC D: drive stay forever). The index rows stay, so history/counts
// // still show; only the old image itself is gone from the cloud.
// // Runs from the cron trigger in wrangler.jsonc (night time, IST).
// // ======================================================

// const DEFAULT_RETENTION_DAYS = 10;
// const PURGE_KV_DELETES_PER_RUN = 100; // 8 runs/night = 800 < 1000 free deletes/day

// async function purgeOldScreenshots(env) {
//   await ensureScreenshotIndex(env);

//   const retentionDays = Math.max(
//     2,
//     Number(env.RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
//   );
//   const cutoffDate = new Date(
//     Date.now() + 5.5 * 60 * 60 * 1000 - retentionDays * 24 * 60 * 60 * 1000
//   ).toISOString().slice(0, 10);

//   const result = await env.DB
//     .prepare(`
//       SELECT id, storage_key, bundle_key
//       FROM screenshot_index
//       WHERE purged_at IS NULL AND date_key < ?
//       ORDER BY date_key ASC
//       LIMIT 1500
//     `)
//     .bind(cutoffDate)
//     .all();

//   const rows = result.results || [];
//   if (rows.length === 0) return { deleted: 0, rows: 0, cutoffDate };

//   // One KV object per bundle, or one per old single-file screenshot.
//   const keyToRowIds = new Map();
//   for (const row of rows) {
//     const kvKey = row.bundle_key || row.storage_key;
//     if (!keyToRowIds.has(kvKey)) {
//       if (keyToRowIds.size >= PURGE_KV_DELETES_PER_RUN) continue;
//       keyToRowIds.set(kvKey, []);
//     }
//     keyToRowIds.get(kvKey).push(row.id);
//   }

//   const purgedAt = new Date().toISOString();
//   const rowIds = [];
//   let deleted = 0;

//   for (const [kvKey, ids] of keyToRowIds) {
//     try {
//       await env.SCREENSHOTS.delete(kvKey);
//       deleted += 1;
//       rowIds.push(...ids);
//     } catch (error) {
//       console.error('Purge: KV delete failed (probably daily delete limit):', error);
//       break;
//     }
//   }

//   for (let i = 0; i < rowIds.length; i += 90) {
//     await env.DB.batch(
//       rowIds.slice(i, i + 90).map((id) =>
//         env.DB.prepare(`UPDATE screenshot_index SET purged_at = ? WHERE id = ?`)
//           .bind(purgedAt, id)
//       )
//     );
//   }

//   return { deleted, rows: rowIds.length, cutoffDate };
// }

// async function logUploadError(env, employeeIds, message, failedCount, uploadedCount) {
//   try {
//     await env.DB.prepare(`
//       INSERT INTO upload_errors (at, employee_id, message, failed_count, uploaded_count)
//       VALUES (?, ?, ?, ?, ?)
//     `).bind(
//       new Date().toISOString(),
//       [...new Set(employeeIds)].join(',').slice(0, 200),
//       String(message || '').slice(0, 400),
//       failedCount,
//       uploadedCount
//     ).run();
//     // Keep the table small.
//     await env.DB.prepare(`DELETE FROM upload_errors WHERE at < ?`)
//       .bind(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
//       .run();
//   } catch (error) {
//     console.error('Could not log upload error:', error);
//   }
// }

// // Stores all screenshots of one upload batch as ONE KV object and indexes
// // every screenshot in D1 with its byte range inside that object.
// async function storeScreenshotBundle(env, entries) {
//   await ensureScreenshotIndex(env);

//   const uploadedAt = new Date().toISOString();
//   const prepared = [];
//   const buffers = [];
//   let totalBytes = 0;

//   for (const entry of entries) {
//     const buffer = await entry.file.arrayBuffer();
//     const dateKey = isDateKey(entry.requestedDateKey) ? entry.requestedDateKey : todayKey();
//     const fileName = safeFileName(entry.requestedFileName || entry.file.name, `Screen_${Date.now()}.webp`);
//     const storageKey = `shot:${entry.employee.id}:${dateKey}:${Date.now()}:${crypto.randomUUID()}:${fileName}`;

//     prepared.push({
//       employee: entry.employee,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType: entry.file.type || 'image/webp',
//       offset: totalBytes,
//       length: buffer.byteLength,
//     });
//     buffers.push(buffer);
//     totalBytes += buffer.byteLength;
//   }

//   const bundle = new Uint8Array(totalBytes);
//   let position = 0;
//   for (const buffer of buffers) {
//     bundle.set(new Uint8Array(buffer), position);
//     position += buffer.byteLength;
//   }

//   const bundleKey = `bundle:${Date.now()}:${crypto.randomUUID()}`;
// await env.SCREENSHOTS.put(bundleKey, bundle, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: { bundle: true, count: prepared.length, uploadedAt },
// });

//   try {
//     await env.DB.batch(
//       prepared.map((item) =>
//         env.DB.prepare(`
//           INSERT INTO screenshot_index (
//             id, employee_id, employee_name, email, date_key,
//             file_name, storage_key, content_type, uploaded_at,
//             bundle_key, bundle_offset, bundle_length
//           )
//           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//           ON CONFLICT(storage_key) DO NOTHING
//         `).bind(
//           item.storageKey,
//           item.employee.id,
//           item.employee.name,
//           item.employee.email,
//           item.dateKey,
//           item.fileName,
//           item.storageKey,
//           item.contentType,
//           uploadedAt,
//           bundleKey,
//           item.offset,
//           item.length
//         )
//       )
//     );
//   } catch (error) {
//     await env.SCREENSHOTS.delete(bundleKey).catch(() => {});
//     throw error;
//   }
// }

// async function storeScreenshot(env, employee, file, requestedFileName, requestedDateKey, origin) {
//   await ensureScreenshotIndex(env);
//   const dateKey = isDateKey(requestedDateKey) ? requestedDateKey : todayKey();
//   const fileName = safeFileName(requestedFileName || file.name, `Screen_${Date.now()}.webp`);
//   const uniqueId = crypto.randomUUID();
//   const storageKey = `shot:${employee.id}:${dateKey}:${Date.now()}:${uniqueId}:${fileName}`;
//   const arrayBuffer = await file.arrayBuffer();
//   const uploadedAt = new Date().toISOString();
//   const contentType = file.type || 'image/webp';

//   await env.SCREENSHOTS.put(storageKey, arrayBuffer, {
//   expirationTtl: 15 * 24 * 60 * 60,
//   metadata: {
//     fileName,
//     employeeId: employee.id,
//     employeeName: employee.name,
//     email: employee.email,
//     dateKey,
//     contentType,
//     uploadedAt,
//   },
// });

//   try {
//     await env.DB.prepare(`
//       INSERT INTO screenshot_index (
//         id, employee_id, employee_name, email, date_key,
//         file_name, storage_key, content_type, uploaded_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(storage_key)
//       DO UPDATE SET
//         employee_id = excluded.employee_id,
//         employee_name = excluded.employee_name,
//         email = excluded.email,
//         date_key = excluded.date_key,
//         file_name = excluded.file_name,
//         content_type = excluded.content_type,
//         uploaded_at = excluded.uploaded_at
//     `).bind(
//       storageKey,
//       employee.id,
//       employee.name,
//       employee.email,
//       dateKey,
//       fileName,
//       storageKey,
//       contentType,
//       uploadedAt
//     ).run();
//   } catch (error) {
//     await env.SCREENSHOTS.delete(storageKey);
//     throw error;
//   }

//   return {
//     fileId: storageKey,
//     fileName,
//     filePath: storageKey,
//     employeeId: employee.id,
//     firstName: employee.first_name || '',
//     lastName: employee.last_name || '',
//     employeeName: employee.name,
//     email: employee.email,
//     monthFolder: dateKey.slice(0, 7),
//     dateKey,
//     localUrl: `${origin}/api/screenshot-file?key=${encodeURIComponent(storageKey)}`,
//   };
// }


// // ====================================================
// // SCREENSHOT COUNT - D1
// // ====================================================

// async function countScreenshots(
//   env,
//   employeeId,
//   dateKey
// ) {
//   const row = await env.DB
//     .prepare(`
//       SELECT COUNT(*) AS total
//       FROM screenshot_index
//       WHERE employee_id = ?
//         AND date_key = ?
//     `)
//     .bind(
//       employeeId,
//       dateKey
//     )
//     .first();

//   return Number(
//     row?.total || 0
//   );
// }


// // ====================================================
// // GET SCREENSHOT KEYS FOR EMPLOYEE - D1
// // Used when deleting an employee.
// // No KV list() call.
// // ====================================================

// async function listAllScreenshotKeys(
//   env,
//   employeeId
// ) {
//   const result = await env.DB
//     .prepare(`
//       SELECT storage_key AS name
//       FROM screenshot_index
//       WHERE employee_id = ?
//       ORDER BY uploaded_at DESC
//     `)
//     .bind(
//       employeeId
//     )
//     .all();

//   return (
//     result.results ||
//     []
//   );
// }


// // ====================================================
// // API
// // ====================================================

// async function handleApi(
//   request,
//   env
// ) {
//   const url =
//     new URL(
//       request.url
//     );

//   const pathname =
//     url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

//   const method =
//     request.method;


//   // ====================================================
//   // OPTIONS / CORS
//   // ====================================================

//   if (
//     method ===
//     'OPTIONS'
//   ) {
//     return new Response(
//       null,
//       {
//         status: 204,

//         headers: {
//           'Access-Control-Allow-Origin':
//             '*',

//           'Access-Control-Allow-Headers':
//             'Content-Type, Authorization, ngrok-skip-browser-warning',

//           'Access-Control-Allow-Methods':
//             'GET, POST, PUT, PATCH, DELETE, OPTIONS',
//         },
//       }
//     );
//   }



//   // ====================================================
//   // FORGOTTEN TIME (D1) - routes live in ./forgotten-time.js
//   // ====================================================

//   {
//     const forgottenResponse = await handleForgottenTime(request, env, url);

//     if (forgottenResponse) {
//       return forgottenResponse;
//     }
//   }

//   {
//     const broadcastResponse = await handleBroadcast(request, env, url);

//     if (broadcastResponse) {
//       return broadcastResponse;
//     }
//   }

//   // ====================================================
//   // HEALTH
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/health'
//   ) {
//     return json({
//       success: true,

//       ok: true,

//       storage:
//         'Cloudflare D1',

//       screenshotStorageMode:
//         env.SCREENSHOTS
//           ? 'Cloudflare KV'
//           : 'disabled',

//       screenshotUploadEnabled:
//         Boolean(
//           env.SCREENSHOTS
//         ),

//       database:
//         'workmonitor-db',

//       serverTime:
//         new Date()
//           .toISOString(),
//     });
//   }


//   // ====================================================
//   // EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           ORDER BY created_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       employees:
//         result.results.map(
//           employeeToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // REQUEST SIGNUP
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/request-signup'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );

//     const firstName =
//       String(
//         body.firstName ||
//         ''
//       ).trim();

//     const lastName =
//       String(
//         body.lastName ||
//         ''
//       ).trim();

//     const name =
//       getFullName(
//         firstName,
//         lastName,
//         body.name
//       );

//     const email =
//       normalizeEmail(
//         body.email
//       );

//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !name ||
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'First name, last name, email and password are required.',
//         },
//         400
//       );
//     }


//     const active =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (active) {
//       return json(
//         {
//           success: false,

//           error:
//             'An active employee account already exists with this email.',
//         },
//         409
//       );
//     }


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (pending) {
//       return json(
//         {
//           success: false,

//           pending: true,

//           error:
//             'Your signup request is already waiting for administrator approval.',
//         },
//         409
//       );
//     }


//     const id =
//       body.id ||
//       `pending-${Date.now()}`;

//     const requestedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO pending_signups (
//           id,
//           first_name,
//           last_name,
//           name,
//           email,
//           password,
//           requested_at,
//           status
//         )
//         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
//       `)
//       .bind(
//         id,
//         firstName,
//         lastName,
//         name,
//         email,
//         password,
//         requestedAt
//       )
//       .run();


//     return json(
//       {
//         success: true,

//         pending: true,

//         signup: {
//           id,
//           firstName,
//           lastName,
//           name,
//           email,
//           requestedAt,

//           timestamp:
//             requestedAt,

//           status:
//             'pending',
//         },

//         message:
//           'Signup request sent. Please wait for administrator approval.',
//       },
//       202
//     );
//   }


//   // ====================================================
//   // PENDING EMPLOYEES
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/pending-employees'
//   ) {
//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           ORDER BY requested_at DESC
//         `)
//         .all();

//     return json({
//       success: true,

//       pending:
//         result.results.map(
//           pendingToPublic
//         ),
//     });
//   }


//   // ====================================================
//   // APPROVE EMPLOYEE
//   // ====================================================

//   const approveMatch =
//     pathname.match(
//       /^\/api\/approve-employee\/([^/]+)$/
//     );


//   if (
//     method === 'POST' &&
//     approveMatch
//   ) {
//     const pendingId =
//       decodeURIComponent(
//         approveMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM pending_signups
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           pendingId
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE email = ?
//           LIMIT 1
//         `)
//         .bind(
//           pending.email
//         )
//         .first();


//     if (existing) {
//       await env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         )
//         .run();


//       return json(
//         {
//           success: false,

//           error:
//             'Employee is already active.',
//         },
//         409
//       );
//     }


//     const employeeId =
//       `emp-${Date.now()}-${crypto
//         .randomUUID()
//         .slice(
//           0,
//           6
//         )}`;


//     const now =
//       new Date()
//         .toISOString();


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           INSERT INTO employees (
//             id,
//             first_name,
//             last_name,
//             name,
//             email,
//             password,
//             role,
//             approved,
//             created_at,
//             approved_at
//           )
//           VALUES (?, ?, ?, ?, ?, ?, 'employee', 1, ?, ?)
//         `)
//         .bind(
//           employeeId,
//           pending.first_name ||
//             '',
//           pending.last_name ||
//             '',
//           pending.name,
//           pending.email,
//           pending.password,
//           now,
//           now
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           pendingId
//         ),
//     ]);


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // REJECT EMPLOYEE
//   // ====================================================

//   const rejectMatch =
//     pathname.match(
//       /^\/api\/reject-employee\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     rejectMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         rejectMatch[1]
//       );


//     const pending =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM pending_signups
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!pending) {
//       return json(
//         {
//           success: false,

//           error:
//             'Pending signup not found.',
//         },
//         404
//       );
//     }


//     await env.DB
//       .prepare(`
//         DELETE FROM pending_signups
//         WHERE id = ?
//       `)
//       .bind(
//         id
//       )
//       .run();


//     return json({
//       success: true,
//     });
//   }


//   // ====================================================
//   // DIRECT REGISTRATION DISABLED
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/register-employee'
//   ) {
//     return json(
//       {
//         success: false,

//         error:
//           'Direct registration is disabled. Use /api/request-signup.',
//       },
//       410
//     );
//   }


//   // ====================================================
//   // LOGIN BOOTSTRAP DATA
//   // ====================================================

//   async function getCaptureSettingsRow() {
//     const row = await env.DB
//       .prepare(`
//         SELECT *
//         FROM capture_settings
//         WHERE id = 1
//       `)
//       .first();

//     return {
//       captureMode: row?.capture_mode || 'random_count_window',
//       captureWindowSeconds: Number(row?.capture_window_seconds || 600),
//       screenshotsPerWindow: Number(row?.screenshots_per_window || 5),
//       presetId: row?.preset_id || '10m-5',
//       lockIntervalForEmployees: Boolean(row?.lock_interval_for_employees ?? 1),
//       captureIntervalSeconds: Number(row?.capture_window_seconds || 600),
//       autoCaptureIntervalMinutes: Math.max(1, Math.round(Number(row?.capture_window_seconds || 600) / 60)),
//       allowedIntervals: [10, 60, 120, 300, 600, 900],
//       updatedAt: row?.updated_at || null,
//     };
//   }

//   // ====================================================
//   // ADMIN LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-admin'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const admin =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM admins
//           WHERE email = ?
//             AND active = 1
//           LIMIT 1
//         `)
//         .bind(
//           email
//         )
//         .first();


//     if (!admin) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const encoder =
//       new TextEncoder();


//     const passwordKey =
//       await crypto.subtle.importKey(
//         'raw',

//         encoder.encode(
//           password
//         ),

//         {
//           name:
//             'PBKDF2',
//         },

//         false,

//         [
//           'deriveBits',
//         ]
//       );


//     const saltBytes =
//       encoder.encode(
//         String(
//           admin.password_salt
//         )
//       );


//     const derivedBits =
//       await crypto.subtle.deriveBits(
//         {
//           name:
//             'PBKDF2',

//           hash:
//             'SHA-256',

//           salt:
//             saltBytes,

//           iterations:
//             Number(
//               admin.iterations ||
//               100000
//             ),
//         },

//         passwordKey,

//         256
//       );


//     const derivedHash =
//       Array.from(
//         new Uint8Array(
//           derivedBits
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     if (
//       derivedHash !==
//       String(
//         admin.password_hash
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Invalid admin email or password.',
//         },
//         401
//       );
//     }


//     const now =
//       new Date()
//         .toISOString();


//     // ----------------------------------------------------
//     // Update last login
//     // ----------------------------------------------------

//     await env.DB
//       .prepare(`
//         UPDATE admins
//         SET last_login_at = ?
//         WHERE id = ?
//       `)
//       .bind(
//         now,
//         admin.id
//       )
//       .run();


//     // ----------------------------------------------------
//     // Generate secure session token
//     // ----------------------------------------------------

//     const tokenBytes =
//       crypto.getRandomValues(
//         new Uint8Array(
//           32
//         )
//       );


//     const sessionToken =
//       Array.from(
//         tokenBytes
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const tokenHashBuffer =
//       await crypto.subtle.digest(
//         'SHA-256',

//         new TextEncoder()
//           .encode(
//             sessionToken
//           )
//       );


//     const tokenHash =
//       Array.from(
//         new Uint8Array(
//           tokenHashBuffer
//         )
//       )
//         .map(
//           (byte) =>
//             byte
//               .toString(16)
//               .padStart(
//                 2,
//                 '0'
//               )
//         )
//         .join('');


//     const expiresAt =
//       new Date(
//         Date.now() +
//         7 *
//           24 *
//           60 *
//           60 *
//           1000
//       )
//         .toISOString();


//     const sessionId =
//       `session-${crypto.randomUUID()}`;


//     // Remove expired sessions

//     await env.DB
//       .prepare(`
//         DELETE FROM admin_sessions
//         WHERE expires_at <= ?
//       `)
//       .bind(
//         now
//       )
//       .run();


//     // Save hashed session token

//     await env.DB
//       .prepare(`
//         INSERT INTO admin_sessions (
//           id,
//           admin_id,
//           token_hash,
//           created_at,
//           expires_at,
//           last_used_at
//         )
//         VALUES (?, ?, ?, ?, ?, ?)
//       `)
//       .bind(
//         sessionId,
//         admin.id,
//         tokenHash,
//         now,
//         expiresAt,
//         now
//       )
//       .run();


//     const [employeesResult, pendingResult, captureSettings] = await Promise.all([
//       env.DB.prepare(`SELECT * FROM employees WHERE approved = 1 ORDER BY created_at DESC`).all(),
//       env.DB.prepare(`SELECT * FROM pending_signups ORDER BY requested_at DESC`).all(),
//       getCaptureSettingsRow(),
//     ]);

//     const bootstrapSummary = [];
//     const bootstrapToday = todayKey();
//     const bootstrapMonth = monthKey();
//     for (const employee of employeesResult.results) {
//       const [todayRecord, monthResult, todayScreenshots] = await Promise.all([
//         env.DB.prepare(`SELECT total_seconds FROM tracker_time WHERE employee_id = ? AND date_key = ? LIMIT 1`).bind(employee.id, bootstrapToday).first(),
//         env.DB.prepare(`SELECT COALESCE(SUM(total_seconds), 0) AS total FROM tracker_time WHERE employee_id = ? AND date_key LIKE ?`).bind(employee.id, `${bootstrapMonth}%`).first(),
//         countScreenshots(env, employee.id, bootstrapToday),
//       ]);
//       bootstrapSummary.push({
//         employeeId: employee.id,
//         employeeName: employee.name,
//         firstName: employee.first_name || '',
//         lastName: employee.last_name || '',
//         email: employee.email,
//         today: bootstrapToday,
//         monthKey: bootstrapMonth,
//         todaySeconds: Number(todayRecord?.total_seconds || 0),
//         monthlySeconds: Number(monthResult?.total || 0),
//         todayScreenshots,
//       });
//     }

//     return json({
//       success: true,
//       token: sessionToken,
//       expiresAt,
//       admin: {
//         id: admin.id,
//         name: admin.name,
//         email: admin.email,
//         role: 'admin',
//         approved: true,
//         createdAt: admin.created_at,
//         lastActive: now,
//       },
//       bootstrap: {
//         employees: employeesResult.results.map(employeeToPublic),
//         pending: pendingResult.results.map(pendingToPublic),
//         captureSettings,
//         summary: bootstrapSummary,
//       },
//     });
//   }


//   // ====================================================
//   // EMPLOYEE LOGIN
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/login-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const email =
//       normalizeEmail(
//         body.email
//       );


//     const password =
//       String(
//         body.password ||
//         ''
//       );


//     if (
//       !email ||
//       !password
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Email and password are required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE email = ?
//             AND password = ?
//             AND approved = 1
//           LIMIT 1
//         `)
//         .bind(
//           email,
//           password
//         )
//         .first();


//     if (!employee) {
//       const pending =
//         await env.DB
//           .prepare(`
//             SELECT id
//             FROM pending_signups
//             WHERE email = ?
//             LIMIT 1
//           `)
//           .bind(
//             email
//           )
//           .first();


//       if (pending) {
//         return json(
//           {
//             success: false,

//             pending: true,

//             error:
//               'Your account is waiting for administrator approval.',
//           },
//           403
//         );
//       }


//       return json(
//         {
//           success: false,

//           error:
//             'Invalid email or password.',
//         },
//         401
//       );
//     }


//     const captureSettings = await getCaptureSettingsRow();

//     return json({
//       success: true,
//       employee: employeeToPublic(employee),
//       bootstrap: {
//         captureSettings,
//       },
//     });
//   }


//   // ====================================================
//   // DELETE EMPLOYEE
//   // ====================================================

//   const employeeDeleteMatch =
//     pathname.match(
//       /^\/api\/employees\/([^/]+)$/
//     );


//   if (
//     method === 'DELETE' &&
//     employeeDeleteMatch
//   ) {
//     const id =
//       decodeURIComponent(
//         employeeDeleteMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT id
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     if (
//       env.SCREENSHOTS
//     ) {
//       const keys =
//         await listAllScreenshotKeys(
//           env,
//           id
//         );


//       for (
//         const item of
//         keys
//       ) {
//         await env.SCREENSHOTS.delete(
//           item.name
//         );
//       }
//     }


//     await env.DB.batch([
//       env.DB
//         .prepare(`
//           DELETE FROM screenshot_index
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM tracker_time
//           WHERE employee_id = ?
//         `)
//         .bind(
//           id
//         ),

//       env.DB
//         .prepare(`
//           DELETE FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           id
//         ),
//     ]);


//     return json({
//       success: true,

//       message:
//         'Employee account removed.',
//     });
//   }


//   // ====================================================
//   // PROVISION EMPLOYEE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/provision-employee'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     return json({
//       success: true,

//       employeeId:
//         employee.id,

//       firstName:
//         employee.first_name ||
//         '',

//       lastName:
//         employee.last_name ||
//         '',

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       dateKey:
//         body.dateKey ||
//         todayKey(),

//       folderPath:
//         null,
//     });
//   }


//   // ====================================================
//   // LIVE TIMER STATUS (Cloudflare D1)
//   if (method === 'POST' && pathname === '/api/tracker-status') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const status = String(body.status || '').toLowerCase();
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);

//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const updatedAt = new Date().toISOString();
//     await env.DB.prepare("INSERT INTO tracker_status (employee_id, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at").bind(employeeId, status, updatedAt).run();
//     return json({ success: true, employeeId, status, updatedAt });
//   }

//   if (method === 'GET' && pathname === '/api/admin/tracker-status') {
//     await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
//     const result = await env.DB.prepare("SELECT employee_id, status, updated_at FROM tracker_status").all();
//     const now = Date.now();
//     const statuses = {};
//     for (const row of (result.results || [])) {
//       let status = row.status;
//       if (status !== 'stopped' && now - new Date(row.updated_at).getTime() > 90000) status = 'stopped';
//       statuses[row.employee_id] = { status, updatedAt: row.updated_at };
//     }
//     return json({ success: true, statuses });
//   }
//   // FEATURE 14: Admin - timer events of one employee on one IST date, oldest first.
//   {
//     const trackerEventsMatch = pathname.match(/^\/api\/admin\/tracker-events\/([^/]+)\/([^/]+)$/);
//     if (method === 'GET' && trackerEventsMatch) {
//       const employeeId = decodeURIComponent(trackerEventsMatch[1]);
//       const dateKey = decodeURIComponent(trackerEventsMatch[2]);
//       if (!isDateKey(dateKey)) return json({ success: false, error: 'Invalid date.' }, 400);

//       await ensureTrackerEventTable(env);
//       const result = await env.DB.prepare(`
//         SELECT id, event_type, event_at, date_key FROM tracker_events
//         WHERE employee_id = ? AND date_key = ?
//         ORDER BY event_at ASC, id ASC
//       `).bind(employeeId, dateKey).all();

//       return json({
//         success: true,
//         employeeId,
//         dateKey,
//         events: (result.results || []).map((r) => ({
//           id: r.id,
//           eventType: r.event_type,
//           eventAt: r.event_at,
//           dateKey: r.date_key,
//         })),
//       });
//     }
//   }

//   // ====================================================
//   // FEATURE 13: DAILY TASK-WISE WORK TRACKING (Cloudflare D1)
//   // Additive only: new tables, new endpoints. Existing timer/screenshot code untouched.
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/task/sync') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const status = String(body.status || '').toLowerCase();
//     const taskName = normalizeTaskName(body.taskName);

//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);
//     if (String(body.taskName ?? '').trim().length > TASK_NAME_MAX_LENGTH * 2) return json({ success: false, error: 'Task name is too long.' }, 400);

//     const employee = await env.DB.prepare('SELECT id FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first();
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

//     await ensureTaskTables(env);

//     const nowMs = Date.now();
//     const nowIso = new Date(nowMs).toISOString();
//     const wantOpen = status === 'active' && taskName !== '';
//     const wantKey = taskName.toLowerCase();

//     const openRows = (await env.DB.prepare(
//       'SELECT id, task_name, started_at, last_seen_at FROM task_intervals WHERE employee_id = ? AND ended_at IS NULL'
//     ).bind(employeeId).all()).results || [];

//     const statements = [];
//     let keptOpenName = null;

//     for (const row of openRows) {
//       const lastSeen = Date.parse(row.last_seen_at || row.started_at);
//       const stale = nowMs - lastSeen > TASK_STALE_MS;
//       if (wantOpen && !stale && keptOpenName === null && String(row.task_name).toLowerCase() === wantKey) {
//         statements.push(env.DB.prepare('UPDATE task_intervals SET last_seen_at = ? WHERE id = ?').bind(nowIso, row.id));
//         keptOpenName = row.task_name;
//       } else {
//         const endMs = Math.max(Date.parse(row.started_at), stale ? lastSeen : nowMs);
//         statements.push(env.DB.prepare('UPDATE task_intervals SET ended_at = ? WHERE id = ?').bind(new Date(endMs).toISOString(), row.id));
//       }
//     }

//     if (wantOpen && keptOpenName === null) {
//       statements.push(env.DB.prepare(
//         'INSERT INTO task_intervals (id, employee_id, task_name, started_at, last_seen_at, ended_at) VALUES (?, ?, ?, ?, ?, NULL)'
//       ).bind(crypto.randomUUID(), employeeId, taskName, nowIso, nowIso));
//       keptOpenName = taskName;
//     }

//     if (statements.length) {
//       try {
//         await env.DB.batch(statements); // one transaction: close old + open new, no overlap
//       } catch (error) {
//         // A concurrent request already opened an interval (unique open-interval index): safe to ignore.
//         console.warn('task sync conflict:', error && error.message);
//       }
//     }

//     return json({ success: true, employeeId, status, activeTask: keptOpenName });
//   }

//   {
//     const taskSummaryMatch = pathname.match(/^\/api\/admin\/task-summary\/([^/]+)\/([^/]+)$/);
//     if (method === 'GET' && taskSummaryMatch) {
//       const employeeId = decodeURIComponent(taskSummaryMatch[1]);
//       const dateKey = decodeURIComponent(taskSummaryMatch[2]);
//       const bounds = istDayBounds(dateKey);
//       if (!bounds) return json({ success: false, error: 'Invalid date.' }, 400);

//       await ensureTaskTables(env);
//       await ensureActivitySnapshotSchema(env);

//       const [dayStart, dayEnd] = bounds;
//       const nowMs = Date.now();
//       const groups = new Map();
//       const group = (name) => {
//         const key = normalizeTaskName(name).toLowerCase();
//         if (!groups.has(key)) groups.set(key, { taskName: normalizeTaskName(name), ms: 0, screenshots: 0 });
//         return groups.get(key);
//       };

//       const intervals = (await env.DB.prepare(`
//         SELECT task_name, started_at, last_seen_at, ended_at FROM task_intervals
//         WHERE employee_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at > ?)
//       `).bind(employeeId, new Date(dayEnd).toISOString(), new Date(dayStart).toISOString()).all()).results || [];

//       for (const row of intervals) {
//         const startMs = Date.parse(row.started_at);
//         let endMs;
//         if (row.ended_at) {
//           endMs = Date.parse(row.ended_at);
//         } else {
//           const lastSeen = Date.parse(row.last_seen_at || row.started_at);
//           endMs = Math.max(startMs, nowMs - lastSeen > TASK_STALE_MS ? lastSeen : nowMs);
//         }
//         const from = Math.max(startMs, dayStart);
//         const to = Math.min(endMs, dayEnd);
//         if (Number.isFinite(from) && Number.isFinite(to) && to > from) group(row.task_name).ms += to - from;
//       }

//       const tagged = (await env.DB.prepare(
//         'SELECT task_name, COUNT(*) AS c FROM screenshot_tasks WHERE employee_id = ? AND date_key = ? GROUP BY task_name'
//       ).bind(employeeId, dateKey).all()).results || [];
//       let taggedTotal = 0;
//       for (const row of tagged) {
//         group(row.task_name).screenshots += Number(row.c) || 0;
//         taggedTotal += Number(row.c) || 0;
//       }

//       const totalRow = await env.DB.prepare(
//         'SELECT COUNT(*) AS c FROM activity_snapshots WHERE employee_id = ? AND date_key = ?'
//       ).bind(employeeId, dateKey).first();
//       const unassignedScreenshots = Math.max(0, (Number(totalRow?.c) || 0) - taggedTotal);

//       const tasks = Array.from(groups.values())
//         .map((g) => ({ taskName: g.taskName, seconds: Math.round(g.ms / 1000), screenshots: g.screenshots }))
//         .sort((a, b) => b.seconds - a.seconds || a.taskName.localeCompare(b.taskName));

//       return json({
//         success: true,
//         employeeId,
//         dateKey,
//         tasks,
//         unassignedScreenshots,
//         totalTaskSeconds: tasks.reduce((sum, t) => sum + t.seconds, 0),
//       });
//     }
//   }

//   // TRACKER START / PAUSE / RESUME / STOP EVENT
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/tracker-event') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '');
//     const eventType = String(body.eventType || '').toLowerCase();
//     const allowedEvents = new Set(['start', 'pause', 'resume', 'stop']);
//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!allowedEvents.has(eventType)) return json({ success: false, error: 'Invalid eventType.' }, 400);

//     const employee = await env.DB.prepare(
//       'SELECT id, name FROM employees WHERE id = ? LIMIT 1'
//     ).bind(employeeId).first();
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

//     // FEATURE 14: clients that send a sessionId get validated, duplicate-free events.
//     // (Requests without sessionId keep the original behaviour below.)
//     const timerSessionId = String(body.sessionId || '').trim().slice(0, 80);
//     if (timerSessionId) {
//       await ensureTrackerEventTable(env);
//       await ensureTimerEventState(env);

//       const nowMs = Date.now();
//       const nowIso = new Date(nowMs).toISOString();
//       const todayKey = indiaDateKey(new Date(nowMs));

//       await env.DB.prepare(
//         "INSERT OR IGNORE INTO timer_event_state (employee_id, session_id, state, date_key, last_event_type, last_event_at) VALUES (?, '', 'stopped', '', '', '')"
//       ).bind(employeeId).run();
//       const row = await env.DB.prepare(
//         'SELECT session_id, state, date_key, last_event_type, last_event_at FROM timer_event_state WHERE employee_id = ?'
//       ).bind(employeeId).first();

//       const sameSession = row.session_id === timerSessionId;
//       const sameDay = row.date_key === todayKey;
//       let finalType = null;
//       let reason = '';

//       if (eventType === 'start') {
//         if (row.state === 'stopped' || !sameSession || !sameDay) finalType = 'start';
//         else if (row.state === 'paused') finalType = 'resume';
//         else reason = 'already running';
//       } else if (eventType === 'pause') {
//         if (row.state === 'running' && sameSession) finalType = 'pause';
//         else reason = row.state === 'paused' ? 'already paused' : 'not running';
//       } else if (eventType === 'resume') {
//         if (row.state === 'paused' && sameSession) finalType = 'resume';
//         else reason = row.state === 'running' ? 'already running' : 'not paused';
//       } else if (eventType === 'stop') {
//         if (row.state !== 'stopped' && sameSession) finalType = 'stop';
//         else reason = 'already stopped';
//       }

//       if (
//         finalType &&
//         row.last_event_type === finalType &&
//         row.last_event_at &&
//         nowMs - Date.parse(row.last_event_at) < TIMER_EVENT_DUPLICATE_WINDOW_MS
//       ) {
//         finalType = null;
//         reason = 'duplicate';
//       }

//       if (!finalType) return json({ success: true, recorded: false, reason });

//       const newState = finalType === 'pause' ? 'paused' : finalType === 'stop' ? 'stopped' : 'running';
//       const eventId = crypto.randomUUID();

//       // Atomic compare-and-swap: only one of several simultaneous identical
//       // requests can change the state row, and only that one inserts the event.
//       const results = await env.DB.batch([
//         env.DB.prepare(`
//           UPDATE timer_event_state
//           SET session_id = ?, state = ?, date_key = ?, last_event_type = ?, last_event_at = ?
//           WHERE employee_id = ? AND state = ? AND session_id = ? AND last_event_at = ?
//         `).bind(timerSessionId, newState, todayKey, finalType, nowIso, employeeId, row.state, row.session_id, row.last_event_at),
//         env.DB.prepare(`
//           INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
//           SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0
//         `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', finalType, nowIso, todayKey),
//       ]);

//       const recorded = Number(results?.[1]?.meta?.changes) > 0;
//       if (!recorded) return json({ success: true, recorded: false, reason: 'duplicate' });
//       return json({
//         success: true,
//         recorded: true,
//         event: { id: eventId, employeeId, eventType: finalType, eventAt: nowIso, dateKey: todayKey },
//       });
//     }

//     await ensureTrackerEventTable(env);
//     const eventAt = new Date().toISOString();
//     const dateKey = indiaDateKey(new Date(eventAt));
//     const eventId = crypto.randomUUID();
//     await env.DB.prepare(`
//       INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
//       VALUES (?, ?, ?, ?, ?, ?)
//     `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', eventType, eventAt, dateKey).run();
//     return json({ success: true, event: { id: eventId, employeeId, eventType, eventAt, dateKey } });
//   }

//   // ====================================================
//   // TRACKER SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/tracker-time'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     const employeeId =
//       String(
//         body.employeeId ||
//         ''
//       );


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     const dateKey =
//       isDateKey(
//         body.dateKey
//       )
//         ? String(
//             body.dateKey
//           )
//         : todayKey();


//     const incoming =
//       Math.max(
//         0,

//         Math.floor(
//           Number(
//             body.totalSeconds
//           ) ||
//           0
//         )
//       );


//     const existing =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds, updated_at
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();

//     const existingSeconds = Math.max(
//       0,
//       Math.floor(Number(existing?.total_seconds) || 0)
//     );

//     // Reject stale browser tabs that try to restore a previous day's much
//     // larger total after an administrator corrects today's D1 record. A valid
//     // running tracker can only advance by elapsed wall-clock time, with a
//     // five-minute allowance for timer/network drift.
//     if (existing && incoming > existingSeconds) {
//       const lastUpdatedMs = Date.parse(String(existing.updated_at || ''));
//       const elapsedSeconds = Number.isFinite(lastUpdatedMs)
//         ? Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000))
//         : 0;
//       const maxPlausibleSeconds = existingSeconds + elapsedSeconds + 300;

//       if (incoming > maxPlausibleSeconds) {
//         return json({
//           success: true,
//           ignoredStaleUpdate: true,
//           employeeId,
//           dateKey,
//           totalSeconds: existingSeconds,
//           warning: 'Ignored a stale tracker total; central daily total remains authoritative.',
//         });
//       }
//     }

//     // Totals are monotonic for a given IST day. Corrections are made in D1;
//     // after that correction, implausibly high stale client values are rejected
//     // by the guard above instead of being merged back into the database.
//     const finalSeconds = Math.max(existingSeconds, incoming);


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO tracker_time (
//           employee_id,
//           date_key,
//           employee_name,
//           total_seconds,
//           updated_at
//         )
//         VALUES (?, ?, ?, ?, ?)
//         ON CONFLICT(employee_id, date_key)
//         DO UPDATE SET
//           employee_name = excluded.employee_name,
//           total_seconds = excluded.total_seconds,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         employeeId,
//         dateKey,
//         body.employeeName ||
//           'Employee',
//         finalSeconds,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         finalSeconds,
//     });
//   }


//   // ====================================================
//   // TRACKER BY DATE
//   // ====================================================

//   const trackerDateMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     trackerDateMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerDateMatch[1]
//       );


//     const dateKey =
//       trackerDateMatch[2];


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     return json({
//       success: true,

//       employeeId,

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       updatedAt:
//         record
//           ?.updated_at ||
//         null,
//     });
//   }


//   // ====================================================
//   // TRACKER HISTORY
//   // ====================================================

//   const trackerHistoryMatch =
//     pathname.match(
//       /^\/api\/tracker-time\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     trackerHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         trackerHistoryMatch[1]
//       );


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           updatedAt:
//             row.updated_at,
//         })
//       );


//     const totalSeconds =
//       records.reduce(
//         (
//           total,
//           record
//         ) =>
//           total +
//           record.totalSeconds,

//         0
//       );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         result.results[0]
//           ?.employee_name ||
//         '',

//       records,

//       totalSeconds,
//     });
//   }


//   // ====================================================
//   // MONTH TRACKER
//   // ====================================================

//   const monthMatch =
//     pathname.match(
//       /^\/api\/tracker-month\/([^/]+)\/(\d{4}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     monthMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         monthMatch[1]
//       );


//     const selectedMonth =
//       monthMatch[2];


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key LIKE ?
//           ORDER BY date_key
//         `)
//         .bind(
//           employeeId,
//           `${selectedMonth}%`
//         )
//         .all();


//     const records =
//       result.results.map(
//         (row) => ({
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),
//         })
//       );


//     return json({
//       success: true,

//       employeeId,

//       monthKey:
//         selectedMonth,

//       totalSeconds:
//         records.reduce(
//           (
//             total,
//             item
//           ) =>
//             total +
//             item.totalSeconds,

//           0
//         ),

//       records,
//     });
//   }



//   // ====================================================
//   // SCREENSHOT ACTIVITY SNAPSHOT SAVE / READ
//   // Counts only; never accepts or stores typed keyboard text.
//   // screenshotKey should be the stable screenshot fileName.
//   // ====================================================

//   if (method === 'POST' && pathname === '/api/activity-snapshot') {
//     const body = await parseBody(request);
//     const employeeId = String(body.employeeId || '').trim();
//     const dateKey = String(body.dateKey || '');
//     const screenshotKey = safeFileName(String(body.screenshotKey || body.fileName || ''), '');
//     const capturedAt = String(body.capturedAt || new Date().toISOString());
//     const employee = employeeId
//       ? await env.DB.prepare('SELECT id, name FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first()
//       : null;

//     if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
//     if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);
//     if (!isDateKey(dateKey)) return json({ success: false, error: 'Valid dateKey (YYYY-MM-DD) is required.' }, 400);
//     if (!screenshotKey) return json({ success: false, error: 'screenshotKey or fileName is required.' }, 400);
//     if (!Number.isFinite(Date.parse(capturedAt))) return json({ success: false, error: 'capturedAt must be a valid timestamp.' }, 400);

//     const toCount = (value) => {
//       const number = Number(value);
//       return Number.isFinite(number) ? Math.max(0, Math.min(1000000000, Math.floor(number))) : 0;
//     };
//     const mouseMoves = toCount(body.mouseMoves);
//     const mouseClicks = toCount(body.mouseClicks);
//     const keyPresses = toCount(body.keyPresses);
//     const activeSeconds = toCount(body.activeSeconds);
// const trackedSeconds = toCount(body.trackedSeconds);
//     const createdAt = new Date().toISOString();

//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     await env.DB.prepare(`
//       INSERT INTO activity_snapshots (
//        id, employee_id, employee_name, date_key, screenshot_key,
// captured_at, mouse_moves, mouse_clicks, key_presses,
// active_seconds, tracked_seconds, created_at
//       )
//       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
//       ON CONFLICT(employee_id, date_key, screenshot_key)
//       DO UPDATE SET
//         employee_name = excluded.employee_name,
//         captured_at = excluded.captured_at,
//         mouse_moves = excluded.mouse_moves,
// mouse_clicks = excluded.mouse_clicks,
// key_presses = excluded.key_presses,
// active_seconds = excluded.active_seconds,
// tracked_seconds = excluded.tracked_seconds
//     `).bind(
//       crypto.randomUUID(), employeeId, employee.name || 'Employee', dateKey,
//       screenshotKey, capturedAt, mouseMoves, mouseClicks, keyPresses, activeSeconds, trackedSeconds, createdAt
//     ).run();

//     // Feature 13: remember which task was active for this screenshot.
//     // Best-effort: a failure here must never break the snapshot save above.
//     const snapshotTask = normalizeTaskName(body.taskName);
//     if (snapshotTask) {
//       try {
//         await ensureTaskTables(env);
//         await env.DB.prepare(`
//           INSERT INTO screenshot_tasks (employee_id, date_key, screenshot_key, task_name)
//           VALUES (?, ?, ?, ?)
//           ON CONFLICT(employee_id, date_key, screenshot_key) DO UPDATE SET task_name = excluded.task_name
//         `).bind(employeeId, dateKey, screenshotKey, snapshotTask).run();
//       } catch (taskError) {
//         console.warn('screenshot task tag failed:', taskError && taskError.message);
//       }
//     }

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       screenshotKey,
//       capturedAt,
//       activityCounts: { mouseMoves, mouseClicks, keyPresses },
//     });
//   }

//   const activitySnapshotsMatch = pathname.match(
//     /^\/api\/activity-snapshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//   );

//   if (method === 'GET' && activitySnapshotsMatch) {
//     const employeeId = decodeURIComponent(activitySnapshotsMatch[1]);
//     const dateKey = activitySnapshotsMatch[2];
//     // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
//     await ensureActivitySnapshotSchema(env);
//     const result = await env.DB.prepare(`
//       SELECT screenshot_key AS screenshotKey, captured_at AS capturedAt,
//        mouse_moves AS mouseMoves, mouse_clicks AS mouseClicks,
//        key_presses AS keyPresses,
//        active_seconds AS activeSeconds,
//        tracked_seconds AS trackedSeconds
//       FROM activity_snapshots
//       WHERE employee_id = ? AND date_key = ?
//       ORDER BY captured_at DESC
//     `).bind(employeeId, dateKey).all();

//     return json({
//       success: true,
//       employeeId,
//       dateKey,
//       // snapshots: (result.results || []).map((row) => ({
//       //   ...row,
//       //   mouseMoves: Number(row.mouseMoves || 0),
//       //   mouseClicks: Number(row.mouseClicks || 0),
//       //   keyPresses: Number(row.keyPresses || 0),
//       // })),

// snapshots: (result.results || []).map((row) => {
//   const activeSeconds = Number(row.activeSeconds || 0);
//   const trackedSeconds = Number(row.trackedSeconds || 0);

//   const activityPercent = trackedSeconds > 0
//     ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
//     : 0;

//   return {
//     ...row,
//     mouseMoves: Number(row.mouseMoves || 0),
//     mouseClicks: Number(row.mouseClicks || 0),
//     keyPresses: Number(row.keyPresses || 0),
//     activeSeconds,
//     trackedSeconds,
//     activityPercent,
//   };
// }),

//     });
//   }

//   // ====================================================
//   // ACTIVITY HISTORY
//   // ====================================================

//   const activityHistoryMatch =
//     pathname.match(
//       /^\/api\/activity-history\/([^/]+)$/
//     );


//   if (
//     method === 'GET' &&
//     activityHistoryMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityHistoryMatch[1]
//       );


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const trackerResult =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//           ORDER BY date_key DESC
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     const byDate =
//       new Map();


//     for (
//       const row of
//       trackerResult.results
//     ) {
//       byDate.set(
//         row.date_key,
//         {
//           dateKey:
//             row.date_key,

//           totalSeconds:
//             Number(
//               row.total_seconds ||
//               0
//             ),

//           screenshotCount:
//             0,
//         }
//       );
//     }


//     // Screenshot count comes from D1.
//     // No KV list() call.

//     const screenshotCounts =
//       await env.DB
//         .prepare(`
//           SELECT
//             date_key,
//             COUNT(*) AS screenshot_count
//           FROM screenshot_index
//           WHERE employee_id = ?
//           GROUP BY date_key
//         `)
//         .bind(
//           employeeId
//         )
//         .all();


//     for (
//       const row of
//       screenshotCounts.results ||
//       []
//     ) {
//       const dateKey =
//         row.date_key;


//       if (
//         !isDateKey(
//           dateKey
//         )
//       ) {
//         continue;
//       }


//       if (
//         !byDate.has(
//           dateKey
//         )
//       ) {
//         byDate.set(
//           dateKey,
//           {
//             dateKey,

//             totalSeconds:
//               0,

//             screenshotCount:
//               0,
//           }
//         );
//       }


//       byDate.get(
//         dateKey
//       ).screenshotCount =
//         Number(
//           row.screenshot_count ||
//           0
//         );
//     }


//     // Merge admin-approved Forgotten Time (separate from actual tracked time).
//     const approvedByDate =
//       await getApprovedForgottenByDate(
//         env,
//         employeeId
//       );

//     for (const [dateKey, approved] of approvedByDate) {
//       if (!isDateKey(dateKey)) {
//         continue;
//       }

//       if (!byDate.has(dateKey)) {
//         byDate.set(dateKey, {
//           dateKey,
//           totalSeconds: 0,
//           screenshotCount: 0,
//         });
//       }
//     }

//     for (const record of byDate.values()) {
//       record.approvedSeconds =
//         approvedByDate.get(record.dateKey) || 0;
//     }

//     const records =
//       Array.from(
//         byDate.values()
//       )
//         .sort(
//           (
//             a,
//             b
//           ) =>
//             b.dateKey
//               .localeCompare(
//                 a.dateKey
//               )
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       records,
//     });
//   }


//   // ====================================================
//   // ACTIVITY FOR DATE
//   // ====================================================

//   const activityMatch =
//     pathname.match(
//       /^\/api\/activity\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     activityMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         activityMatch[1]
//       );


//     const dateKey =
//       activityMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const record =
//       await env.DB
//         .prepare(`
//           SELECT total_seconds
//           FROM tracker_time
//           WHERE employee_id = ?
//             AND date_key = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .first();


//     const screenshotRows =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         screenshotRows.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             id:
//               row.storage_key,

//             fileName:
//               row.file_name,

//             userId:
//               employee.id,

//             userName:
//               employee.name,

//             employeeId:
//               employee.id,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             dateKey,

//             uploadedAt:
//               row.uploaded_at,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             filePath:
//               row.storage_key,
//           })
//         );


//     return json({
//       success: true,

//       employee:
//         employeeToPublic(
//           employee
//         ),

//       dateKey,

//       totalSeconds:
//         Number(
//           record
//             ?.total_seconds ||
//           0
//         ),

//       approvedSeconds:
//         (await getApprovedForgottenByDate(env, employeeId)).get(dateKey) || 0,

//       screenshotCount:
//         items.length,

//       screenshots:
//         items,
//     });
//   }


//   // ====================================================
//   // ADMIN ACTIVITY SUMMARY
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/admin/activity-summary'
//   ) {
//     const today =
//       indiaDateKey();


//     const requestedMonth =
//       String(
//         url.searchParams.get(
//           'month'
//         ) ||
//         ''
//       );


//     const selectedMonth =
//       /^\d{4}-\d{2}$/.test(
//         requestedMonth
//       )
//         ? requestedMonth
//         : monthKey();


//     const employeesResult =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE approved = 1
//           ORDER BY created_at DESC
//         `)
//         .all();


//     const summaries =
//       [];

//     for (
//       const employee of
//       employeesResult.results
//     ) {
//       const todayRecord =
//         await env.DB
//           .prepare(`
//             SELECT total_seconds
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key = ?
//             LIMIT 1
//           `)
//           .bind(
//             employee.id,
//             today
//           )
//           .first();


//       const monthResult =
//         await env.DB
//           .prepare(`
//             SELECT
//               COALESCE(
//                 SUM(total_seconds),
//                 0
//               ) AS total
//             FROM tracker_time
//             WHERE employee_id = ?
//               AND date_key LIKE ?
//           `)
//           .bind(
//             employee.id,
//             `${selectedMonth}%`
//           )
//           .first();


//       const todayScreenshots =
//         await countScreenshots(
//           env,
//           employee.id,
//           today
//         );


//       summaries.push({
//         employeeId:
//           employee.id,

//         employeeName:
//           employee.name,

//         firstName:
//           employee.first_name ||
//           '',

//         lastName:
//           employee.last_name ||
//           '',

//         email:
//           employee.email,

//         today,

//         monthKey:
//           selectedMonth,

//         todaySeconds:
//           Number(
//             todayRecord
//               ?.total_seconds ||
//             0
//           ),

//         monthlySeconds:
//           Number(
//             monthResult
//               ?.total ||
//             0
//           ),

//         todayScreenshots,
//       });
//     }


//     // Add admin-approved Forgotten Time to today / month totals.
//     for (const summary of summaries) {
//       const approvedByDate =
//         await getApprovedForgottenByDate(
//           env,
//           summary.employeeId
//         );

//       let monthApproved = 0;

//       for (const [dateKey, approved] of approvedByDate) {
//         if (String(dateKey).startsWith(selectedMonth)) {
//           monthApproved += approved;
//         }
//       }

//       summary.todaySeconds =
//         (Number(summary.todaySeconds) || 0) +
//         (approvedByDate.get(today) || 0);

//       summary.monthlySeconds =
//         (Number(summary.monthlySeconds) || 0) +
//         monthApproved;
//     }


//     return json({
//       success: true,

//       today,

//       monthKey:
//         selectedMonth,

//       employees:
//         summaries,
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS GET
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const row =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM capture_settings
//           WHERE id = 1
//         `)
//         .first();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           row?.capture_mode ||
//           'random_count_window',

//         captureWindowSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         screenshotsPerWindow:
//           Number(
//             row
//               ?.screenshots_per_window ||
//             5
//           ),

//         presetId:
//           row?.preset_id ||
//           '10m-5',

//         lockIntervalForEmployees:
//           Boolean(
//             row
//               ?.lock_interval_for_employees ??
//             1
//           ),

//         captureIntervalSeconds:
//           Number(
//             row
//               ?.capture_window_seconds ||
//             600
//           ),

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               Number(
//                 row
//                   ?.capture_window_seconds ||
//                 600
//               ) /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt:
//           row
//             ?.updated_at ||
//           null,
//       },
//     });
//   }


//   // ====================================================
//   // CAPTURE SETTINGS SAVE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/capture-settings'
//   ) {
//     const body =
//       await parseBody(
//         request
//       );


//     let windowSeconds =
//       Math.floor(
//         Number(
//           body.captureWindowSeconds ||
//           body.captureIntervalSeconds ||
//           600
//         )
//       );


//     let screenshots =
//       Math.floor(
//         Number(
//           body.screenshotsPerWindow ||
//           5
//         )
//       );


//     windowSeconds =
//       Math.max(
//         5,

//         Math.min(
//           windowSeconds,
//           86400
//         )
//       );


//     screenshots =
//       Math.max(
//         1,

//         Math.min(
//           screenshots,
//           500
//         )
//       );


//     const presetId =
//       String(
//         body.presetId ||
//         'custom'
//       );


//     const locked =
//       body.lockIntervalForEmployees ===
//       false
//         ? 0
//         : 1;


//     const updatedAt =
//       new Date()
//         .toISOString();


//     await env.DB
//       .prepare(`
//         INSERT INTO capture_settings (
//           id,
//           capture_mode,
//           capture_window_seconds,
//           screenshots_per_window,
//           preset_id,
//           lock_interval_for_employees,
//           updated_at
//         )
//         VALUES (1, ?, ?, ?, ?, ?, ?)
//         ON CONFLICT(id)
//         DO UPDATE SET
//           capture_mode = excluded.capture_mode,
//           capture_window_seconds = excluded.capture_window_seconds,
//           screenshots_per_window = excluded.screenshots_per_window,
//           preset_id = excluded.preset_id,
//           lock_interval_for_employees = excluded.lock_interval_for_employees,
//           updated_at = excluded.updated_at
//       `)
//       .bind(
//         'random_count_window',
//         windowSeconds,
//         screenshots,
//         presetId,
//         locked,
//         updatedAt
//       )
//       .run();


//     return json({
//       success: true,

//       settings: {
//         captureMode:
//           'random_count_window',

//         captureWindowSeconds:
//           windowSeconds,

//         screenshotsPerWindow:
//           screenshots,

//         presetId,

//         lockIntervalForEmployees:
//           Boolean(
//             locked
//           ),

//         captureIntervalSeconds:
//           windowSeconds,

//         autoCaptureIntervalMinutes:
//           Math.max(
//             1,

//             Math.round(
//               windowSeconds /
//               60
//             )
//           ),

//         allowedIntervals: [
//           10,
//           60,
//           120,
//           300,
//           600,
//           900,
//         ],

//         updatedAt,
//       },
//     });
//   }


//   // ====================================================
//   // SCREENSHOT UPLOAD - KV + D1 INDEX
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname ===
//       '/api/upload-screenshot'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           screenshotStorageDisabled:
//             true,

//           error:
//             'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//         },
//         501
//       );
//     }


//     const form =
//       await request.formData();


//     const file =
//       form.get(
//         'file'
//       );


//     const employeeId =
//       String(
//         form.get(
//           'employeeId'
//         ) ||
//         ''
//       ).trim();


//     const requestedFileName =
//       String(
//         form.get(
//           'fileName'
//         ) ||
//         ''
//       ).trim();


//     const requestedDateKey =
//       String(
//         form.get(
//           'dateKey'
//         ) ||
//         ''
//       ).trim();


//     if (!employeeId) {
//       return json(
//         {
//           success: false,

//           error:
//             'employeeId is required.',
//         },
//         400
//       );
//     }


//     if (
//       !(
//         file instanceof
//         File
//       )
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot file is required.',
//         },
//         400
//       );
//     }


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const stored = await storeScreenshot(
//       env,
//       employee,
//       file,
//       requestedFileName,
//       requestedDateKey,
//       url.origin
//     );

//     return json({
//       success: true,
//       ...stored,
//     });
//   }

//   // ====================================================
//   // SCREENSHOT BATCH UPLOAD - HOURLY QUEUE
//   // ====================================================

//   if (
//     method === 'POST' &&
//     pathname === '/api/upload-screenshot-batch'
//   ) {
//     if (!isScreenshotUploadWindowOpen()) {
//       return json({
//         success: false,
//         paused: true,
//         error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
//       }, 429);
//     }

//     if (!env.SCREENSHOTS) {
//       return json({
//         success: false,
//         screenshotStorageDisabled: true,
//         error: 'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
//       }, 501);
//     }

//     const form = await request.formData();
//     let files = form.getAll('files').filter((value) => value instanceof File);
//     let metadata = [];

//     try {
//       const parsed = JSON.parse(String(form.get('metadata') || '[]'));
//       metadata = Array.isArray(parsed) ? parsed : [];
//     } catch {
//       return json({ success: false, error: 'Invalid screenshot batch metadata.' }, 400);
//     }

//     if (!files.length || !metadata.length || files.length !== metadata.length) {
//       return json({
//         success: false,
//         error: 'Screenshot batch is empty or metadata does not match the file count.',
//       }, 400);
//     }

//     const uploadedIds = [];
//     const failed = [];
//     const pending = [];
//     const employeeCache = new Map();

//     // Anything beyond the cap is simply not processed. It is NOT reported as
//     // uploaded, so the browser keeps it in its queue for the next run.
//     const deferredCount = Math.max(0, files.length - MAX_FILES_PER_BATCH_REQUEST);
//     if (deferredCount > 0) {
//       files = files.slice(0, MAX_FILES_PER_BATCH_REQUEST);
//     }

//     for (let index = 0; index < files.length; index += 1) {
//       const item = metadata[index] || {};
//       const employeeId = String(item.employeeId || '').trim();
//       const queueId = String(item.queueId || '').trim();

//       if (!employeeId || !queueId) {
//         failed.push({ queueId, error: 'employeeId and queueId are required.' });
//         continue;
//       }

//       let employee = employeeCache.get(employeeId);
//       if (employee === undefined) {
//         employee = await env.DB
//           .prepare(`SELECT * FROM employees WHERE id = ? LIMIT 1`)
//           .bind(employeeId)
//           .first();
//         employeeCache.set(employeeId, employee || null);
//       }

//       if (!employee) {
//         failed.push({ queueId, error: 'Employee not found.' });
//         continue;
//       }

//       pending.push({
//         queueId,
//         employee,
//         file: files[index],
//         requestedFileName: String(item.fileName || files[index].name || ''),
//         requestedDateKey: String(item.dateKey || ''),
//       });
//     }

//     if (pending.length > 0) {
//       try {
//         await storeScreenshotBundle(env, pending);
//         for (const entry of pending) uploadedIds.push(entry.queueId);
//       } catch (error) {
//         const rawMessage = String(error?.message || error || 'Screenshot upload failed.');
//         const quotaExceeded = /KV put\(\) limit exceeded|daily.*write.*limit|write.*limit.*exceeded|limit exceeded/i.test(rawMessage);
//         const safeMessage = quotaExceeded
//           ? 'Cloudflare KV daily write limit is exhausted. Screenshot remains queued on this employee device and can upload after the daily quota resets.'
//           : rawMessage;
//         console.error('Screenshot batch upload failed:', safeMessage);
//         for (const entry of pending) {
//           failed.push({ queueId: entry.queueId, error: safeMessage, quotaExceeded });
//         }
//       }
//     }

//     if (failed.length > 0) {
//       await logUploadError(
//         env,
//         metadata.map((item) => String(item?.employeeId || '')),
//         failed[0]?.error || 'Screenshot upload failed.',
//         failed.length,
//         uploadedIds.length
//       );
//     }

//     const kvQuotaExceeded = failed.length > 0 && failed.every((item) => item.quotaExceeded);
//     return json({
//       success: uploadedIds.length > 0 || failed.length === 0,
//       uploadedIds,
//       uploadedCount: uploadedIds.length,
//       failedCount: failed.length,
//       deferredCount,
//       quotaExceeded: kvQuotaExceeded,
//       retryAfterUtc: kvQuotaExceeded ? '00:00 UTC (daily quota reset; 05:30 IST)' : null,
//       failed,
//     }, uploadedIds.length || failed.length === 0 ? 200 : (kvQuotaExceeded ? 429 : 500));
//   }


//   // ====================================================
//   // VERSION + UPLOAD DIAGNOSTICS (open in a browser)
//   // ====================================================

//   if (method === 'GET' && pathname === '/api/version') {
//     return json({ success: true, build: BUILD_ID });
//   }

//   if (method === 'GET' && pathname === '/api/upload-diagnostics') {
//     await ensureScreenshotIndex(env);

//     const todayStart = new Date(`${todayKey()}T00:00:00+05:30`).toISOString();

//     const perEmployee = await env.DB
//       .prepare(`
//         SELECT employee_id, employee_name,
//                COUNT(*) AS screenshots_today,
//                MAX(uploaded_at) AS last_upload_utc
//         FROM screenshot_index
//         WHERE uploaded_at >= ?
//         GROUP BY employee_id
//       `)
//       .bind(todayStart)
//       .all();

//     const errors = await env.DB
//       .prepare(`
//         SELECT at, employee_id, message, failed_count, uploaded_count
//         FROM upload_errors
//         ORDER BY id DESC
//         LIMIT 20
//       `)
//       .all();

//     return json({
//       success: true,
//       build: BUILD_ID,
//       nowUtc: new Date().toISOString(),
//       todayIst: todayKey(),
//       uploadedToday: perEmployee.results || [],
//       recentUploadErrors: errors.results || [],
//     });
//   }


//   // ====================================================
//   // SYNC FEED - used by local-sync.js
//   // Returns ONLY screenshots uploaded after the given cursor.
//   // D1 rows read per call = rows returned (0 when nothing is new),
//   // instead of re-listing every screenshot of every employee.
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname === '/api/sync/screenshots'
//   ) {
//     await ensureScreenshotIndex(env);

//     const sinceRaw = String(url.searchParams.get('since') || '');
//     const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(sinceRaw)
//       ? sinceRaw
//       : '1970-01-01T00:00:00.000Z';
//     const afterId = String(url.searchParams.get('afterId') || '');
//     const limit = Math.min(
//       Math.max(Number(url.searchParams.get('limit')) || 200, 1),
//       500
//     );

//     const result = await env.DB
//       .prepare(`
//         SELECT
//           id, employee_id, employee_name, email,
//           date_key, file_name, storage_key, uploaded_at
//         FROM screenshot_index
//         WHERE uploaded_at >= ?1
//           AND (uploaded_at > ?1 OR id > ?2)
//         ORDER BY uploaded_at ASC, id ASC
//         LIMIT ?3
//       `)
//       .bind(since, afterId, limit + 1)
//       .all();

//     const rows = result.results || [];
//     const hasMore = rows.length > limit;
//     const page = hasMore ? rows.slice(0, limit) : rows;

//     return json({
//       success: true,
//       hasMore,
//       items: page.map((row) => ({
//         id: row.id,
//         employeeId: row.employee_id,
//         employeeName: row.employee_name || '',
//         email: row.email || '',
//         dateKey: row.date_key,
//         fileName: row.file_name,
//         uploadedAt: row.uploaded_at,
//         localUrl: `${url.origin}/api/screenshot-file?key=${encodeURIComponent(row.storage_key)}`,
//       })),
//     });
//   }


//   // ====================================================
//   // SCREENSHOT BINARY FILE
//   // ====================================================

//   if (
//     method === 'GET' &&
//     pathname ===
//       '/api/screenshot-file'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return new Response(
//         'Screenshot storage is disabled.',
//         {
//           status: 404,
//         }
//       );
//     }


//     const key =
//       url.searchParams.get(
//         'key'
//       );


//     if (!key) {
//       return new Response(
//         'Missing screenshot key.',
//         {
//           status: 400,
//         }
//       );
//     }


//     const result =
//       await env.SCREENSHOTS
//         .getWithMetadata(
//           key,
//           'arrayBuffer'
//         );

//     let body = result.value;
//     let contentType = result.metadata?.contentType || 'image/webp';

//     // Screenshots uploaded in a batch live inside one shared KV object.
//     if (!body) {
//       const row = await env.DB
//         .prepare(`
//           SELECT bundle_key, bundle_offset, bundle_length, content_type
//           FROM screenshot_index
//           WHERE storage_key = ?
//           LIMIT 1
//         `)
//         .bind(key)
//         .first()
//         .catch(() => null);

//       if (row?.bundle_key) {
//         const bundle = await env.SCREENSHOTS.get(row.bundle_key, {
//           type: 'arrayBuffer',
//           cacheTtl: 3600,
//         });
//         if (bundle) {
//           const start = Number(row.bundle_offset || 0);
//           body = bundle.slice(start, start + Number(row.bundle_length || 0));
//           contentType = row.content_type || contentType;
//         }
//       }
//     }

//     if (!body) {
//       return new Response(
//         'Screenshot not found.',
//         {
//           status: 404,
//         }
//       );
//     }

//     return new Response(
//       body,
//       {
//         status: 200,

//         headers: {
//           'Content-Type': contentType,

//           // Screenshots never change, so let the browser keep them.
//           'Cache-Control':
//             'private, max-age=86400',

//           'Access-Control-Allow-Origin':
//             '*',
//         },
//       }
//     );
//   }


//   // ====================================================
//   // SCREENSHOT LIST - D1
//   // ====================================================

//   const screenshotsMatch =
//     pathname.match(
//       /^\/api\/screenshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
//     );


//   if (
//     method === 'GET' &&
//     screenshotsMatch
//   ) {
//     const employeeId =
//       decodeURIComponent(
//         screenshotsMatch[1]
//       );


//     const dateKey =
//       screenshotsMatch[2];


//     const employee =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM employees
//           WHERE id = ?
//           LIMIT 1
//         `)
//         .bind(
//           employeeId
//         )
//         .first();


//     if (!employee) {
//       return json(
//         {
//           success: false,

//           error:
//             'Employee not found.',
//         },
//         404
//       );
//     }


//     const result =
//       await env.DB
//         .prepare(`
//           SELECT *
//           FROM screenshot_index
//           WHERE employee_id = ?
//             AND date_key = ?
//           ORDER BY uploaded_at DESC
//         `)
//         .bind(
//           employeeId,
//           dateKey
//         )
//         .all();


//     const items =
//       (
//         result.results ||
//         []
//       )
//         .map(
//           (row) => ({
//             fileName:
//               row.file_name,

//             filePath:
//               row.storage_key,

//             employeeId,

//             employeeName:
//               employee.name,

//             email:
//               employee.email,

//             monthFolder:
//               dateKey.slice(
//                 0,
//                 7
//               ),

//             dateKey,

//             localUrl:
//               `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
//                 row.storage_key
//               )}`,

//             uploadedAt:
//               row.uploaded_at,
//           })
//         );


//     return json({
//       success: true,

//       employeeId,

//       employeeName:
//         employee.name,

//       email:
//         employee.email,

//       monthFolder:
//         dateKey.slice(
//           0,
//           7
//         ),

//       dateKey,

//       screenshotCount:
//         items.length,

//       files:
//         items.map(
//           (item) =>
//             item.fileName
//         ),

//       items,
//     });
//   }


//   // ====================================================
//   // DELETE SCREENSHOT
//   // ====================================================

//   if (
//     method === 'DELETE' &&
//     pathname ===
//       '/api/screenshot'
//   ) {
//     if (
//       !env.SCREENSHOTS
//     ) {
//       return json(
//         {
//           success: false,

//           error:
//             'Screenshot storage is disabled.',
//         },
//         501
//       );
//     }


//     const body =
//       await parseBody(
//         request
//       );


//     const filePath =
//       String(
//         body.filePath ||
//         body.fileId ||
//         ''
//       ).trim();


//     if (!filePath) {
//       return json(
//         {
//           success: false,

//           error:
//             'filePath is required.',
//         },
//         400
//       );
//     }


//     await env.SCREENSHOTS.delete(
//       filePath
//     );


//     await env.DB
//       .prepare(`
//         DELETE FROM screenshot_index
//         WHERE storage_key = ?
//       `)
//       .bind(
//         filePath
//       )
//       .run();


//     return json({
//       success: true,

//       message:
//         'Screenshot deleted.',
//     });
//   }


//   // ====================================================
//   // API NOT FOUND
//   // ====================================================

//   return json(
//     {
//       success: false,

//       error:
//         `API endpoint not found: ${method} ${pathname}`,
//     },
//     404
//   );
// }


// // ====================================================
// // WORKER
// // ====================================================

// export default {
//   async scheduled(event, env, ctx) {
//     ctx.waitUntil(
//       purgeOldScreenshots(env)
//         .then((info) => console.log('Purge finished:', JSON.stringify(info)))
//         .catch((error) => console.error('Purge failed:', error))
//     );
//   },

//   async fetch(
//     request,
//     env
//   ) {
//     const url =
//       new URL(
//         request.url
//       );


//     if (
//       url.pathname.startsWith(
//         '/api/'
//       )
//     ) {
//       try {
//         return await handleApi(
//           request,
//           env
//         );

//       } catch (
//         error
//       ) {
//         console.error(
//           'Worker API error:',
//           error
//         );


//         return json(
//           {
//             success: false,

//             error:
//               error
//                 ?.message ||
//               'Internal server error.',
//           },
//           500
//         );
//       }
//     }


//     return env.ASSETS.fetch(
//       request
//     );
//   },
// };



import { handleForgottenTime } from './forgotten-time.js';
import { handleBroadcast } from './broadcast.js';
import { handleDeviceSession, heartbeatDevice } from './device-session.js';

// ====================================================
// FORGOTTEN TIME: admin-approved seconds (D1: forgotten_time_requests)
// Only status = 'approved' counts. Pending/declined are ignored.
// Returns Map<dateKey, approvedSeconds>. Actual tracker time is never changed.
// ====================================================
async function getApprovedForgottenByDate(env, employeeId) {
  const map = new Map();
  try {
    const rs = await env.DB
      .prepare(`
        SELECT date_key, COALESCE(SUM(approved_seconds), 0) AS total
        FROM forgotten_time_requests
        WHERE employee_id = ?
          AND status = 'approved'
        GROUP BY date_key
      `)
      .bind(employeeId)
      .all();
    for (const r of rs.results || []) {
      map.set(r.date_key, Number(r.total) || 0);
    }
  } catch (error) {
    console.warn('Forgotten time lookup failed:', error && error.message);
  }
  return map;
}




const ACTIVITY_SNAPSHOT_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS activity_snapshots (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_name TEXT,
    date_key TEXT NOT NULL,
    screenshot_key TEXT NOT NULL,
    captured_at TEXT NOT NULL,
    mouse_moves INTEGER NOT NULL DEFAULT 0,
    mouse_clicks INTEGER NOT NULL DEFAULT 0,
    key_presses INTEGER NOT NULL DEFAULT 0,
    active_seconds INTEGER NOT NULL DEFAULT 0,
    tracked_seconds INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    UNIQUE(employee_id, date_key, screenshot_key)
  )
`;

async function ensureActivitySnapshotSchema(env) {
  await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();

  const columns = [
    'active_seconds',
    'tracked_seconds',
  ];

  for (const column of columns) {
    try {
      await env.DB.prepare(
        `ALTER TABLE activity_snapshots ADD COLUMN ${column} INTEGER NOT NULL DEFAULT 0`
      ).run();
    } catch (error) {
      const message = String(error?.message || error).toLowerCase();

      if (!message.includes('duplicate column')) {
        throw error;
      }
    }
  }
}


function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, ngrok-skip-browser-warning',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    },
  });
}

function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

function getFullName(firstName, lastName, name) {
  const combined = `${firstName || ''} ${lastName || ''}`.trim();
  return combined || String(name || '').trim();
}

function employeeToPublic(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    name: row.name,
    email: row.email,

    password:
      row.password || '',

    role: row.role,
    approved: Boolean(row.approved),
    createdAt: row.created_at,
    approvedAt: row.approved_at,
  };
}

function pendingToPublic(row) {
  return {
    id: row.id,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    name: row.name,
    email: row.email,
    requestedAt: row.requested_at,
    timestamp: row.requested_at,
    status: row.status || 'pending',
  };
}

async function parseBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

function isDateKey(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function todayKey() {
  // WorkMonitor daily totals use India Standard Time, not UTC. Using UTC
  // here can put the API's 'today' record on a different date from the UI.
  return indiaDateKey(new Date());
}

function monthKey() {
  return todayKey().slice(0, 7);
}

function indiaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = (type) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

const SCREENSHOT_INDEX_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS screenshot_index (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_name TEXT,
    email TEXT,
    date_key TEXT NOT NULL,
    file_name TEXT NOT NULL,
    storage_key TEXT NOT NULL UNIQUE,
    content_type TEXT NOT NULL DEFAULT 'image/webp',
    uploaded_at TEXT NOT NULL
  )
`;

const SCREENSHOT_INDEX_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_screenshot_index_employee_date
  ON screenshot_index (employee_id, date_key)
`;

const TRACKER_EVENT_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS tracker_events (
    id TEXT PRIMARY KEY,
    employee_id TEXT NOT NULL,
    employee_name TEXT,
    event_type TEXT NOT NULL,
    event_at TEXT NOT NULL,
    date_key TEXT NOT NULL
  )
`;

// Index so "uploaded after X" queries (used by local-sync) read only the NEW rows
// instead of scanning the whole screenshot_index table.
const SCREENSHOT_UPLOADED_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_screenshot_index_uploaded
  ON screenshot_index (uploaded_at, id)
`;

// Without this index every "events for employee + date" query scans the WHOLE table.
const TRACKER_EVENT_INDEX_SQL = `
  CREATE INDEX IF NOT EXISTS idx_tracker_events_employee_date
  ON tracker_events (employee_id, date_key)
`;

// Cache table setup per warm Worker isolate; do not issue CREATE TABLE on every event.
let trackerEventTableReady = false;

// ======================================================
// FEATURE 13 helpers: task-wise work tracking
// ======================================================
const TASK_NAME_MAX_LENGTH = 120;
const TASK_STALE_MS = 90 * 1000; // no task heartbeat for 90s => interval ends at last heartbeat
const TASK_IST_OFFSET_MS = 330 * 60 * 1000;

function normalizeTaskName(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, TASK_NAME_MAX_LENGTH);
}

// [startMs, endMs) of an IST calendar day, or null when dateKey is invalid.
function istDayBounds(dateKey) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateKey || ''))) return null;
  const startUtc = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (!Number.isFinite(startUtc)) return null;
  const start = startUtc - TASK_IST_OFFSET_MS;
  return [start, start + 24 * 60 * 60 * 1000];
}

let taskTablesReady = false;
async function ensureTaskTables(env) {
  if (taskTablesReady) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS task_intervals (
      id TEXT PRIMARY KEY,
      employee_id TEXT NOT NULL,
      task_name TEXT NOT NULL,
      started_at TEXT NOT NULL,
      last_seen_at TEXT NOT NULL,
      ended_at TEXT
    )`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_task_intervals_employee_start ON task_intervals (employee_id, started_at)'),
    // Guarantees at most ONE open interval per employee => overlapping time is impossible.
    env.DB.prepare('CREATE UNIQUE INDEX IF NOT EXISTS idx_task_intervals_one_open ON task_intervals (employee_id) WHERE ended_at IS NULL'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS screenshot_tasks (
      employee_id TEXT NOT NULL,
      date_key TEXT NOT NULL,
      screenshot_key TEXT NOT NULL,
      task_name TEXT NOT NULL,
      PRIMARY KEY (employee_id, date_key, screenshot_key)
    )`),
  ]);
  taskTablesReady = true;
}

// FEATURE 14: current timer session state per employee (compare-and-swap target).
const TIMER_EVENT_DUPLICATE_WINDOW_MS = 2000;
let timerEventStateReady = false;
async function ensureTimerEventState(env) {
  if (timerEventStateReady) return;
  await env.DB.prepare(`CREATE TABLE IF NOT EXISTS timer_event_state (
    employee_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL DEFAULT '',
    state TEXT NOT NULL DEFAULT 'stopped',
    date_key TEXT NOT NULL DEFAULT '',
    last_event_type TEXT NOT NULL DEFAULT '',
    last_event_at TEXT NOT NULL DEFAULT ''
  )`).run();
  timerEventStateReady = true;
}

async function ensureTrackerEventTable(env) {
  if (trackerEventTableReady) return;
  await env.DB.prepare(TRACKER_EVENT_TABLE_SQL).run();
  await env.DB.prepare(TRACKER_EVENT_INDEX_SQL).run();
  trackerEventTableReady = true;
}

function safeFileName(
  value,
  fallback = `Screen_${Date.now()}.webp`
) {
  const clean = String(value || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')
    .trim();

  return clean || fallback;
}

function screenshotPrefix(
  employeeId,
  dateKey = ''
) {
  return `shot:${employeeId}:${dateKey}`;
}


const INDIA_TIME_ZONE = 'Asia/Kolkata';
const TRACKING_START_MINUTES = 8 * 60 + 30;
const TRACKING_END_MINUTES = 20 * 60 + 30;

function isScreenshotUploadWindowOpen(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: INDIA_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  const minutes = hour * 60 + minute;

  return minutes >= TRACKING_START_MINUTES && minutes <= TRACKING_END_MINUTES;
}

// Run the CREATE TABLE/INDEX statements only once per Worker instance.
// Doing it for every screenshot burned 2 subrequests per file and made large
// batches hit Cloudflare's subrequest limit.
let screenshotIndexReady = false;

// Hard cap per request so a batch can never exceed Worker memory/subrequest limits.
const MAX_FILES_PER_BATCH_REQUEST = 12;

// Changes whenever this file changes. Open /api/version to confirm which
// Worker code is really live.
const BUILD_ID = '2026-10-24-bundle-3-keep10d';

const UPLOAD_ERRORS_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS upload_errors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    at TEXT NOT NULL,
    employee_id TEXT,
    message TEXT,
    failed_count INTEGER,
    uploaded_count INTEGER
  )
`;

async function ensureScreenshotIndex(env) {
  if (screenshotIndexReady) return;
  await env.DB.prepare(SCREENSHOT_INDEX_TABLE_SQL).run();
  await env.DB.prepare(SCREENSHOT_INDEX_INDEX_SQL).run();
  await env.DB.prepare(SCREENSHOT_UPLOADED_INDEX_SQL).run();
  await env.DB.prepare(UPLOAD_ERRORS_TABLE_SQL).run();

  // Bundle columns: several screenshots of one upload batch share ONE KV
  // object (1 KV write per batch instead of 1 per screenshot).
  const info = await env.DB.prepare(`PRAGMA table_info(screenshot_index)`).all();
  const columns = new Set((info.results || []).map((row) => row.name));
  for (const [name, type] of [
    ['bundle_key', 'TEXT'],
    ['bundle_offset', 'INTEGER'],
    ['bundle_length', 'INTEGER'],
    ['purged_at', 'TEXT'],
  ]) {
    if (columns.has(name)) continue;
    try {
      await env.DB.prepare(`ALTER TABLE screenshot_index ADD COLUMN ${name} ${type}`).run();
    } catch (error) {
      if (!/duplicate column/i.test(String(error?.message || error))) throw error;
    }
  }

  await env.DB.prepare(`
    CREATE INDEX IF NOT EXISTS idx_screenshot_purge
    ON screenshot_index (purged_at, date_key)
  `).run();

  screenshotIndexReady = true;
}

// ======================================================
// CLEANUP: keeps Cloudflare KV from filling up.
// Screenshots older than RETENTION_DAYS are removed from KV (the copies on the
// admin PC D: drive stay forever). The index rows stay, so history/counts
// still show; only the old image itself is gone from the cloud.
// Runs from the cron trigger in wrangler.jsonc (night time, IST).
// ======================================================

const DEFAULT_RETENTION_DAYS = 10;
const PURGE_KV_DELETES_PER_RUN = 100; // 8 runs/night = 800 < 1000 free deletes/day

async function purgeOldScreenshots(env) {
  await ensureScreenshotIndex(env);

  const retentionDays = Math.max(
    2,
    Number(env.RETENTION_DAYS) || DEFAULT_RETENTION_DAYS
  );
  const cutoffDate = new Date(
    Date.now() + 5.5 * 60 * 60 * 1000 - retentionDays * 24 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

  const result = await env.DB
    .prepare(`
      SELECT id, storage_key, bundle_key
      FROM screenshot_index
      WHERE purged_at IS NULL AND date_key < ?
      ORDER BY date_key ASC
      LIMIT 1500
    `)
    .bind(cutoffDate)
    .all();

  const rows = result.results || [];
  if (rows.length === 0) return { deleted: 0, rows: 0, cutoffDate };

  // One KV object per bundle, or one per old single-file screenshot.
  const keyToRowIds = new Map();
  for (const row of rows) {
    const kvKey = row.bundle_key || row.storage_key;
    if (!keyToRowIds.has(kvKey)) {
      if (keyToRowIds.size >= PURGE_KV_DELETES_PER_RUN) continue;
      keyToRowIds.set(kvKey, []);
    }
    keyToRowIds.get(kvKey).push(row.id);
  }

  const purgedAt = new Date().toISOString();
  const rowIds = [];
  let deleted = 0;

  for (const [kvKey, ids] of keyToRowIds) {
    try {
      await env.SCREENSHOTS.delete(kvKey);
      deleted += 1;
      rowIds.push(...ids);
    } catch (error) {
      console.error('Purge: KV delete failed (probably daily delete limit):', error);
      break;
    }
  }

  for (let i = 0; i < rowIds.length; i += 90) {
    await env.DB.batch(
      rowIds.slice(i, i + 90).map((id) =>
        env.DB.prepare(`UPDATE screenshot_index SET purged_at = ? WHERE id = ?`)
          .bind(purgedAt, id)
      )
    );
  }

  return { deleted, rows: rowIds.length, cutoffDate };
}

async function logUploadError(env, employeeIds, message, failedCount, uploadedCount) {
  try {
    await env.DB.prepare(`
      INSERT INTO upload_errors (at, employee_id, message, failed_count, uploaded_count)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      new Date().toISOString(),
      [...new Set(employeeIds)].join(',').slice(0, 200),
      String(message || '').slice(0, 400),
      failedCount,
      uploadedCount
    ).run();
    // Keep the table small.
    await env.DB.prepare(`DELETE FROM upload_errors WHERE at < ?`)
      .bind(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString())
      .run();
  } catch (error) {
    console.error('Could not log upload error:', error);
  }
}

// Stores all screenshots of one upload batch as ONE KV object and indexes
// every screenshot in D1 with its byte range inside that object.
async function storeScreenshotBundle(env, entries) {
  await ensureScreenshotIndex(env);

  const uploadedAt = new Date().toISOString();
  const prepared = [];
  const buffers = [];
  let totalBytes = 0;

  for (const entry of entries) {
    const buffer = await entry.file.arrayBuffer();
    const dateKey = isDateKey(entry.requestedDateKey) ? entry.requestedDateKey : todayKey();
    const fileName = safeFileName(entry.requestedFileName || entry.file.name, `Screen_${Date.now()}.webp`);
    const storageKey = `shot:${entry.employee.id}:${dateKey}:${Date.now()}:${crypto.randomUUID()}:${fileName}`;

    prepared.push({
      employee: entry.employee,
      dateKey,
      fileName,
      storageKey,
      contentType: entry.file.type || 'image/webp',
      offset: totalBytes,
      length: buffer.byteLength,
    });
    buffers.push(buffer);
    totalBytes += buffer.byteLength;
  }

  const bundle = new Uint8Array(totalBytes);
  let position = 0;
  for (const buffer of buffers) {
    bundle.set(new Uint8Array(buffer), position);
    position += buffer.byteLength;
  }

  const bundleKey = `bundle:${Date.now()}:${crypto.randomUUID()}`;
await env.SCREENSHOTS.put(bundleKey, bundle, {
  expirationTtl: 15 * 24 * 60 * 60,
  metadata: { bundle: true, count: prepared.length, uploadedAt },
});

  try {
    await env.DB.batch(
      prepared.map((item) =>
        env.DB.prepare(`
          INSERT INTO screenshot_index (
            id, employee_id, employee_name, email, date_key,
            file_name, storage_key, content_type, uploaded_at,
            bundle_key, bundle_offset, bundle_length
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(storage_key) DO NOTHING
        `).bind(
          item.storageKey,
          item.employee.id,
          item.employee.name,
          item.employee.email,
          item.dateKey,
          item.fileName,
          item.storageKey,
          item.contentType,
          uploadedAt,
          bundleKey,
          item.offset,
          item.length
        )
      )
    );
  } catch (error) {
    await env.SCREENSHOTS.delete(bundleKey).catch(() => {});
    throw error;
  }
}

async function storeScreenshot(env, employee, file, requestedFileName, requestedDateKey, origin) {
  await ensureScreenshotIndex(env);
  const dateKey = isDateKey(requestedDateKey) ? requestedDateKey : todayKey();
  const fileName = safeFileName(requestedFileName || file.name, `Screen_${Date.now()}.webp`);
  const uniqueId = crypto.randomUUID();
  const storageKey = `shot:${employee.id}:${dateKey}:${Date.now()}:${uniqueId}:${fileName}`;
  const arrayBuffer = await file.arrayBuffer();
  const uploadedAt = new Date().toISOString();
  const contentType = file.type || 'image/webp';

  await env.SCREENSHOTS.put(storageKey, arrayBuffer, {
  expirationTtl: 15 * 24 * 60 * 60,
  metadata: {
    fileName,
    employeeId: employee.id,
    employeeName: employee.name,
    email: employee.email,
    dateKey,
    contentType,
    uploadedAt,
  },
});

  try {
    await env.DB.prepare(`
      INSERT INTO screenshot_index (
        id, employee_id, employee_name, email, date_key,
        file_name, storage_key, content_type, uploaded_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(storage_key)
      DO UPDATE SET
        employee_id = excluded.employee_id,
        employee_name = excluded.employee_name,
        email = excluded.email,
        date_key = excluded.date_key,
        file_name = excluded.file_name,
        content_type = excluded.content_type,
        uploaded_at = excluded.uploaded_at
    `).bind(
      storageKey,
      employee.id,
      employee.name,
      employee.email,
      dateKey,
      fileName,
      storageKey,
      contentType,
      uploadedAt
    ).run();
  } catch (error) {
    await env.SCREENSHOTS.delete(storageKey);
    throw error;
  }

  return {
    fileId: storageKey,
    fileName,
    filePath: storageKey,
    employeeId: employee.id,
    firstName: employee.first_name || '',
    lastName: employee.last_name || '',
    employeeName: employee.name,
    email: employee.email,
    monthFolder: dateKey.slice(0, 7),
    dateKey,
    localUrl: `${origin}/api/screenshot-file?key=${encodeURIComponent(storageKey)}`,
  };
}


// ====================================================
// SCREENSHOT COUNT - D1
// ====================================================

async function countScreenshots(
  env,
  employeeId,
  dateKey
) {
  const row = await env.DB
    .prepare(`
      SELECT COUNT(*) AS total
      FROM screenshot_index
      WHERE employee_id = ?
        AND date_key = ?
    `)
    .bind(
      employeeId,
      dateKey
    )
    .first();

  return Number(
    row?.total || 0
  );
}


// ====================================================
// GET SCREENSHOT KEYS FOR EMPLOYEE - D1
// Used when deleting an employee.
// No KV list() call.
// ====================================================

async function listAllScreenshotKeys(
  env,
  employeeId
) {
  const result = await env.DB
    .prepare(`
      SELECT storage_key AS name
      FROM screenshot_index
      WHERE employee_id = ?
      ORDER BY uploaded_at DESC
    `)
    .bind(
      employeeId
    )
    .all();

  return (
    result.results ||
    []
  );
}


// ====================================================
// API
// ====================================================

async function handleApi(
  request,
  env
) {
  const url =
    new URL(
      request.url
    );

  const pathname =
    url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;

  const method =
    request.method;


  // ====================================================
  // OPTIONS / CORS
  // ====================================================

  if (
    method ===
    'OPTIONS'
  ) {
    return new Response(
      null,
      {
        status: 204,

        headers: {
          'Access-Control-Allow-Origin':
            '*',

          'Access-Control-Allow-Headers':
            'Content-Type, Authorization, ngrok-skip-browser-warning',

          'Access-Control-Allow-Methods':
            'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        },
      }
    );
  }



  // ====================================================
  // FORGOTTEN TIME (D1) - routes live in ./forgotten-time.js
  // ====================================================

  {
    const forgottenResponse = await handleForgottenTime(request, env, url);

    if (forgottenResponse) {
      return forgottenResponse;
    }
  }

  {
    const broadcastResponse = await handleBroadcast(request, env, url);

    if (broadcastResponse) {
      return broadcastResponse;
    }
  }

  // FEATURE 15: cross-device timer sync (route: POST /api/device-session)
  {
    const deviceResponse = await handleDeviceSession(request, env, url);

    if (deviceResponse) {
      return deviceResponse;
    }
  }


  // ====================================================
  // PASSWORD RESET (D1 + Brevo)
  // ====================================================

  if (method === 'POST' && pathname === '/api/forgot-password') {
    const body = await parseBody(request);
    const email = normalizeEmail(body.email);
    const accountType = String(body.accountType || 'employee').toLowerCase() === 'admin'
      ? 'admin'
      : 'employee';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ success: false, error: 'Please enter your registered email address.' }, 400);
    }

    const genericReply = {
      success: true,
      message: 'If this email is registered, a password reset link has been sent.',
    };

    try {
      let account = null;
      if (accountType === 'admin') {
        account = await env.DB.prepare(`
          SELECT id, email, name
          FROM admins
          WHERE email = ? AND active = 1
          LIMIT 1
        `).bind(email).first();
      } else {
        account = await env.DB.prepare(`
          SELECT id, email, name
          FROM employees
          WHERE email = ? AND approved = 1
          LIMIT 1
        `).bind(email).first();
      }

      // Do not reveal whether an account exists.
      if (!account) return json(genericReply);

      const nowMs = Date.now();
      const now = new Date(nowMs).toISOString();
      const cooldownSince = new Date(nowMs - 60 * 1000).toISOString();

      const recent = await env.DB.prepare(`
        SELECT id
        FROM password_reset_tokens
        WHERE account_type = ?
          AND account_id = ?
          AND created_at > ?
        LIMIT 1
      `).bind(accountType, account.id, cooldownSince).first();

      if (recent) return json(genericReply);

      const rawBytes = crypto.getRandomValues(new Uint8Array(32));
      const rawToken = Array.from(rawBytes, (b) => b.toString(16).padStart(2, '0')).join('');
      const tokenDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawToken));
      const tokenHash = Array.from(new Uint8Array(tokenDigest), (b) => b.toString(16).padStart(2, '0')).join('');
      const expiresAt = new Date(nowMs + 30 * 60 * 1000).toISOString();

      // Invalidate any previous unused links for this account before issuing another.
      await env.DB.prepare(`
        UPDATE password_reset_tokens
        SET used_at = ?
        WHERE account_type = ? AND account_id = ? AND used_at IS NULL
      `).bind(now, accountType, account.id).run();

      await env.DB.prepare(`
        INSERT INTO password_reset_tokens
          (id, account_type, account_id, token_hash, expires_at, used_at, created_at)
        VALUES (?, ?, ?, ?, ?, NULL, ?)
      `).bind(`reset-${crypto.randomUUID()}`, accountType, account.id, tokenHash, expiresAt, now).run();

      const appUrl = String(env.APP_URL || new URL(request.url).origin).replace(/\/$/, '');
      const resetLink = `${appUrl}/?reset_token=${rawToken}`;
      const apiKey = env.BREVO_API_KEY;
      const senderEmail = env.SENDER_EMAIL;

      if (!apiKey || !senderEmail) {
        console.error('[password-reset] Brevo is not configured (BREVO_API_KEY / SENDER_EMAIL).');
        return json(genericReply);
      }

      const safeName = String(account.name || account.email).replace(/[<>&"]/g, '');
      const mailResponse = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'api-key': apiKey,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: String(env.SENDER_NAME || 'WorkMonitor'),
            email: senderEmail,
          },
          to: [{ email: account.email, name: safeName }],
          subject: 'Reset your WorkMonitor password',
          htmlContent:
            `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">` +
            `<h2>Reset your password</h2><p>Hi ${safeName},</p>` +
            `<p>We received a request to reset your WorkMonitor password. ` +
            `Click below to choose a new one. This link is valid for 30 minutes.</p>` +
            `<p><a href="${resetLink}" style="display:inline-block;padding:12px 20px;` +
            `background:#533afd;color:#fff;border-radius:8px;text-decoration:none;font-weight:bold">` +
            `Reset Password</a></p><p style="color:#64748b;font-size:12px">` +
            `If you did not request this, you can ignore this email.</p></div>`,
        }),
      });

      if (!mailResponse.ok) {
        const details = await mailResponse.text().catch(() => '');
        console.error('[password-reset] Brevo request failed:', mailResponse.status, details.slice(0, 250));
        // Keep generic response; do not disclose account existence or provider details.
      }

      return json(genericReply);
    } catch (error) {
      console.error('[password-reset] Request failed:', error?.message || error);
      return json(genericReply);
    }
  }

  if (method === 'POST' && pathname === '/api/reset-password') {
    const body = await parseBody(request);
    const token = String(body.token || '');
    const newPassword = String(body.newPassword || '');

    if (!token) {
      return json({ success: false, error: 'This reset link is invalid or has expired.' }, 400);
    }
    if (newPassword.length < 6) {
      return json({ success: false, error: 'New password must be at least 6 characters long.' }, 400);
    }

    try {
      const tokenDigest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
      const tokenHash = Array.from(new Uint8Array(tokenDigest), (b) => b.toString(16).padStart(2, '0')).join('');
      const now = new Date().toISOString();

      const resetRecord = await env.DB.prepare(`
        SELECT id, account_type, account_id
        FROM password_reset_tokens
        WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
        LIMIT 1
      `).bind(tokenHash, now).first();

      if (!resetRecord) {
        return json({ success: false, error: 'This reset link is invalid or has expired.' }, 400);
      }

      // Atomically claim the one-time token before changing credentials.
      const claimed = await env.DB.prepare(`
        UPDATE password_reset_tokens
        SET used_at = ?
        WHERE id = ? AND used_at IS NULL AND expires_at > ?
      `).bind(now, resetRecord.id, now).run();

      if (!claimed.meta || claimed.meta.changes !== 1) {
        return json({ success: false, error: 'This reset link is invalid or has expired.' }, 400);
      }

      if (resetRecord.account_type === 'admin') {
        const admin = await env.DB.prepare(`
          SELECT id FROM admins WHERE id = ? AND active = 1 LIMIT 1
        `).bind(resetRecord.account_id).first();

        if (!admin) {
          return json({ success: false, error: 'This reset link is invalid or has expired.' }, 400);
        }

        const saltBytes = crypto.getRandomValues(new Uint8Array(16));
        const salt = Array.from(saltBytes, (b) => b.toString(16).padStart(2, '0')).join('');
        const passwordKey = await crypto.subtle.importKey(
          'raw',
          new TextEncoder().encode(newPassword),
          { name: 'PBKDF2' },
          false,
          ['deriveBits']
        );
        const derivedBits = await crypto.subtle.deriveBits(
          { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 },
          passwordKey,
          256
        );
        const passwordHash = Array.from(new Uint8Array(derivedBits), (b) => b.toString(16).padStart(2, '0')).join('');

        await env.DB.batch([
          env.DB.prepare(`
            UPDATE admins
            SET password_salt = ?, iterations = 100000, password_hash = ?
            WHERE id = ?
          `).bind(salt, passwordHash, resetRecord.account_id),
          env.DB.prepare(`DELETE FROM admin_sessions WHERE admin_id = ?`).bind(resetRecord.account_id),
          env.DB.prepare(`
            UPDATE password_reset_tokens
            SET used_at = ?
            WHERE account_type = ? AND account_id = ? AND used_at IS NULL
          `).bind(now, 'admin', resetRecord.account_id),
        ]);
      } else if (resetRecord.account_type === 'employee') {
        await env.DB.batch([
          env.DB.prepare(`
            UPDATE employees
            SET password = ?
            WHERE id = ? AND approved = 1
          `).bind(newPassword, resetRecord.account_id),
          env.DB.prepare(`
            UPDATE password_reset_tokens
            SET used_at = ?
            WHERE account_type = ? AND account_id = ? AND used_at IS NULL
          `).bind(now, 'employee', resetRecord.account_id),
        ]);
      } else {
        return json({ success: false, error: 'This reset link is invalid or has expired.' }, 400);
      }

      return json({
        success: true,
        accountType: resetRecord.account_type,
        message: 'Password updated. You can now log in with your new password.',
      });
    } catch (error) {
      console.error('[password-reset] Password update failed:', error?.message || error);
      return json({ success: false, error: 'Could not reset the password. Please try again.' }, 500);
    }
  }

  // ====================================================
  // HEALTH
  // ====================================================

  if (
    method === 'GET' &&
    pathname === '/api/health'
  ) {
    return json({
      success: true,

      ok: true,

      storage:
        'Cloudflare D1',

      screenshotStorageMode:
        env.SCREENSHOTS
          ? 'Cloudflare KV'
          : 'disabled',

      screenshotUploadEnabled:
        Boolean(
          env.SCREENSHOTS
        ),

      database:
        'workmonitor-db',

      serverTime:
        new Date()
          .toISOString(),
    });
  }


  // ====================================================
  // EMPLOYEES
  // ====================================================

  if (
    method === 'GET' &&
    pathname ===
      '/api/employees'
  ) {
    const result =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          ORDER BY created_at DESC
        `)
        .all();

    return json({
      success: true,

      employees:
        result.results.map(
          employeeToPublic
        ),
    });
  }


  // ====================================================
  // REQUEST SIGNUP
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/request-signup'
  ) {
    const body =
      await parseBody(
        request
      );

    const firstName =
      String(
        body.firstName ||
        ''
      ).trim();

    const lastName =
      String(
        body.lastName ||
        ''
      ).trim();

    const name =
      getFullName(
        firstName,
        lastName,
        body.name
      );

    const email =
      normalizeEmail(
        body.email
      );

    const password =
      String(
        body.password ||
        ''
      );


    if (
      !name ||
      !email ||
      !password
    ) {
      return json(
        {
          success: false,

          error:
            'First name, last name, email and password are required.',
        },
        400
      );
    }


    const active =
      await env.DB
        .prepare(`
          SELECT id
          FROM employees
          WHERE email = ?
          LIMIT 1
        `)
        .bind(
          email
        )
        .first();


    if (active) {
      return json(
        {
          success: false,

          error:
            'An active employee account already exists with this email.',
        },
        409
      );
    }


    const pending =
      await env.DB
        .prepare(`
          SELECT id
          FROM pending_signups
          WHERE email = ?
          LIMIT 1
        `)
        .bind(
          email
        )
        .first();


    if (pending) {
      return json(
        {
          success: false,

          pending: true,

          error:
            'Your signup request is already waiting for administrator approval.',
        },
        409
      );
    }


    const id =
      body.id ||
      `pending-${Date.now()}`;

    const requestedAt =
      new Date()
        .toISOString();


    await env.DB
      .prepare(`
        INSERT INTO pending_signups (
          id,
          first_name,
          last_name,
          name,
          email,
          password,
          requested_at,
          status
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
      `)
      .bind(
        id,
        firstName,
        lastName,
        name,
        email,
        password,
        requestedAt
      )
      .run();


    return json(
      {
        success: true,

        pending: true,

        signup: {
          id,
          firstName,
          lastName,
          name,
          email,
          requestedAt,

          timestamp:
            requestedAt,

          status:
            'pending',
        },

        message:
          'Signup request sent. Please wait for administrator approval.',
      },
      202
    );
  }


  // ====================================================
  // PENDING EMPLOYEES
  // ====================================================

  if (
    method === 'GET' &&
    pathname ===
      '/api/pending-employees'
  ) {
    const result =
      await env.DB
        .prepare(`
          SELECT *
          FROM pending_signups
          ORDER BY requested_at DESC
        `)
        .all();

    return json({
      success: true,

      pending:
        result.results.map(
          pendingToPublic
        ),
    });
  }


  // ====================================================
  // APPROVE EMPLOYEE
  // ====================================================

  const approveMatch =
    pathname.match(
      /^\/api\/approve-employee\/([^/]+)$/
    );


  if (
    method === 'POST' &&
    approveMatch
  ) {
    const pendingId =
      decodeURIComponent(
        approveMatch[1]
      );


    const pending =
      await env.DB
        .prepare(`
          SELECT *
          FROM pending_signups
          WHERE id = ?
          LIMIT 1
        `)
        .bind(
          pendingId
        )
        .first();


    if (!pending) {
      return json(
        {
          success: false,

          error:
            'Pending signup not found.',
        },
        404
      );
    }


    const existing =
      await env.DB
        .prepare(`
          SELECT id
          FROM employees
          WHERE email = ?
          LIMIT 1
        `)
        .bind(
          pending.email
        )
        .first();


    if (existing) {
      await env.DB
        .prepare(`
          DELETE FROM pending_signups
          WHERE id = ?
        `)
        .bind(
          pendingId
        )
        .run();


      return json(
        {
          success: false,

          error:
            'Employee is already active.',
        },
        409
      );
    }


    const employeeId =
      `emp-${Date.now()}-${crypto
        .randomUUID()
        .slice(
          0,
          6
        )}`;


    const now =
      new Date()
        .toISOString();


    await env.DB.batch([
      env.DB
        .prepare(`
          INSERT INTO employees (
            id,
            first_name,
            last_name,
            name,
            email,
            password,
            role,
            approved,
            created_at,
            approved_at
          )
          VALUES (?, ?, ?, ?, ?, ?, 'employee', 1, ?, ?)
        `)
        .bind(
          employeeId,
          pending.first_name ||
            '',
          pending.last_name ||
            '',
          pending.name,
          pending.email,
          pending.password,
          now,
          now
        ),

      env.DB
        .prepare(`
          DELETE FROM pending_signups
          WHERE id = ?
        `)
        .bind(
          pendingId
        ),
    ]);


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
        `)
        .bind(
          employeeId
        )
        .first();


    return json({
      success: true,

      employee:
        employeeToPublic(
          employee
        ),

      folderPath:
        null,
    });
  }


  // ====================================================
  // REJECT EMPLOYEE
  // ====================================================

  const rejectMatch =
    pathname.match(
      /^\/api\/reject-employee\/([^/]+)$/
    );


  if (
    method === 'DELETE' &&
    rejectMatch
  ) {
    const id =
      decodeURIComponent(
        rejectMatch[1]
      );


    const pending =
      await env.DB
        .prepare(`
          SELECT id
          FROM pending_signups
          WHERE id = ?
        `)
        .bind(
          id
        )
        .first();


    if (!pending) {
      return json(
        {
          success: false,

          error:
            'Pending signup not found.',
        },
        404
      );
    }


    await env.DB
      .prepare(`
        DELETE FROM pending_signups
        WHERE id = ?
      `)
      .bind(
        id
      )
      .run();


    return json({
      success: true,
    });
  }


  // ====================================================
  // DIRECT REGISTRATION DISABLED
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/register-employee'
  ) {
    return json(
      {
        success: false,

        error:
          'Direct registration is disabled. Use /api/request-signup.',
      },
      410
    );
  }


  // ====================================================
  // LOGIN BOOTSTRAP DATA
  // ====================================================

  async function getCaptureSettingsRow() {
    const row = await env.DB
      .prepare(`
        SELECT *
        FROM capture_settings
        WHERE id = 1
      `)
      .first();

    return {
      captureMode: row?.capture_mode || 'random_count_window',
      captureWindowSeconds: Number(row?.capture_window_seconds || 600),
      screenshotsPerWindow: Number(row?.screenshots_per_window || 5),
      presetId: row?.preset_id || '10m-5',
      lockIntervalForEmployees: Boolean(row?.lock_interval_for_employees ?? 1),
      captureIntervalSeconds: Number(row?.capture_window_seconds || 600),
      autoCaptureIntervalMinutes: Math.max(1, Math.round(Number(row?.capture_window_seconds || 600) / 60)),
      allowedIntervals: [10, 60, 120, 300, 600, 900],
      updatedAt: row?.updated_at || null,
    };
  }

  // ====================================================
  // ADMIN LOGIN
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/login-admin'
  ) {
    const body =
      await parseBody(
        request
      );


    const email =
      normalizeEmail(
        body.email
      );


    const password =
      String(
        body.password ||
        ''
      );


    if (
      !email ||
      !password
    ) {
      return json(
        {
          success: false,

          error:
            'Email and password are required.',
        },
        400
      );
    }


    const admin =
      await env.DB
        .prepare(`
          SELECT *
          FROM admins
          WHERE email = ?
            AND active = 1
          LIMIT 1
        `)
        .bind(
          email
        )
        .first();


    if (!admin) {
      return json(
        {
          success: false,

          error:
            'Invalid admin email or password.',
        },
        401
      );
    }


    const encoder =
      new TextEncoder();


    const passwordKey =
      await crypto.subtle.importKey(
        'raw',

        encoder.encode(
          password
        ),

        {
          name:
            'PBKDF2',
        },

        false,

        [
          'deriveBits',
        ]
      );


    const saltBytes =
      encoder.encode(
        String(
          admin.password_salt
        )
      );


    const derivedBits =
      await crypto.subtle.deriveBits(
        {
          name:
            'PBKDF2',

          hash:
            'SHA-256',

          salt:
            saltBytes,

          iterations:
            Number(
              admin.iterations ||
              100000
            ),
        },

        passwordKey,

        256
      );


    const derivedHash =
      Array.from(
        new Uint8Array(
          derivedBits
        )
      )
        .map(
          (byte) =>
            byte
              .toString(16)
              .padStart(
                2,
                '0'
              )
        )
        .join('');


    if (
      derivedHash !==
      String(
        admin.password_hash
      )
    ) {
      return json(
        {
          success: false,

          error:
            'Invalid admin email or password.',
        },
        401
      );
    }


    const now =
      new Date()
        .toISOString();


    // ----------------------------------------------------
    // Update last login
    // ----------------------------------------------------

    await env.DB
      .prepare(`
        UPDATE admins
        SET last_login_at = ?
        WHERE id = ?
      `)
      .bind(
        now,
        admin.id
      )
      .run();


    // ----------------------------------------------------
    // Generate secure session token
    // ----------------------------------------------------

    const tokenBytes =
      crypto.getRandomValues(
        new Uint8Array(
          32
        )
      );


    const sessionToken =
      Array.from(
        tokenBytes
      )
        .map(
          (byte) =>
            byte
              .toString(16)
              .padStart(
                2,
                '0'
              )
        )
        .join('');


    const tokenHashBuffer =
      await crypto.subtle.digest(
        'SHA-256',

        new TextEncoder()
          .encode(
            sessionToken
          )
      );


    const tokenHash =
      Array.from(
        new Uint8Array(
          tokenHashBuffer
        )
      )
        .map(
          (byte) =>
            byte
              .toString(16)
              .padStart(
                2,
                '0'
              )
        )
        .join('');


    const expiresAt =
      new Date(
        Date.now() +
        7 *
          24 *
          60 *
          60 *
          1000
      )
        .toISOString();


    const sessionId =
      `session-${crypto.randomUUID()}`;


    // Remove expired sessions

    await env.DB
      .prepare(`
        DELETE FROM admin_sessions
        WHERE expires_at <= ?
      `)
      .bind(
        now
      )
      .run();


    // Save hashed session token

    await env.DB
      .prepare(`
        INSERT INTO admin_sessions (
          id,
          admin_id,
          token_hash,
          created_at,
          expires_at,
          last_used_at
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .bind(
        sessionId,
        admin.id,
        tokenHash,
        now,
        expiresAt,
        now
      )
      .run();


    const [employeesResult, pendingResult, captureSettings] = await Promise.all([
      env.DB.prepare(`SELECT * FROM employees WHERE approved = 1 ORDER BY created_at DESC`).all(),
      env.DB.prepare(`SELECT * FROM pending_signups ORDER BY requested_at DESC`).all(),
      getCaptureSettingsRow(),
    ]);

    const bootstrapSummary = [];
    const bootstrapToday = todayKey();
    const bootstrapMonth = monthKey();
    for (const employee of employeesResult.results) {
      const [todayRecord, monthResult, todayScreenshots] = await Promise.all([
        env.DB.prepare(`SELECT total_seconds FROM tracker_time WHERE employee_id = ? AND date_key = ? LIMIT 1`).bind(employee.id, bootstrapToday).first(),
        env.DB.prepare(`SELECT COALESCE(SUM(total_seconds), 0) AS total FROM tracker_time WHERE employee_id = ? AND date_key LIKE ?`).bind(employee.id, `${bootstrapMonth}%`).first(),
        countScreenshots(env, employee.id, bootstrapToday),
      ]);
      bootstrapSummary.push({
        employeeId: employee.id,
        employeeName: employee.name,
        firstName: employee.first_name || '',
        lastName: employee.last_name || '',
        email: employee.email,
        today: bootstrapToday,
        monthKey: bootstrapMonth,
        todaySeconds: Number(todayRecord?.total_seconds || 0),
        monthlySeconds: Number(monthResult?.total || 0),
        todayScreenshots,
      });
    }

    return json({
      success: true,
      token: sessionToken,
      expiresAt,
      admin: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: 'admin',
        approved: true,
        createdAt: admin.created_at,
        lastActive: now,
      },
      bootstrap: {
        employees: employeesResult.results.map(employeeToPublic),
        pending: pendingResult.results.map(pendingToPublic),
        captureSettings,
        summary: bootstrapSummary,
      },
    });
  }


  // ====================================================
  // EMPLOYEE LOGIN
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/login-employee'
  ) {
    const body =
      await parseBody(
        request
      );


    const email =
      normalizeEmail(
        body.email
      );


    const password =
      String(
        body.password ||
        ''
      );


    if (
      !email ||
      !password
    ) {
      return json(
        {
          success: false,

          error:
            'Email and password are required.',
        },
        400
      );
    }


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE email = ?
            AND password = ?
            AND approved = 1
          LIMIT 1
        `)
        .bind(
          email,
          password
        )
        .first();


    if (!employee) {
      const pending =
        await env.DB
          .prepare(`
            SELECT id
            FROM pending_signups
            WHERE email = ?
            LIMIT 1
          `)
          .bind(
            email
          )
          .first();


      if (pending) {
        return json(
          {
            success: false,

            pending: true,

            error:
              'Your account is waiting for administrator approval.',
          },
          403
        );
      }


      return json(
        {
          success: false,

          error:
            'Invalid email or password.',
        },
        401
      );
    }


    const captureSettings = await getCaptureSettingsRow();

    return json({
      success: true,
      employee: employeeToPublic(employee),
      bootstrap: {
        captureSettings,
      },
    });
  }


  // ====================================================
  // DELETE EMPLOYEE
  // ====================================================

  const employeeDeleteMatch =
    pathname.match(
      /^\/api\/employees\/([^/]+)$/
    );


  if (
    method === 'DELETE' &&
    employeeDeleteMatch
  ) {
    const id =
      decodeURIComponent(
        employeeDeleteMatch[1]
      );


    const employee =
      await env.DB
        .prepare(`
          SELECT id
          FROM employees
          WHERE id = ?
        `)
        .bind(
          id
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    if (
      env.SCREENSHOTS
    ) {
      const keys =
        await listAllScreenshotKeys(
          env,
          id
        );


      for (
        const item of
        keys
      ) {
        await env.SCREENSHOTS.delete(
          item.name
        );
      }
    }


    await env.DB.batch([
      env.DB
        .prepare(`
          DELETE FROM screenshot_index
          WHERE employee_id = ?
        `)
        .bind(
          id
        ),

      env.DB
        .prepare(`
          DELETE FROM tracker_time
          WHERE employee_id = ?
        `)
        .bind(
          id
        ),

      env.DB
        .prepare(`
          DELETE FROM employees
          WHERE id = ?
        `)
        .bind(
          id
        ),
    ]);


    return json({
      success: true,

      message:
        'Employee account removed.',
    });
  }


  // ====================================================
  // PROVISION EMPLOYEE
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/provision-employee'
  ) {
    const body =
      await parseBody(
        request
      );


    const employeeId =
      String(
        body.employeeId ||
        ''
      );


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
        `)
        .bind(
          employeeId
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    return json({
      success: true,

      employeeId:
        employee.id,

      firstName:
        employee.first_name ||
        '',

      lastName:
        employee.last_name ||
        '',

      employeeName:
        employee.name,

      email:
        employee.email,

      dateKey:
        body.dateKey ||
        todayKey(),

      folderPath:
        null,
    });
  }


  // ====================================================
  // LIVE TIMER STATUS (Cloudflare D1)
  if (method === 'POST' && pathname === '/api/tracker-status') {
    const body = await parseBody(request);
    const employeeId = String(body.employeeId || '').trim();
    const status = String(body.status || '').toLowerCase();
    if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
    if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);

    // FEATURE 15: only the device that owns the timer may update live status.
    const deviceInfo = body.deviceId
      ? await heartbeatDevice(env, employeeId, String(body.deviceId), status)
      : null;
    if (deviceInfo && deviceInfo.revoked) {
      return json({ success: true, employeeId, status, ignored: true, device: deviceInfo });
    }

    await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    const updatedAt = new Date().toISOString();
    await env.DB.prepare("INSERT INTO tracker_status (employee_id, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(employee_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at").bind(employeeId, status, updatedAt).run();
    return json({ success: true, employeeId, status, updatedAt, device: deviceInfo });
  }

  if (method === 'GET' && pathname === '/api/admin/tracker-status') {
    await env.DB.prepare("CREATE TABLE IF NOT EXISTS tracker_status (employee_id TEXT PRIMARY KEY, status TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
    const result = await env.DB.prepare("SELECT employee_id, status, updated_at FROM tracker_status").all();
    const now = Date.now();
    const statuses = {};
    for (const row of (result.results || [])) {
      let status = row.status;
      if (status !== 'stopped' && now - new Date(row.updated_at).getTime() > 90000) status = 'stopped';
      statuses[row.employee_id] = { status, updatedAt: row.updated_at };
    }
    return json({ success: true, statuses });
  }
  // FEATURE 14: Admin - timer events of one employee on one IST date, oldest first.
  {
    const trackerEventsMatch = pathname.match(/^\/api\/admin\/tracker-events\/([^/]+)\/([^/]+)$/);
    if (method === 'GET' && trackerEventsMatch) {
      const employeeId = decodeURIComponent(trackerEventsMatch[1]);
      const dateKey = decodeURIComponent(trackerEventsMatch[2]);
      if (!isDateKey(dateKey)) return json({ success: false, error: 'Invalid date.' }, 400);

      await ensureTrackerEventTable(env);
      const result = await env.DB.prepare(`
        SELECT id, event_type, event_at, date_key FROM tracker_events
        WHERE employee_id = ? AND date_key = ?
        ORDER BY event_at ASC, id ASC
      `).bind(employeeId, dateKey).all();

      return json({
        success: true,
        employeeId,
        dateKey,
        events: (result.results || []).map((r) => ({
          id: r.id,
          eventType: r.event_type,
          eventAt: r.event_at,
          dateKey: r.date_key,
        })),
      });
    }
  }

  // ====================================================
  // FEATURE 13: DAILY TASK-WISE WORK TRACKING (Cloudflare D1)
  // Additive only: new tables, new endpoints. Existing timer/screenshot code untouched.
  // ====================================================

  // Feature 17e: current/latest task for an employee (read-only).
  {
    const currentTaskMatch = pathname.match(/^\/api\/task\/current\/([^/]+)$/);
    if (method === 'GET' && currentTaskMatch) {
      const employeeId = decodeURIComponent(currentTaskMatch[1]);
      await ensureTaskTables(env);
      const row = await env.DB.prepare(
        'SELECT task_name, started_at, ended_at FROM task_intervals WHERE employee_id = ? ORDER BY started_at DESC LIMIT 1'
      ).bind(employeeId).first();
      return json({
        success: true,
        taskName: row ? row.task_name : null,
        startedAt: row ? row.started_at : null,
        active: !!(row && !row.ended_at),
      });
    }
  }

  if (method === 'POST' && pathname === '/api/task/sync') {
    const body = await parseBody(request);
    const employeeId = String(body.employeeId || '').trim();
    const status = String(body.status || '').toLowerCase();
    const taskName = normalizeTaskName(body.taskName);

    if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
    if (!['active', 'paused', 'stopped'].includes(status)) return json({ success: false, error: 'Invalid status.' }, 400);
    if (String(body.taskName ?? '').trim().length > TASK_NAME_MAX_LENGTH * 2) return json({ success: false, error: 'Task name is too long.' }, 400);

    const employee = await env.DB.prepare('SELECT id FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first();
    if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

    await ensureTaskTables(env);

    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const wantOpen = status === 'active' && taskName !== '';
    const wantKey = taskName.toLowerCase();

    const openRows = (await env.DB.prepare(
      'SELECT id, task_name, started_at, last_seen_at FROM task_intervals WHERE employee_id = ? AND ended_at IS NULL'
    ).bind(employeeId).all()).results || [];

    const statements = [];
    let keptOpenName = null;

    for (const row of openRows) {
      const lastSeen = Date.parse(row.last_seen_at || row.started_at);
      const stale = nowMs - lastSeen > TASK_STALE_MS;
      if (wantOpen && !stale && keptOpenName === null && String(row.task_name).toLowerCase() === wantKey) {
        statements.push(env.DB.prepare('UPDATE task_intervals SET last_seen_at = ? WHERE id = ?').bind(nowIso, row.id));
        keptOpenName = row.task_name;
      } else {
        const endMs = Math.max(Date.parse(row.started_at), stale ? lastSeen : nowMs);
        statements.push(env.DB.prepare('UPDATE task_intervals SET ended_at = ? WHERE id = ?').bind(new Date(endMs).toISOString(), row.id));
      }
    }

    if (wantOpen && keptOpenName === null) {
      statements.push(env.DB.prepare(
        'INSERT INTO task_intervals (id, employee_id, task_name, started_at, last_seen_at, ended_at) VALUES (?, ?, ?, ?, ?, NULL)'
      ).bind(crypto.randomUUID(), employeeId, taskName, nowIso, nowIso));
      keptOpenName = taskName;
    }

    if (statements.length) {
      try {
        await env.DB.batch(statements); // one transaction: close old + open new, no overlap
      } catch (error) {
        // A concurrent request already opened an interval (unique open-interval index): safe to ignore.
        console.warn('task sync conflict:', error && error.message);
      }
    }

    return json({ success: true, employeeId, status, activeTask: keptOpenName });
  }

  {
    const taskSummaryMatch = pathname.match(/^\/api\/admin\/task-summary\/([^/]+)\/([^/]+)$/);
    if (method === 'GET' && taskSummaryMatch) {
      const employeeId = decodeURIComponent(taskSummaryMatch[1]);
      const dateKey = decodeURIComponent(taskSummaryMatch[2]);
      const bounds = istDayBounds(dateKey);
      if (!bounds) return json({ success: false, error: 'Invalid date.' }, 400);

      await ensureTaskTables(env);
      await ensureActivitySnapshotSchema(env);

      const [dayStart, dayEnd] = bounds;
      const nowMs = Date.now();
      const groups = new Map();
      const group = (name) => {
        const key = normalizeTaskName(name).toLowerCase();
        if (!groups.has(key)) groups.set(key, { taskName: normalizeTaskName(name), ms: 0, screenshots: 0 });
        return groups.get(key);
      };

      const intervals = (await env.DB.prepare(`
        SELECT task_name, started_at, last_seen_at, ended_at FROM task_intervals
        WHERE employee_id = ? AND started_at < ? AND (ended_at IS NULL OR ended_at > ?)
      `).bind(employeeId, new Date(dayEnd).toISOString(), new Date(dayStart).toISOString()).all()).results || [];

      for (const row of intervals) {
        const startMs = Date.parse(row.started_at);
        let endMs;
        if (row.ended_at) {
          endMs = Date.parse(row.ended_at);
        } else {
          const lastSeen = Date.parse(row.last_seen_at || row.started_at);
          endMs = Math.max(startMs, nowMs - lastSeen > TASK_STALE_MS ? lastSeen : nowMs);
        }
        const from = Math.max(startMs, dayStart);
        const to = Math.min(endMs, dayEnd);
        if (Number.isFinite(from) && Number.isFinite(to) && to > from) group(row.task_name).ms += to - from;
      }

      const tagged = (await env.DB.prepare(
        'SELECT task_name, COUNT(*) AS c FROM screenshot_tasks WHERE employee_id = ? AND date_key = ? GROUP BY task_name'
      ).bind(employeeId, dateKey).all()).results || [];
      let taggedTotal = 0;
      for (const row of tagged) {
        group(row.task_name).screenshots += Number(row.c) || 0;
        taggedTotal += Number(row.c) || 0;
      }

      const totalRow = await env.DB.prepare(
        'SELECT COUNT(*) AS c FROM activity_snapshots WHERE employee_id = ? AND date_key = ?'
      ).bind(employeeId, dateKey).first();
      const unassignedScreenshots = Math.max(0, (Number(totalRow?.c) || 0) - taggedTotal);

      const tasks = Array.from(groups.values())
        .map((g) => ({ taskName: g.taskName, seconds: Math.round(g.ms / 1000), screenshots: g.screenshots }))
        .sort((a, b) => b.seconds - a.seconds || a.taskName.localeCompare(b.taskName));

      return json({
        success: true,
        employeeId,
        dateKey,
        tasks,
        unassignedScreenshots,
        totalTaskSeconds: tasks.reduce((sum, t) => sum + t.seconds, 0),
      });
    }
  }

  // TRACKER START / PAUSE / RESUME / STOP EVENT
  // ====================================================

  if (method === 'POST' && pathname === '/api/tracker-event') {
    const body = await parseBody(request);
    const employeeId = String(body.employeeId || '');
    const eventType = String(body.eventType || '').toLowerCase();
    const allowedEvents = new Set(['start', 'pause', 'resume', 'stop']);
    if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
    if (!allowedEvents.has(eventType)) return json({ success: false, error: 'Invalid eventType.' }, 400);

    const employee = await env.DB.prepare(
      'SELECT id, name FROM employees WHERE id = ? LIMIT 1'
    ).bind(employeeId).first();
    if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);

    // FEATURE 14: clients that send a sessionId get validated, duplicate-free events.
    // (Requests without sessionId keep the original behaviour below.)
    const timerSessionId = String(body.sessionId || '').trim().slice(0, 80);
    if (timerSessionId) {
      await ensureTrackerEventTable(env);
      await ensureTimerEventState(env);

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const todayKey = indiaDateKey(new Date(nowMs));

      await env.DB.prepare(
        "INSERT OR IGNORE INTO timer_event_state (employee_id, session_id, state, date_key, last_event_type, last_event_at) VALUES (?, '', 'stopped', '', '', '')"
      ).bind(employeeId).run();
      const row = await env.DB.prepare(
        'SELECT session_id, state, date_key, last_event_type, last_event_at FROM timer_event_state WHERE employee_id = ?'
      ).bind(employeeId).first();

      const sameSession = row.session_id === timerSessionId;
      const sameDay = row.date_key === todayKey;
      let finalType = null;
      let reason = '';

      if (eventType === 'start') {
        if (row.state === 'stopped' || !sameSession || !sameDay) finalType = 'start';
        else if (row.state === 'paused') finalType = 'resume';
        else reason = 'already running';
      } else if (eventType === 'pause') {
        if (row.state === 'running' && sameSession) finalType = 'pause';
        else reason = row.state === 'paused' ? 'already paused' : 'not running';
      } else if (eventType === 'resume') {
        if (row.state === 'paused' && sameSession) finalType = 'resume';
        else reason = row.state === 'running' ? 'already running' : 'not paused';
      } else if (eventType === 'stop') {
        if (row.state !== 'stopped' && sameSession) finalType = 'stop';
        else reason = 'already stopped';
      }

      if (
        finalType &&
        row.last_event_type === finalType &&
        row.last_event_at &&
        nowMs - Date.parse(row.last_event_at) < TIMER_EVENT_DUPLICATE_WINDOW_MS
      ) {
        finalType = null;
        reason = 'duplicate';
      }

      if (!finalType) return json({ success: true, recorded: false, reason });

      const newState = finalType === 'pause' ? 'paused' : finalType === 'stop' ? 'stopped' : 'running';
      const eventId = crypto.randomUUID();

      // Atomic compare-and-swap: only one of several simultaneous identical
      // requests can change the state row, and only that one inserts the event.
      const results = await env.DB.batch([
        env.DB.prepare(`
          UPDATE timer_event_state
          SET session_id = ?, state = ?, date_key = ?, last_event_type = ?, last_event_at = ?
          WHERE employee_id = ? AND state = ? AND session_id = ? AND last_event_at = ?
        `).bind(timerSessionId, newState, todayKey, finalType, nowIso, employeeId, row.state, row.session_id, row.last_event_at),
        env.DB.prepare(`
          INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
          SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0
        `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', finalType, nowIso, todayKey),
      ]);

      const recorded = Number(results?.[1]?.meta?.changes) > 0;
      if (!recorded) return json({ success: true, recorded: false, reason: 'duplicate' });
      return json({
        success: true,
        recorded: true,
        event: { id: eventId, employeeId, eventType: finalType, eventAt: nowIso, dateKey: todayKey },
      });
    }

    await ensureTrackerEventTable(env);
    const eventAt = new Date().toISOString();
    const dateKey = indiaDateKey(new Date(eventAt));
    const eventId = crypto.randomUUID();
    await env.DB.prepare(`
      INSERT INTO tracker_events (id, employee_id, employee_name, event_type, event_at, date_key)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(eventId, employeeId, employee.name || body.employeeName || 'Employee', eventType, eventAt, dateKey).run();
    return json({ success: true, event: { id: eventId, employeeId, eventType, eventAt, dateKey } });
  }

  // ====================================================
  // TRACKER SAVE
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/tracker-time'
  ) {
    const body =
      await parseBody(
        request
      );


    const employeeId =
      String(
        body.employeeId ||
        ''
      );


    if (!employeeId) {
      return json(
        {
          success: false,

          error:
            'employeeId is required.',
        },
        400
      );
    }


    const dateKey =
      isDateKey(
        body.dateKey
      )
        ? String(
            body.dateKey
          )
        : todayKey();


    const incoming =
      Math.max(
        0,

        Math.floor(
          Number(
            body.totalSeconds
          ) ||
          0
        )
      );


    const existing =
      await env.DB
        .prepare(`
          SELECT total_seconds, updated_at
          FROM tracker_time
          WHERE employee_id = ?
            AND date_key = ?
        `)
        .bind(
          employeeId,
          dateKey
        )
        .first();

    const existingSeconds = Math.max(
      0,
      Math.floor(Number(existing?.total_seconds) || 0)
    );

    // Reject stale browser tabs that try to restore a previous day's much
    // larger total after an administrator corrects today's D1 record. A valid
    // running tracker can only advance by elapsed wall-clock time, with a
    // five-minute allowance for timer/network drift.
    if (existing && incoming > existingSeconds) {
      const lastUpdatedMs = Date.parse(String(existing.updated_at || ''));
      const elapsedSeconds = Number.isFinite(lastUpdatedMs)
        ? Math.max(0, Math.floor((Date.now() - lastUpdatedMs) / 1000))
        : 0;
      const maxPlausibleSeconds = existingSeconds + elapsedSeconds + 300;

      if (incoming > maxPlausibleSeconds) {
        return json({
          success: true,
          ignoredStaleUpdate: true,
          employeeId,
          dateKey,
          totalSeconds: existingSeconds,
          warning: 'Ignored a stale tracker total; central daily total remains authoritative.',
        });
      }
    }

    // Totals are monotonic for a given IST day. Corrections are made in D1;
    // after that correction, implausibly high stale client values are rejected
    // by the guard above instead of being merged back into the database.
    const finalSeconds = Math.max(existingSeconds, incoming);


    const updatedAt =
      new Date()
        .toISOString();


    await env.DB
      .prepare(`
        INSERT INTO tracker_time (
          employee_id,
          date_key,
          employee_name,
          total_seconds,
          updated_at
        )
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(employee_id, date_key)
        DO UPDATE SET
          employee_name = excluded.employee_name,
          total_seconds = excluded.total_seconds,
          updated_at = excluded.updated_at
      `)
      .bind(
        employeeId,
        dateKey,
        body.employeeName ||
          'Employee',
        finalSeconds,
        updatedAt
      )
      .run();


    return json({
      success: true,

      employeeId,

      dateKey,

      totalSeconds:
        finalSeconds,
    });
  }


  // ====================================================
  // TRACKER BY DATE
  // ====================================================

  const trackerDateMatch =
    pathname.match(
      /^\/api\/tracker-time\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
    );


  if (
    method === 'GET' &&
    trackerDateMatch
  ) {
    const employeeId =
      decodeURIComponent(
        trackerDateMatch[1]
      );


    const dateKey =
      trackerDateMatch[2];


    const record =
      await env.DB
        .prepare(`
          SELECT *
          FROM tracker_time
          WHERE employee_id = ?
            AND date_key = ?
        `)
        .bind(
          employeeId,
          dateKey
        )
        .first();


    return json({
      success: true,

      employeeId,

      dateKey,

      totalSeconds:
        Number(
          record
            ?.total_seconds ||
          0
        ),

      updatedAt:
        record
          ?.updated_at ||
        null,
    });
  }


  // ====================================================
  // TRACKER HISTORY
  // ====================================================

  const trackerHistoryMatch =
    pathname.match(
      /^\/api\/tracker-time\/([^/]+)$/
    );


  if (
    method === 'GET' &&
    trackerHistoryMatch
  ) {
    const employeeId =
      decodeURIComponent(
        trackerHistoryMatch[1]
      );


    const result =
      await env.DB
        .prepare(`
          SELECT *
          FROM tracker_time
          WHERE employee_id = ?
          ORDER BY date_key DESC
        `)
        .bind(
          employeeId
        )
        .all();


    const records =
      result.results.map(
        (row) => ({
          dateKey:
            row.date_key,

          totalSeconds:
            Number(
              row.total_seconds ||
              0
            ),

          updatedAt:
            row.updated_at,
        })
      );


    const totalSeconds =
      records.reduce(
        (
          total,
          record
        ) =>
          total +
          record.totalSeconds,

        0
      );


    return json({
      success: true,

      employeeId,

      employeeName:
        result.results[0]
          ?.employee_name ||
        '',

      records,

      totalSeconds,
    });
  }


  // ====================================================
  // MONTH TRACKER
  // ====================================================

  const monthMatch =
    pathname.match(
      /^\/api\/tracker-month\/([^/]+)\/(\d{4}-\d{2})$/
    );


  if (
    method === 'GET' &&
    monthMatch
  ) {
    const employeeId =
      decodeURIComponent(
        monthMatch[1]
      );


    const selectedMonth =
      monthMatch[2];


    const result =
      await env.DB
        .prepare(`
          SELECT *
          FROM tracker_time
          WHERE employee_id = ?
            AND date_key LIKE ?
          ORDER BY date_key
        `)
        .bind(
          employeeId,
          `${selectedMonth}%`
        )
        .all();


    const records =
      result.results.map(
        (row) => ({
          dateKey:
            row.date_key,

          totalSeconds:
            Number(
              row.total_seconds ||
              0
            ),
        })
      );


    return json({
      success: true,

      employeeId,

      monthKey:
        selectedMonth,

      totalSeconds:
        records.reduce(
          (
            total,
            item
          ) =>
            total +
            item.totalSeconds,

          0
        ),

      records,
    });
  }



  // ====================================================
  // SCREENSHOT ACTIVITY SNAPSHOT SAVE / READ
  // Counts only; never accepts or stores typed keyboard text.
  // screenshotKey should be the stable screenshot fileName.
  // ====================================================

  if (method === 'POST' && pathname === '/api/activity-snapshot') {
    const body = await parseBody(request);
    const employeeId = String(body.employeeId || '').trim();
    const dateKey = String(body.dateKey || '');
    const screenshotKey = safeFileName(String(body.screenshotKey || body.fileName || ''), '');
    const capturedAt = String(body.capturedAt || new Date().toISOString());
    const employee = employeeId
      ? await env.DB.prepare('SELECT id, name FROM employees WHERE id = ? LIMIT 1').bind(employeeId).first()
      : null;

    if (!employeeId) return json({ success: false, error: 'employeeId is required.' }, 400);
    if (!employee) return json({ success: false, error: 'Employee not found.' }, 404);
    if (!isDateKey(dateKey)) return json({ success: false, error: 'Valid dateKey (YYYY-MM-DD) is required.' }, 400);
    if (!screenshotKey) return json({ success: false, error: 'screenshotKey or fileName is required.' }, 400);
    if (!Number.isFinite(Date.parse(capturedAt))) return json({ success: false, error: 'capturedAt must be a valid timestamp.' }, 400);

    const toCount = (value) => {
      const number = Number(value);
      return Number.isFinite(number) ? Math.max(0, Math.min(1000000000, Math.floor(number))) : 0;
    };
    const mouseMoves = toCount(body.mouseMoves);
    const mouseClicks = toCount(body.mouseClicks);
    const keyPresses = toCount(body.keyPresses);
    const activeSeconds = toCount(body.activeSeconds);
const trackedSeconds = toCount(body.trackedSeconds);
    const createdAt = new Date().toISOString();

    // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
    await ensureActivitySnapshotSchema(env);
    await env.DB.prepare(`
      INSERT INTO activity_snapshots (
       id, employee_id, employee_name, date_key, screenshot_key,
captured_at, mouse_moves, mouse_clicks, key_presses,
active_seconds, tracked_seconds, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(employee_id, date_key, screenshot_key)
      DO UPDATE SET
        employee_name = excluded.employee_name,
        captured_at = excluded.captured_at,
        mouse_moves = excluded.mouse_moves,
mouse_clicks = excluded.mouse_clicks,
key_presses = excluded.key_presses,
active_seconds = excluded.active_seconds,
tracked_seconds = excluded.tracked_seconds
    `).bind(
      crypto.randomUUID(), employeeId, employee.name || 'Employee', dateKey,
      screenshotKey, capturedAt, mouseMoves, mouseClicks, keyPresses, activeSeconds, trackedSeconds, createdAt
    ).run();

    // Feature 13: remember which task was active for this screenshot.
    // Best-effort: a failure here must never break the snapshot save above.
    const snapshotTask = normalizeTaskName(body.taskName);
    if (snapshotTask) {
      try {
        await ensureTaskTables(env);
        await env.DB.prepare(`
          INSERT INTO screenshot_tasks (employee_id, date_key, screenshot_key, task_name)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(employee_id, date_key, screenshot_key) DO UPDATE SET task_name = excluded.task_name
        `).bind(employeeId, dateKey, screenshotKey, snapshotTask).run();
      } catch (taskError) {
        console.warn('screenshot task tag failed:', taskError && taskError.message);
      }
    }

    return json({
      success: true,
      employeeId,
      dateKey,
      screenshotKey,
      capturedAt,
      activityCounts: { mouseMoves, mouseClicks, keyPresses },
    });
  }

  const activitySnapshotsMatch = pathname.match(
    /^\/api\/activity-snapshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
  );

  if (method === 'GET' && activitySnapshotsMatch) {
    const employeeId = decodeURIComponent(activitySnapshotsMatch[1]);
    const dateKey = activitySnapshotsMatch[2];
    // await env.DB.prepare(ACTIVITY_SNAPSHOT_TABLE_SQL).run();
    await ensureActivitySnapshotSchema(env);
    const result = await env.DB.prepare(`
      SELECT screenshot_key AS screenshotKey, captured_at AS capturedAt,
       mouse_moves AS mouseMoves, mouse_clicks AS mouseClicks,
       key_presses AS keyPresses,
       active_seconds AS activeSeconds,
       tracked_seconds AS trackedSeconds
      FROM activity_snapshots
      WHERE employee_id = ? AND date_key = ?
      ORDER BY captured_at DESC
    `).bind(employeeId, dateKey).all();

    return json({
      success: true,
      employeeId,
      dateKey,
      // snapshots: (result.results || []).map((row) => ({
      //   ...row,
      //   mouseMoves: Number(row.mouseMoves || 0),
      //   mouseClicks: Number(row.mouseClicks || 0),
      //   keyPresses: Number(row.keyPresses || 0),
      // })),

snapshots: (result.results || []).map((row) => {
  const activeSeconds = Number(row.activeSeconds || 0);
  const trackedSeconds = Number(row.trackedSeconds || 0);

  const activityPercent = trackedSeconds > 0
    ? Math.min(100, Math.round((activeSeconds / trackedSeconds) * 100))
    : 0;

  return {
    ...row,
    mouseMoves: Number(row.mouseMoves || 0),
    mouseClicks: Number(row.mouseClicks || 0),
    keyPresses: Number(row.keyPresses || 0),
    activeSeconds,
    trackedSeconds,
    activityPercent,
  };
}),

    });
  }

  // ====================================================
  // ACTIVITY HISTORY
  // ====================================================

  const activityHistoryMatch =
    pathname.match(
      /^\/api\/activity-history\/([^/]+)$/
    );


  if (
    method === 'GET' &&
    activityHistoryMatch
  ) {
    const employeeId =
      decodeURIComponent(
        activityHistoryMatch[1]
      );


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
          LIMIT 1
        `)
        .bind(
          employeeId
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    const trackerResult =
      await env.DB
        .prepare(`
          SELECT
            date_key,
            total_seconds
          FROM tracker_time
          WHERE employee_id = ?
          ORDER BY date_key DESC
        `)
        .bind(
          employeeId
        )
        .all();


    const byDate =
      new Map();


    for (
      const row of
      trackerResult.results
    ) {
      byDate.set(
        row.date_key,
        {
          dateKey:
            row.date_key,

          totalSeconds:
            Number(
              row.total_seconds ||
              0
            ),

          screenshotCount:
            0,
        }
      );
    }


    // Screenshot count comes from D1.
    // No KV list() call.

    const screenshotCounts =
      await env.DB
        .prepare(`
          SELECT
            date_key,
            COUNT(*) AS screenshot_count
          FROM screenshot_index
          WHERE employee_id = ?
          GROUP BY date_key
        `)
        .bind(
          employeeId
        )
        .all();


    for (
      const row of
      screenshotCounts.results ||
      []
    ) {
      const dateKey =
        row.date_key;


      if (
        !isDateKey(
          dateKey
        )
      ) {
        continue;
      }


      if (
        !byDate.has(
          dateKey
        )
      ) {
        byDate.set(
          dateKey,
          {
            dateKey,

            totalSeconds:
              0,

            screenshotCount:
              0,
          }
        );
      }


      byDate.get(
        dateKey
      ).screenshotCount =
        Number(
          row.screenshot_count ||
          0
        );
    }


    // Merge admin-approved Forgotten Time (separate from actual tracked time).
    const approvedByDate =
      await getApprovedForgottenByDate(
        env,
        employeeId
      );

    for (const [dateKey, approved] of approvedByDate) {
      if (!isDateKey(dateKey)) {
        continue;
      }

      if (!byDate.has(dateKey)) {
        byDate.set(dateKey, {
          dateKey,
          totalSeconds: 0,
          screenshotCount: 0,
        });
      }
    }

    // Daily activity totals for the report (read-only; from activity_snapshots).
    try {
      const activityTotals = await env.DB
        .prepare(`
          SELECT
            date_key,
            SUM(active_seconds) AS active_seconds,
            SUM(tracked_seconds) AS tracked_seconds,
            SUM(mouse_moves) AS mouse_moves,
            SUM(mouse_clicks) AS mouse_clicks,
            SUM(key_presses) AS key_presses
          FROM activity_snapshots
          WHERE employee_id = ?
          GROUP BY date_key
        `)
        .bind(employeeId)
        .all();

      for (const row of activityTotals.results || []) {
        const rec = byDate.get(row.date_key);
        if (!rec) continue;
        rec.activeSeconds = Number(row.active_seconds || 0);
        rec.trackedSeconds = Number(row.tracked_seconds || 0);
        rec.mouseMoves = Number(row.mouse_moves || 0);
        rec.mouseClicks = Number(row.mouse_clicks || 0);
        rec.keyPresses = Number(row.key_presses || 0);
      }
    } catch (error) {
      console.error('activity totals failed', error);
    }

    for (const record of byDate.values()) {
      record.approvedSeconds =
        approvedByDate.get(record.dateKey) || 0;
    }

    const records =
      Array.from(
        byDate.values()
      )
        .sort(
          (
            a,
            b
          ) =>
            b.dateKey
              .localeCompare(
                a.dateKey
              )
        );


    return json({
      success: true,

      employee:
        employeeToPublic(
          employee
        ),

      records,
    });
  }


  // ====================================================
  // ACTIVITY FOR DATE
  // ====================================================

  const activityMatch =
    pathname.match(
      /^\/api\/activity\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
    );


  if (
    method === 'GET' &&
    activityMatch
  ) {
    const employeeId =
      decodeURIComponent(
        activityMatch[1]
      );


    const dateKey =
      activityMatch[2];


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
          LIMIT 1
        `)
        .bind(
          employeeId
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    const record =
      await env.DB
        .prepare(`
          SELECT total_seconds
          FROM tracker_time
          WHERE employee_id = ?
            AND date_key = ?
          LIMIT 1
        `)
        .bind(
          employeeId,
          dateKey
        )
        .first();


    const screenshotRows =
      await env.DB
        .prepare(`
          SELECT *
          FROM screenshot_index
          WHERE employee_id = ?
            AND date_key = ?
          ORDER BY uploaded_at DESC
        `)
        .bind(
          employeeId,
          dateKey
        )
        .all();


    const items =
      (
        screenshotRows.results ||
        []
      )
        .map(
          (row) => ({
            id:
              row.storage_key,

            fileName:
              row.file_name,

            userId:
              employee.id,

            userName:
              employee.name,

            employeeId:
              employee.id,

            employeeName:
              employee.name,

            email:
              employee.email,

            dateKey,

            uploadedAt:
              row.uploaded_at,

            localUrl:
              `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
                row.storage_key
              )}`,

            filePath:
              row.storage_key,
          })
        );


    return json({
      success: true,

      employee:
        employeeToPublic(
          employee
        ),

      dateKey,

      totalSeconds:
        Number(
          record
            ?.total_seconds ||
          0
        ),

      approvedSeconds:
        (await getApprovedForgottenByDate(env, employeeId)).get(dateKey) || 0,

      screenshotCount:
        items.length,

      screenshots:
        items,
    });
  }


  // ====================================================
  // ADMIN ACTIVITY SUMMARY
  // ====================================================

  if (
    method === 'GET' &&
    pathname ===
      '/api/admin/activity-summary'
  ) {
    const today =
      indiaDateKey();


    const requestedMonth =
      String(
        url.searchParams.get(
          'month'
        ) ||
        ''
      );


    const selectedMonth =
      /^\d{4}-\d{2}$/.test(
        requestedMonth
      )
        ? requestedMonth
        : monthKey();


    const employeesResult =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE approved = 1
          ORDER BY created_at DESC
        `)
        .all();


    const summaries =
      [];

    for (
      const employee of
      employeesResult.results
    ) {
      const todayRecord =
        await env.DB
          .prepare(`
            SELECT total_seconds
            FROM tracker_time
            WHERE employee_id = ?
              AND date_key = ?
            LIMIT 1
          `)
          .bind(
            employee.id,
            today
          )
          .first();


      const monthResult =
        await env.DB
          .prepare(`
            SELECT
              COALESCE(
                SUM(total_seconds),
                0
              ) AS total
            FROM tracker_time
            WHERE employee_id = ?
              AND date_key LIKE ?
          `)
          .bind(
            employee.id,
            `${selectedMonth}%`
          )
          .first();


      const todayScreenshots =
        await countScreenshots(
          env,
          employee.id,
          today
        );


      summaries.push({
        employeeId:
          employee.id,

        employeeName:
          employee.name,

        firstName:
          employee.first_name ||
          '',

        lastName:
          employee.last_name ||
          '',

        email:
          employee.email,

        today,

        monthKey:
          selectedMonth,

        todaySeconds:
          Number(
            todayRecord
              ?.total_seconds ||
            0
          ),

        monthlySeconds:
          Number(
            monthResult
              ?.total ||
            0
          ),

        todayScreenshots,
      });
    }


    // Add admin-approved Forgotten Time to today / month totals.
    for (const summary of summaries) {
      const approvedByDate =
        await getApprovedForgottenByDate(
          env,
          summary.employeeId
        );

      let monthApproved = 0;

      for (const [dateKey, approved] of approvedByDate) {
        if (String(dateKey).startsWith(selectedMonth)) {
          monthApproved += approved;
        }
      }

      summary.todaySeconds =
        (Number(summary.todaySeconds) || 0) +
        (approvedByDate.get(today) || 0);

      summary.monthlySeconds =
        (Number(summary.monthlySeconds) || 0) +
        monthApproved;
    }


    return json({
      success: true,

      today,

      monthKey:
        selectedMonth,

      employees:
        summaries,
    });
  }


  // ====================================================
  // CAPTURE SETTINGS GET
  // ====================================================

  if (
    method === 'GET' &&
    pathname ===
      '/api/capture-settings'
  ) {
    const row =
      await env.DB
        .prepare(`
          SELECT *
          FROM capture_settings
          WHERE id = 1
        `)
        .first();


    return json({
      success: true,

      settings: {
        captureMode:
          row?.capture_mode ||
          'random_count_window',

        captureWindowSeconds:
          Number(
            row
              ?.capture_window_seconds ||
            600
          ),

        screenshotsPerWindow:
          Number(
            row
              ?.screenshots_per_window ||
            5
          ),

        presetId:
          row?.preset_id ||
          '10m-5',

        lockIntervalForEmployees:
          Boolean(
            row
              ?.lock_interval_for_employees ??
            1
          ),

        captureIntervalSeconds:
          Number(
            row
              ?.capture_window_seconds ||
            600
          ),

        autoCaptureIntervalMinutes:
          Math.max(
            1,

            Math.round(
              Number(
                row
                  ?.capture_window_seconds ||
                600
              ) /
              60
            )
          ),

        allowedIntervals: [
          10,
          60,
          120,
          300,
          600,
          900,
        ],

        updatedAt:
          row
            ?.updated_at ||
          null,
      },
    });
  }


  // ====================================================
  // CAPTURE SETTINGS SAVE
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/capture-settings'
  ) {
    const body =
      await parseBody(
        request
      );


    let windowSeconds =
      Math.floor(
        Number(
          body.captureWindowSeconds ||
          body.captureIntervalSeconds ||
          600
        )
      );


    let screenshots =
      Math.floor(
        Number(
          body.screenshotsPerWindow ||
          5
        )
      );


    windowSeconds =
      Math.max(
        5,

        Math.min(
          windowSeconds,
          86400
        )
      );


    screenshots =
      Math.max(
        1,

        Math.min(
          screenshots,
          500
        )
      );


    const presetId =
      String(
        body.presetId ||
        'custom'
      );


    const locked =
      body.lockIntervalForEmployees ===
      false
        ? 0
        : 1;


    const updatedAt =
      new Date()
        .toISOString();


    await env.DB
      .prepare(`
        INSERT INTO capture_settings (
          id,
          capture_mode,
          capture_window_seconds,
          screenshots_per_window,
          preset_id,
          lock_interval_for_employees,
          updated_at
        )
        VALUES (1, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id)
        DO UPDATE SET
          capture_mode = excluded.capture_mode,
          capture_window_seconds = excluded.capture_window_seconds,
          screenshots_per_window = excluded.screenshots_per_window,
          preset_id = excluded.preset_id,
          lock_interval_for_employees = excluded.lock_interval_for_employees,
          updated_at = excluded.updated_at
      `)
      .bind(
        'random_count_window',
        windowSeconds,
        screenshots,
        presetId,
        locked,
        updatedAt
      )
      .run();


    return json({
      success: true,

      settings: {
        captureMode:
          'random_count_window',

        captureWindowSeconds:
          windowSeconds,

        screenshotsPerWindow:
          screenshots,

        presetId,

        lockIntervalForEmployees:
          Boolean(
            locked
          ),

        captureIntervalSeconds:
          windowSeconds,

        autoCaptureIntervalMinutes:
          Math.max(
            1,

            Math.round(
              windowSeconds /
              60
            )
          ),

        allowedIntervals: [
          10,
          60,
          120,
          300,
          600,
          900,
        ],

        updatedAt,
      },
    });
  }


  // ====================================================
  // SCREENSHOT UPLOAD - KV + D1 INDEX
  // ====================================================

  if (
    method === 'POST' &&
    pathname ===
      '/api/upload-screenshot'
  ) {
    if (!isScreenshotUploadWindowOpen()) {
      return json({
        success: false,
        paused: true,
        error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
      }, 429);
    }

    if (
      !env.SCREENSHOTS
    ) {
      return json(
        {
          success: false,

          screenshotStorageDisabled:
            true,

          error:
            'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
        },
        501
      );
    }


    const form =
      await request.formData();


    const file =
      form.get(
        'file'
      );


    const employeeId =
      String(
        form.get(
          'employeeId'
        ) ||
        ''
      ).trim();


    const requestedFileName =
      String(
        form.get(
          'fileName'
        ) ||
        ''
      ).trim();


    const requestedDateKey =
      String(
        form.get(
          'dateKey'
        ) ||
        ''
      ).trim();


    if (!employeeId) {
      return json(
        {
          success: false,

          error:
            'employeeId is required.',
        },
        400
      );
    }


    if (
      !(
        file instanceof
        File
      )
    ) {
      return json(
        {
          success: false,

          error:
            'Screenshot file is required.',
        },
        400
      );
    }


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
          LIMIT 1
        `)
        .bind(
          employeeId
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    const stored = await storeScreenshot(
      env,
      employee,
      file,
      requestedFileName,
      requestedDateKey,
      url.origin
    );

    return json({
      success: true,
      ...stored,
    });
  }

  // ====================================================
  // SCREENSHOT BATCH UPLOAD - HOURLY QUEUE
  // ====================================================

  if (
    method === 'POST' &&
    pathname === '/api/upload-screenshot-batch'
  ) {
    if (!isScreenshotUploadWindowOpen()) {
      return json({
        success: false,
        paused: true,
        error: 'Screenshot sharing is paused outside 08:30 AMâ€“08:30 PM IST.',
      }, 429);
    }

    if (!env.SCREENSHOTS) {
      return json({
        success: false,
        screenshotStorageDisabled: true,
        error: 'Screenshot KV binding is missing. Add the SCREENSHOTS KV namespace binding in wrangler.jsonc.',
      }, 501);
    }

    const form = await request.formData();
    let files = form.getAll('files').filter((value) => value instanceof File);
    let metadata = [];

    try {
      const parsed = JSON.parse(String(form.get('metadata') || '[]'));
      metadata = Array.isArray(parsed) ? parsed : [];
    } catch {
      return json({ success: false, error: 'Invalid screenshot batch metadata.' }, 400);
    }

    if (!files.length || !metadata.length || files.length !== metadata.length) {
      return json({
        success: false,
        error: 'Screenshot batch is empty or metadata does not match the file count.',
      }, 400);
    }

    const uploadedIds = [];
    const failed = [];
    const pending = [];
    const employeeCache = new Map();

    // Anything beyond the cap is simply not processed. It is NOT reported as
    // uploaded, so the browser keeps it in its queue for the next run.
    const deferredCount = Math.max(0, files.length - MAX_FILES_PER_BATCH_REQUEST);
    if (deferredCount > 0) {
      files = files.slice(0, MAX_FILES_PER_BATCH_REQUEST);
    }

    for (let index = 0; index < files.length; index += 1) {
      const item = metadata[index] || {};
      const employeeId = String(item.employeeId || '').trim();
      const queueId = String(item.queueId || '').trim();

      if (!employeeId || !queueId) {
        failed.push({ queueId, error: 'employeeId and queueId are required.' });
        continue;
      }

      let employee = employeeCache.get(employeeId);
      if (employee === undefined) {
        employee = await env.DB
          .prepare(`SELECT * FROM employees WHERE id = ? LIMIT 1`)
          .bind(employeeId)
          .first();
        employeeCache.set(employeeId, employee || null);
      }

      if (!employee) {
        failed.push({ queueId, error: 'Employee not found.' });
        continue;
      }

      pending.push({
        queueId,
        employee,
        file: files[index],
        requestedFileName: String(item.fileName || files[index].name || ''),
        requestedDateKey: String(item.dateKey || ''),
      });
    }

    if (pending.length > 0) {
      try {
        await storeScreenshotBundle(env, pending);
        for (const entry of pending) uploadedIds.push(entry.queueId);
      } catch (error) {
        const rawMessage = String(error?.message || error || 'Screenshot upload failed.');
        const quotaExceeded = /KV put\(\) limit exceeded|daily.*write.*limit|write.*limit.*exceeded|limit exceeded/i.test(rawMessage);
        const safeMessage = quotaExceeded
          ? 'Cloudflare KV daily write limit is exhausted. Screenshot remains queued on this employee device and can upload after the daily quota resets.'
          : rawMessage;
        console.error('Screenshot batch upload failed:', safeMessage);
        for (const entry of pending) {
          failed.push({ queueId: entry.queueId, error: safeMessage, quotaExceeded });
        }
      }
    }

    if (failed.length > 0) {
      await logUploadError(
        env,
        metadata.map((item) => String(item?.employeeId || '')),
        failed[0]?.error || 'Screenshot upload failed.',
        failed.length,
        uploadedIds.length
      );
    }

    const kvQuotaExceeded = failed.length > 0 && failed.every((item) => item.quotaExceeded);
    return json({
      success: uploadedIds.length > 0 || failed.length === 0,
      uploadedIds,
      uploadedCount: uploadedIds.length,
      failedCount: failed.length,
      deferredCount,
      quotaExceeded: kvQuotaExceeded,
      retryAfterUtc: kvQuotaExceeded ? '00:00 UTC (daily quota reset; 05:30 IST)' : null,
      failed,
    }, uploadedIds.length || failed.length === 0 ? 200 : (kvQuotaExceeded ? 429 : 500));
  }


  // ====================================================
  // VERSION + UPLOAD DIAGNOSTICS (open in a browser)
  // ====================================================

  if (method === 'GET' && pathname === '/api/version') {
    return json({ success: true, build: BUILD_ID });
  }

  if (method === 'GET' && pathname === '/api/upload-diagnostics') {
    await ensureScreenshotIndex(env);

    const todayStart = new Date(`${todayKey()}T00:00:00+05:30`).toISOString();

    const perEmployee = await env.DB
      .prepare(`
        SELECT employee_id, employee_name,
               COUNT(*) AS screenshots_today,
               MAX(uploaded_at) AS last_upload_utc
        FROM screenshot_index
        WHERE uploaded_at >= ?
        GROUP BY employee_id
      `)
      .bind(todayStart)
      .all();

    const errors = await env.DB
      .prepare(`
        SELECT at, employee_id, message, failed_count, uploaded_count
        FROM upload_errors
        ORDER BY id DESC
        LIMIT 20
      `)
      .all();

    return json({
      success: true,
      build: BUILD_ID,
      nowUtc: new Date().toISOString(),
      todayIst: todayKey(),
      uploadedToday: perEmployee.results || [],
      recentUploadErrors: errors.results || [],
    });
  }


  // ====================================================
  // SYNC FEED - used by local-sync.js
  // Returns ONLY screenshots uploaded after the given cursor.
  // D1 rows read per call = rows returned (0 when nothing is new),
  // instead of re-listing every screenshot of every employee.
  // ====================================================

  if (
    method === 'GET' &&
    pathname === '/api/sync/screenshots'
  ) {
    await ensureScreenshotIndex(env);

    const sinceRaw = String(url.searchParams.get('since') || '');
    const since = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(sinceRaw)
      ? sinceRaw
      : '1970-01-01T00:00:00.000Z';
    const afterId = String(url.searchParams.get('afterId') || '');
    const limit = Math.min(
      Math.max(Number(url.searchParams.get('limit')) || 200, 1),
      500
    );

    const result = await env.DB
      .prepare(`
        SELECT
          id, employee_id, employee_name, email,
          date_key, file_name, storage_key, uploaded_at
        FROM screenshot_index
        WHERE uploaded_at >= ?1
          AND (uploaded_at > ?1 OR id > ?2)
        ORDER BY uploaded_at ASC, id ASC
        LIMIT ?3
      `)
      .bind(since, afterId, limit + 1)
      .all();

    const rows = result.results || [];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return json({
      success: true,
      hasMore,
      items: page.map((row) => ({
        id: row.id,
        employeeId: row.employee_id,
        employeeName: row.employee_name || '',
        email: row.email || '',
        dateKey: row.date_key,
        fileName: row.file_name,
        uploadedAt: row.uploaded_at,
        localUrl: `${url.origin}/api/screenshot-file?key=${encodeURIComponent(row.storage_key)}`,
      })),
    });
  }


  // ====================================================
  // SCREENSHOT BINARY FILE
  // ====================================================

  if (
    method === 'GET' &&
    pathname ===
      '/api/screenshot-file'
  ) {
    if (
      !env.SCREENSHOTS
    ) {
      return new Response(
        'Screenshot storage is disabled.',
        {
          status: 404,
        }
      );
    }


    const key =
      url.searchParams.get(
        'key'
      );


    if (!key) {
      return new Response(
        'Missing screenshot key.',
        {
          status: 400,
        }
      );
    }


    const result =
      await env.SCREENSHOTS
        .getWithMetadata(
          key,
          'arrayBuffer'
        );

    let body = result.value;
    let contentType = result.metadata?.contentType || 'image/webp';

    // Screenshots uploaded in a batch live inside one shared KV object.
    if (!body) {
      const row = await env.DB
        .prepare(`
          SELECT bundle_key, bundle_offset, bundle_length, content_type
          FROM screenshot_index
          WHERE storage_key = ?
          LIMIT 1
        `)
        .bind(key)
        .first()
        .catch(() => null);

      if (row?.bundle_key) {
        const bundle = await env.SCREENSHOTS.get(row.bundle_key, {
          type: 'arrayBuffer',
          cacheTtl: 3600,
        });
        if (bundle) {
          const start = Number(row.bundle_offset || 0);
          body = bundle.slice(start, start + Number(row.bundle_length || 0));
          contentType = row.content_type || contentType;
        }
      }
    }

    if (!body) {
      return new Response(
        'Screenshot not found.',
        {
          status: 404,
        }
      );
    }

    return new Response(
      body,
      {
        status: 200,

        headers: {
          'Content-Type': contentType,

          // Screenshots never change, so let the browser keep them.
          'Cache-Control':
            'private, max-age=86400',

          'Access-Control-Allow-Origin':
            '*',
        },
      }
    );
  }


  // ====================================================
  // SCREENSHOT LIST - D1
  // ====================================================

  const screenshotsMatch =
    pathname.match(
      /^\/api\/screenshots\/([^/]+)\/(\d{4}-\d{2}-\d{2})$/
    );


  if (
    method === 'GET' &&
    screenshotsMatch
  ) {
    const employeeId =
      decodeURIComponent(
        screenshotsMatch[1]
      );


    const dateKey =
      screenshotsMatch[2];


    const employee =
      await env.DB
        .prepare(`
          SELECT *
          FROM employees
          WHERE id = ?
          LIMIT 1
        `)
        .bind(
          employeeId
        )
        .first();


    if (!employee) {
      return json(
        {
          success: false,

          error:
            'Employee not found.',
        },
        404
      );
    }


    const result =
      await env.DB
        .prepare(`
          SELECT *
          FROM screenshot_index
          WHERE employee_id = ?
            AND date_key = ?
          ORDER BY uploaded_at DESC
        `)
        .bind(
          employeeId,
          dateKey
        )
        .all();


    const items =
      (
        result.results ||
        []
      )
        .map(
          (row) => ({
            fileName:
              row.file_name,

            filePath:
              row.storage_key,

            employeeId,

            employeeName:
              employee.name,

            email:
              employee.email,

            monthFolder:
              dateKey.slice(
                0,
                7
              ),

            dateKey,

            localUrl:
              `${url.origin}/api/screenshot-file?key=${encodeURIComponent(
                row.storage_key
              )}`,

            uploadedAt:
              row.uploaded_at,
          })
        );


    return json({
      success: true,

      employeeId,

      employeeName:
        employee.name,

      email:
        employee.email,

      monthFolder:
        dateKey.slice(
          0,
          7
        ),

      dateKey,

      screenshotCount:
        items.length,

      files:
        items.map(
          (item) =>
            item.fileName
        ),

      items,
    });
  }


  // ====================================================
  // DELETE SCREENSHOT
  // ====================================================

  if (
    method === 'DELETE' &&
    pathname ===
      '/api/screenshot'
  ) {
    if (
      !env.SCREENSHOTS
    ) {
      return json(
        {
          success: false,

          error:
            'Screenshot storage is disabled.',
        },
        501
      );
    }


    const body =
      await parseBody(
        request
      );


    const filePath =
      String(
        body.filePath ||
        body.fileId ||
        ''
      ).trim();


    if (!filePath) {
      return json(
        {
          success: false,

          error:
            'filePath is required.',
        },
        400
      );
    }


    await env.SCREENSHOTS.delete(
      filePath
    );


    await env.DB
      .prepare(`
        DELETE FROM screenshot_index
        WHERE storage_key = ?
      `)
      .bind(
        filePath
      )
      .run();


    return json({
      success: true,

      message:
        'Screenshot deleted.',
    });
  }


  // ====================================================
  // API NOT FOUND
  // ====================================================

  return json(
    {
      success: false,

      error:
        `API endpoint not found: ${method} ${pathname}`,
    },
    404
  );
}


// ====================================================
// WORKER
// ====================================================

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(
      purgeOldScreenshots(env)
        .then((info) => console.log('Purge finished:', JSON.stringify(info)))
        .catch((error) => console.error('Purge failed:', error))
    );
  },

  async fetch(
    request,
    env
  ) {
    const url =
      new URL(
        request.url
      );


    if (
      url.pathname.startsWith(
        '/api/'
      )
    ) {
      try {
        return await handleApi(
          request,
          env
        );

      } catch (
        error
      ) {
        console.error(
          'Worker API error:',
          error
        );


        return json(
          {
            success: false,

            error:
              error
                ?.message ||
              'Internal server error.',
          },
          500
        );
      }
    }


    return env.ASSETS.fetch(
      request
    );
  },
};
