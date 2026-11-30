// ======================================================
// BROADCAST MESSAGES (11th feature) - Cloudflare Worker (D1)
// Tables: broadcast_messages, broadcast_acks
// (see migrations/002_broadcast_messages.sql)
//
// Admin:    POST /api/admin/broadcasts
//           GET  /api/admin/broadcasts[?includeArchived=1]
//           GET  /api/admin/broadcasts/:id/status
//           POST /api/admin/broadcasts/:id/archive
// Employee: GET  /api/broadcasts/pending/:employeeId
//           POST /api/broadcasts/:id/acknowledge   { employeeId }
//
// Admin routes follow the same convention as the existing
// /api/admin/forgotten-time routes (no session check).
// ======================================================

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'Content-Type, Authorization, ngrok-skip-browser-warning',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
};

const reply = (data, status = 200) =>
  Response.json(data, { status, headers: CORS_HEADERS });

const fail = (error, status = 400) =>
  reply({ success: false, error }, status);

const PRIORITIES = new Set(['general', 'urgent']);
const MAX_TITLE = 150;
const MAX_MESSAGE = 4000;
const MAX_PENDING = 20;

const readBody = async (request) => {
  try {
    return (await request.json()) || {};
  } catch {
    return {};
  }
};

const rowToMessage = (row) => ({
  id: row.id,
  title: row.title,
  message: row.message,
  priority: row.priority === 'urgent' ? 'urgent' : 'general',
  status: row.status === 'archived' ? 'archived' : 'published',
  createdAt: row.created_at,
  archivedAt: row.archived_at || null,
  ackCount: Number(row.ack_count) || 0,
});

const approvedEmployee = (env, employeeId) =>
  env.DB.prepare(
    `SELECT id FROM employees WHERE id = ? AND approved = 1 LIMIT 1`
  )
    .bind(String(employeeId || ''))
    .first();

// ---------------- admin ----------------

async function createBroadcast(request, env) {
  const body = await readBody(request);
  const title = String(body.title || '').trim();
  const message = String(body.message || '').trim();
  const priority = String(body.priority || 'general').toLowerCase();

  if (!title) return fail('Announcement title is required.');
  if (title.length > MAX_TITLE) {
    return fail(`Title cannot exceed ${MAX_TITLE} characters.`);
  }
  if (!message) return fail('Message is required.');
  if (message.length > MAX_MESSAGE) {
    return fail(`Message cannot exceed ${MAX_MESSAGE} characters.`);
  }
  if (!PRIORITIES.has(priority)) return fail('Invalid priority.');

  const id = `bm-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO broadcast_messages
       (id, title, message, priority, status, created_at, created_by)
     VALUES (?, ?, ?, ?, 'published', ?, 'admin')`
  )
    .bind(id, title, message, priority, createdAt)
    .run();

  return reply({
    success: true,
    broadcast: rowToMessage({
      id,
      title,
      message,
      priority,
      status: 'published',
      created_at: createdAt,
      ack_count: 0,
    }),
  });
}

async function listForAdmin(env, url) {
  const includeArchived = url.searchParams.get('includeArchived') === '1';

  const { results } = await env.DB.prepare(
    `SELECT m.*,
            (SELECT COUNT(*)
               FROM broadcast_acks a
               JOIN employees e ON e.id = a.employee_id
              WHERE a.message_id = m.id AND e.approved = 1) AS ack_count
       FROM broadcast_messages m
      ${includeArchived ? '' : `WHERE m.status = 'published'`}
      ORDER BY m.created_at DESC
      LIMIT 100`
  ).all();

  const total = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM employees WHERE approved = 1`
  ).first();

  return reply({
    success: true,
    totalEmployees: Number(total?.n) || 0,
    broadcasts: (results || []).map(rowToMessage),
  });
}

async function statusForAdmin(env, id) {
  const exists = await env.DB.prepare(
    `SELECT id FROM broadcast_messages WHERE id = ? LIMIT 1`
  )
    .bind(id)
    .first();
  if (!exists) return fail('Announcement not found.', 404);

  const { results } = await env.DB.prepare(
    `SELECT e.id, e.name, e.email, a.acknowledged_at
       FROM employees e
       LEFT JOIN broadcast_acks a
              ON a.employee_id = e.id AND a.message_id = ?
      WHERE e.approved = 1
      ORDER BY (a.acknowledged_at IS NULL) DESC, e.name COLLATE NOCASE`
  )
    .bind(id)
    .all();

  return reply({
    success: true,
    recipients: (results || []).map((r) => ({
      employeeId: r.id,
      name: r.name,
      email: r.email,
      acknowledged: !!r.acknowledged_at,
      acknowledgedAt: r.acknowledged_at || null,
    })),
  });
}

async function archiveBroadcast(env, id) {
  const result = await env.DB.prepare(
    `UPDATE broadcast_messages
        SET status = 'archived', archived_at = ?
      WHERE id = ? AND status = 'published'`
  )
    .bind(new Date().toISOString(), id)
    .run();

  if (!result?.meta?.changes) {
    return fail('Announcement not found or already archived.', 404);
  }
  return reply({ success: true });
}

// ---------------- employee ----------------

async function pendingForEmployee(env, employeeId) {
  // Only approved employees receive announcements.
  if (!(await approvedEmployee(env, employeeId))) {
    return reply({ success: true, broadcasts: [] });
  }

  const { results } = await env.DB.prepare(
    `SELECT m.*, 0 AS ack_count
       FROM broadcast_messages m
      WHERE m.status = 'published'
        AND NOT EXISTS (
          SELECT 1 FROM broadcast_acks a
           WHERE a.message_id = m.id AND a.employee_id = ?
        )
      ORDER BY m.created_at ASC
      LIMIT ${MAX_PENDING}`
  )
    .bind(String(employeeId))
    .all();

  return reply({
    success: true,
    broadcasts: (results || []).map(rowToMessage),
  });
}

async function acknowledge(request, env, id) {
  const body = await readBody(request);
  const employeeId = String(body.employeeId || '');

  if (!(await approvedEmployee(env, employeeId))) {
    return fail('Employee not found or not approved.', 404);
  }

  const exists = await env.DB.prepare(
    `SELECT id FROM broadcast_messages WHERE id = ? LIMIT 1`
  )
    .bind(id)
    .first();
  if (!exists) return fail('Announcement not found.', 404);

  // INSERT OR IGNORE: acknowledging twice is harmless.
  await env.DB.prepare(
    `INSERT OR IGNORE INTO broadcast_acks
       (message_id, employee_id, acknowledged_at)
     VALUES (?, ?, ?)`
  )
    .bind(id, employeeId, new Date().toISOString())
    .run();

  return reply({ success: true });
}

// Entry point: returns a Response for broadcast URLs,
// or null so the normal Worker routing continues.
export async function handleBroadcast(request, env, url) {
  const pathname = url.pathname;
  const method = request.method;

  const isAdminRoute = pathname.startsWith('/api/admin/broadcasts');
  const isEmployeeRoute = pathname.startsWith('/api/broadcasts/');
  if (!isAdminRoute && !isEmployeeRoute) return null;

  // CORS preflight for these URLs only.
  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  try {
    const seg = pathname.split('/').filter(Boolean).map(decodeURIComponent);

    if (method === 'POST' && pathname === '/api/admin/broadcasts') {
      return await createBroadcast(request, env);
    }
    if (method === 'GET' && pathname === '/api/admin/broadcasts') {
      return await listForAdmin(env, url);
    }
    if (
      seg.length === 5 &&
      seg[0] === 'api' &&
      seg[1] === 'admin' &&
      seg[2] === 'broadcasts'
    ) {
      if (method === 'GET' && seg[4] === 'status') {
        return await statusForAdmin(env, seg[3]);
      }
      if (method === 'POST' && seg[4] === 'archive') {
        return await archiveBroadcast(env, seg[3]);
      }
    }
    if (
      method === 'GET' &&
      seg.length === 4 &&
      seg[0] === 'api' &&
      seg[1] === 'broadcasts' &&
      seg[2] === 'pending'
    ) {
      return await pendingForEmployee(env, seg[3]);
    }
    if (
      method === 'POST' &&
      seg.length === 4 &&
      seg[0] === 'api' &&
      seg[1] === 'broadcasts' &&
      seg[3] === 'acknowledge'
    ) {
      return await acknowledge(request, env, seg[2]);
    }

    return null;
  } catch (error) {
    console.error('Broadcast error:', error);
    return fail(error?.message || 'Broadcast request failed.', 500);
  }
}
