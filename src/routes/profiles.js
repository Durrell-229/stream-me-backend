const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM profiles WHERE user_id = $1 ORDER BY created_at', [req.user.id]);
  res.json(rows);
});
router.post('/', async (req, res) => {
  const { name, is_kids } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Nom requis' });
  const count = await pool.query('SELECT COUNT(*) FROM profiles WHERE user_id = $1', [req.user.id]);
  if (parseInt(count.rows[0].count) >= 4) return res.status(400).json({ error: 'Maximum 4 profils' });
  const { rows } = await pool.query('INSERT INTO profiles (user_id, name, is_kids) VALUES ($1, $2, $3) RETURNING *', [req.user.id, name.trim(), is_kids || false]);
  res.status(201).json(rows[0]);
});
router.delete('/:id', async (req, res) => {
  await pool.query('DELETE FROM profiles WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
  res.json({ success: true });
});
module.exports = router;
