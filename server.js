const path = require('path');
const express = require('express');
const compression = require('compression');
const Database = require('better-sqlite3');

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || '/app/data/mindmap.db';
const PUBLIC_DIR = path.join(__dirname, 'public');

const db = new Database(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS maps (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    content_json TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )
`);

const app = express();
app.use(compression());
app.use(express.json({ limit: '20mb' }));
app.use(express.static(PUBLIC_DIR));

const VALID_SPACES = new Set(['A', 'B', 'C', 'D', 'E']);

app.get('/api/maps', (req, res) => {
  const space = String(req.query.space || '').toUpperCase();
  if (space) {
    if (!VALID_SPACES.has(space)) {
      return res.status(400).json({ error: 'Invalid space. Must be A, B, C, D, or E.' });
    }
    const prefix = `space_${space}__`;
    const rows = db
      .prepare('SELECT id, title, updated_at FROM maps WHERE id LIKE ? ORDER BY updated_at DESC')
      .all(`${prefix}%`)
      .map((r) => ({
        ...r,
        rawId: r.id,
        id: r.id.startsWith(prefix) ? r.id.slice(prefix.length) : r.id
      }));
    return res.json({ space, maps: rows });
  }

  const rows = db.prepare('SELECT id, title, updated_at FROM maps ORDER BY updated_at DESC').all();
  res.json({ maps: rows });
});

app.get('/api/maps/:id', (req, res) => {
  const targetId = decodeURIComponent(req.params.id || '');
  const row = db.prepare('SELECT id, title, content_json, updated_at FROM maps WHERE id = ?').get(targetId);
  if (!row) return res.status(404).json({ error: 'Not found' });
  res.json({
    id: row.id,
    title: row.title,
    content: JSON.parse(row.content_json),
    updatedAt: row.updated_at
  });
});

app.put('/api/maps/:id', (req, res) => {
  const { title, content } = req.body || {};
  if (!content || typeof content !== 'object') {
    return res.status(400).json({ error: 'Invalid content' });
  }
  const id = decodeURIComponent(String(req.params.id || '')).slice(0, 128);
  if (!id) {
    return res.status(400).json({ error: 'Missing id' });
  }
  const safeTitle = String(title || '未命名脑图').slice(0, 120);
  const now = Date.now();
  db.prepare(`
    INSERT INTO maps (id, title, content_json, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      content_json = excluded.content_json,
      updated_at = excluded.updated_at
  `).run(id, safeTitle, JSON.stringify(content), now);
  res.json({ ok: true, id, updatedAt: now });
});

app.delete('/api/maps/:id', (req, res) => {
  const targetId = decodeURIComponent(req.params.id || req.query.id || '');
  if (!targetId) {
    return res.status(400).json({ error: 'Missing id' });
  }
  const info = db.prepare('DELETE FROM maps WHERE id = ?').run(targetId);
  res.json({ ok: true, deleted: info.changes > 0 });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
