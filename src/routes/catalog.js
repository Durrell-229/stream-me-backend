const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

router.get('/', async (req, res) => {
  const { genre, featured, search, limit = 50, offset = 0 } = req.query;
  let q = 'SELECT * FROM content WHERE 1=1';
  const params = [];
  if (genre) { params.push(genre); q += ` AND genre = $${params.length}`; }
  if (featured === 'true') q += ' AND is_featured = TRUE';
  if (search) { params.push(`%${search}%`); q += ` AND (title ILIKE $${params.length} OR genre ILIKE $${params.length})`; }
  params.push(limit); q += ` ORDER BY created_at DESC LIMIT $${params.length}`;
  params.push(offset); q += ` OFFSET $${params.length}`;
  const { rows } = await pool.query(q, params);
  res.json(rows);
});

router.get('/top10', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM content ORDER BY views DESC LIMIT 10');
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM content WHERE id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Contenu introuvable' });
  res.json(rows[0]);
});

router.get('/:id/stream', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM content WHERE id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Contenu introuvable' });
  const item = rows[0];
  if (item.access_type === 'subscription') {
    if (req.user.subscription_status !== 'active') return res.status(403).json({ error: 'Abonnement requis' });
  } else if (item.access_type === 'purchase') {
    const p = await pool.query('SELECT id FROM purchases WHERE user_id = $1 AND content_id = $2', [req.user.id, item.id]);
    if (!p.rows[0]) return res.status(403).json({ error: 'Achat requis' });
  }
  await pool.query('UPDATE content SET views = views + 1 WHERE id = $1', [item.id]);
  res.json({ url: item.redirect_url, title: item.title });
});

router.get('/:id/download', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM content WHERE id = $1', [req.params.id]);
  if (!rows[0]) return res.status(404).json({ error: 'Introuvable' });
  const item = rows[0];
  if (item.access_type === 'subscription' && req.user.subscription_status !== 'active') return res.status(403).json({ error: 'Abonnement requis' });
  if (item.access_type === 'purchase') {
    const p = await pool.query('SELECT id FROM purchases WHERE user_id = $1 AND content_id = $2', [req.user.id, item.id]);
    if (!p.rows[0]) return res.status(403).json({ error: 'Achat requis' });
  }
  res.redirect(item.redirect_url);
});

router.get('/profiles/:profileId/watchlist', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT c.* FROM content c JOIN watchlist w ON c.id = w.content_id WHERE w.profile_id = $1 AND w.user_id = $2', [req.params.profileId, req.user.id]);
  res.json(rows);
});
router.post('/profiles/:profileId/watchlist/:contentId', requireAuth, async (req, res) => {
  await pool.query('INSERT INTO watchlist (user_id, profile_id, content_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [req.user.id, req.params.profileId, req.params.contentId]);
  res.json({ success: true });
});
router.delete('/profiles/:profileId/watchlist/:contentId', requireAuth, async (req, res) => {
  await pool.query('DELETE FROM watchlist WHERE user_id = $1 AND profile_id = $2 AND content_id = $3', [req.user.id, req.params.profileId, req.params.contentId]);
  res.json({ success: true });
});
router.get('/profiles/:profileId/progress', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM watch_progress WHERE profile_id = $1 AND user_id = $2', [req.params.profileId, req.user.id]);
  res.json(rows);
});
router.post('/profiles/:profileId/progress', requireAuth, async (req, res) => {
  const { content_id, position_seconds, total_seconds } = req.body;
  await pool.query(`INSERT INTO watch_progress (user_id, profile_id, content_id, position_seconds, total_seconds, updated_at) VALUES ($1,$2,$3,$4,$5,NOW()) ON CONFLICT (profile_id, content_id) DO UPDATE SET position_seconds=$4, total_seconds=$5, updated_at=NOW()`, [req.user.id, req.params.profileId, content_id, position_seconds, total_seconds]);
  res.json({ success: true });
});
module.exports = router;
