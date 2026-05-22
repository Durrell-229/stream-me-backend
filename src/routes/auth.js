const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const router = express.Router();

router.post('/signup', async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Champs requis manquants' });
  if (password.length < 6) return res.status(400).json({ error: 'Mot de passe trop court (min 6)' });
  try {
    const exists = await pool.query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (exists.rows[0]) return res.status(409).json({ error: 'Email deja utilise' });
    const password_hash = await bcrypt.hash(password, 10);
    const { rows } = await pool.query(
      'INSERT INTO users (name, email, phone, password_hash) VALUES ($1, $2, $3, $4) RETURNING *',
      [name.trim(), email.toLowerCase(), phone || null, password_hash]
    );
    const user = rows[0];
    await pool.query('INSERT INTO profiles (user_id, name) VALUES ($1, $2)', [user.id, name.trim()]);
    const token = signToken(user);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, is_admin: user.is_admin, subscription_status: user.subscription_status, subscription_plan: user.subscription_plan, created_at: user.created_at }, token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email et mot de passe requis' });
  try {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (!rows[0]) return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    const valid = await bcrypt.compare(password, rows[0].password_hash);
    if (!valid) return res.status(401).json({ error: 'Email ou mot de passe incorrect' });
    const user = rows[0];
    const token = signToken(user);
    res.json({ user: { id: user.id, name: user.name, email: user.email, phone: user.phone, is_admin: user.is_admin, subscription_status: user.subscription_status, subscription_plan: user.subscription_plan, subscription_expires_at: user.subscription_expires_at, created_at: user.created_at }, token });
  } catch (err) {
    res.status(500).json({ error: 'Erreur serveur' });
  }
});

router.get('/me', requireAuth, (req, res) => {
  const u = req.user;
  res.json({ id: u.id, name: u.name, email: u.email, phone: u.phone, is_admin: u.is_admin, subscription_status: u.subscription_status, subscription_plan: u.subscription_plan, subscription_expires_at: u.subscription_expires_at, created_at: u.created_at });
});

module.exports = router;
