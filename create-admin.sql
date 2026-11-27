
INSERT INTO admins (
  id,
  name,
  email,
  password_hash,
  password_salt,
  iterations,
  active,
  created_at,
  last_login_at
)
VALUES (
  'admin-1795772601286-e049a2c4',
  'admin',
  'admin@gmail.com',
  'fc975a658f4c7f32978379aaa1b3455bc082a7c1bf72a2c96df27407a0d6fa3d',
  '2bdd2171920e5f4a595a2c90487e5e3b',
  100000,
  1,
  '2026-11-27T09:43:21.364Z',
  NULL
)
ON CONFLICT(email)
DO UPDATE SET
  name = excluded.name,
  password_hash = excluded.password_hash,
  password_salt = excluded.password_salt,
  iterations = excluded.iterations,
  active = 1;
