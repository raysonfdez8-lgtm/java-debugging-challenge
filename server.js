const express = require('express');
const path = require('path');
const { Pool } = require('pg');
const programs = require('./programs');

const app = express();
app.use(express.json({ limit: '200kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const dbUrl = process.env.DATABASE_URL || '';
const useSsl = dbUrl && !/localhost|127\.0\.0\.1/.test(dbUrl);
const pool = new Pool({ connectionString: dbUrl, ssl: useSsl ? { rejectUnauthorized: false } : false });

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS students (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      reg_no TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS submissions (
      id SERIAL PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
      program_id INTEGER NOT NULL,
      code TEXT,
      output TEXT,
      error TEXT,
      completed BOOLEAN DEFAULT false,
      attempts INTEGER DEFAULT 0,
      completed_at TIMESTAMPTZ,
      updated_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE (student_id, program_id)
    );`);
}

const b64 = s => Buffer.from(s || '', 'utf8').toString('base64');
const unb64 = s => (s ? Buffer.from(s, 'base64').toString('utf8') : '');
const normalize = s => (s || '').replace(/\r\n/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim();

// Run Java using a Judge0-compatible service (language 62 = Java).
async function runJava(code) {
  const base = (process.env.JUDGE0_URL || 'https://ce.judge0.com').replace(/\/$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.JUDGE0_KEY) {
    headers['X-RapidAPI-Key'] = process.env.JUDGE0_KEY;
    if (process.env.JUDGE0_HOST) headers['X-RapidAPI-Host'] = process.env.JUDGE0_HOST;
  }
  const res = await fetch(`${base}/submissions?base64_encoded=true&wait=true`, {
    method: 'POST', headers,
    body: JSON.stringify({ language_id: 62, source_code: b64(code) })
  });
  if (!res.ok) throw new Error(`Java service returned ${res.status}`);
  const d = await res.json();
  return {
    statusId: d.status && d.status.id,
    statusText: d.status && d.status.description,
    stdout: unb64(d.stdout),
    error: [unb64(d.compile_output), unb64(d.stderr), unb64(d.message)].filter(Boolean).join('\n')
  };
}

// ---------- Student routes ----------
app.post('/api/register', async (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 100);
  const regNo = String(req.body.regNo || '').trim().toUpperCase().slice(0, 40);
  if (!name || !regNo) return res.status(400).json({ error: 'Please enter your name and register number.' });
  try {
    const r = await pool.query(
      `INSERT INTO students (name, reg_no) VALUES ($1, $2)
       ON CONFLICT (reg_no) DO UPDATE SET name = EXCLUDED.name
       RETURNING id, name, reg_no`, [name, regNo]);
    res.json(r.rows[0]);
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not register. Please try again.' }); }
});

app.get('/api/programs', (req, res) => {
  res.json(programs.map(({ id, title, description, code }) => ({ id, title, description, code })));
});

app.get('/api/progress/:studentId', async (req, res) => {
  try {
    const r = await pool.query(
      'SELECT program_id, code, completed FROM submissions WHERE student_id = $1', [req.params.studentId]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: 'Could not load progress.' }); }
});

app.post('/api/run', async (req, res) => {
  const studentId = parseInt(req.body.studentId, 10);
  const program = programs.find(p => p.id === parseInt(req.body.programId, 10));
  const code = String(req.body.code || '');
  if (!studentId || !program || !code.trim()) return res.status(400).json({ error: 'Invalid request.' });
  if (code.length > 50000) return res.status(400).json({ error: 'Code is too long.' });

  let result;
  try { result = await runJava(code); }
  catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'The Java compiler service is busy or unavailable. Please try again in a moment.' });
  }

  const ok = result.statusId === 3 && normalize(result.stdout) === normalize(program.expected);
  try {
    await pool.query(
      `INSERT INTO submissions (student_id, program_id, code, output, error, completed, attempts, completed_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,1, CASE WHEN $6 THEN now() END, now())
       ON CONFLICT (student_id, program_id) DO UPDATE SET
         code = EXCLUDED.code, output = EXCLUDED.output, error = EXCLUDED.error,
         attempts = submissions.attempts + 1, updated_at = now(),
         completed = submissions.completed OR EXCLUDED.completed,
         completed_at = COALESCE(submissions.completed_at, EXCLUDED.completed_at)`,
      [studentId, program.id, code, result.stdout, result.error, ok]);
  } catch (e) { console.error(e); return res.status(500).json({ error: 'Could not save your attempt.' }); }

  res.json({ status: result.statusText, output: result.stdout, error: result.error, correct: ok });
});

// ---------- Admin routes ----------
function adminOnly(req, res, next) {
  const pw = process.env.ADMIN_PASSWORD;
  if (pw && req.headers['x-admin-password'] === pw) return next();
  res.status(401).json({ error: 'Wrong admin password.' });
}

app.get('/api/admin/students', adminOnly, async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT s.id, s.name, s.reg_no, s.created_at,
        COALESCE(json_agg(json_build_object('program_id', b.program_id, 'completed', b.completed,
          'completed_at', b.completed_at, 'attempts', b.attempts) ORDER BY b.program_id)
          FILTER (WHERE b.id IS NOT NULL), '[]') AS programs
      FROM students s LEFT JOIN submissions b ON b.student_id = s.id
      GROUP BY s.id ORDER BY s.created_at`);
    res.json({ total: programs.length, students: r.rows });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not load students.' }); }
});

app.get('/api/admin/students/:id', adminOnly, async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT program_id, code, output, error, completed, attempts, completed_at, updated_at
       FROM submissions WHERE student_id = $1 ORDER BY program_id`, [req.params.id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ error: 'Could not load submissions.' }); }
});

app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

const PORT = process.env.PORT || 3000;
initDb()
  .then(() => app.listen(PORT, () => console.log('Server running on port ' + PORT)))
  .catch(e => { console.error('Database setup failed:', e.message); process.exit(1); });
