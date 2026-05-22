const express = require('express');
const pool = require('../db');
const { requireAdmin } = require('../middleware/auth');
const router = express.Router();
router.use(requireAdmin);

router.post('/content', async (req, res) => {
  const { title, description, genre, year, duration, rating, tags, redirect_url, poster_image, poster_color_1, poster_color_2, poster_accent, is_featured, access_type, required_plan, purchase_price } = req.body;
  if (!title || !redirect_url) return res.status(400).json({ error: 'Titre et URL requis' });
  const { rows } = await pool.query(
    `INSERT INTO content (title,description,genre,year,duration,rating,tags,redirect_url,poster_image,poster_color_1,poster_color_2,poster_accent,is_featured,access_type,required_plan,purchase_price) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
    [title, description, genre, year||new Date().getFullYear(), duration, rating||'TG', tags||[], redirect_url, poster_image, poster_color_1||'#EF4444', poster_color_2||'#7C2D12', poster_accent||'#FCA5A5', is_featured||false, access_type||'free', required_plan||'any', purchase_price||0]
  );
  res.status(201).json(rows[0]);
});

router.delete('/content/:id', async (req, res) => {
  await pool.query('DELETE FROM content WHERE id = $1', [req.params.id]);
  res.json({ success: true });
});

router.get('/stats', async (req, res) => {
  const [u, s, c, r, p, users] = await Promise.all([
    pool.query('SELECT COUNT(*) FROM users'),
    pool.query("SELECT COUNT(*) FROM users WHERE subscription_status='active'"),
    pool.query('SELECT COUNT(*) FROM content'),
    pool.query("SELECT COALESCE(SUM(amount),0) AS total FROM payments WHERE status='success'"),
    pool.query('SELECT p.*,u.name,u.email FROM payments p JOIN users u ON p.user_id=u.id ORDER BY p.created_at DESC LIMIT 20'),
    pool.query('SELECT id,name,email,subscription_status,subscription_plan,created_at FROM users ORDER BY created_at DESC LIMIT 50'),
  ]);
  res.json({ total_users: parseInt(u.rows[0].count), active_subscribers: parseInt(s.rows[0].count), total_content: parseInt(c.rows[0].count), total_revenue_fcfa: parseInt(r.rows[0].total), recent_payments: p.rows, users: users.rows });
});
module.exports = router;
