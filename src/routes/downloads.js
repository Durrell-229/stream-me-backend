const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();
router.use(requireAuth);

router.post('/track', async (req, res) => {
  const { contentId, size } = req.body;
  await pool.query('INSERT INTO downloads (user_id,content_id,size_bytes) VALUES ($1,$2,$3)', [req.user.id, contentId, size||0]);
  res.json({ success: true });
});

router.get('/list', async (req, res) => {
  const { rows } = await pool.query('SELECT d.*,c.title,c.genre,c.year FROM downloads d JOIN content c ON d.content_id=c.id WHERE d.user_id=$1 ORDER BY d.created_at DESC', [req.user.id]);
  res.json(rows);
});

module.exports = router;
