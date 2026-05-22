const jwt = require('jsonwebtoken');
const pool = require('../db');

const signToken = (user) => jwt.sign(
  { id: user.id, email: user.email, is_admin: user.is_admin },
  process.env.JWT_SECRET,
  { expiresIn: '30d' }
);

const requireAuth = async (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Token requis' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [decoded.id]);
    if (!rows[0]) return res.status(401).json({ error: 'Utilisateur introuvable' });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ error: 'Token invalide' });
  }
};

const requireAdmin = async (req, res, next) => {
  await requireAuth(req, res, () => {
    if (!req.user.is_admin) return res.status(403).json({ error: 'Acces admin requis' });
    next();
  });
};

const requireSubscription = async (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Non authentifie' });
  const { subscription_status, subscription_expires_at } = req.user;
  if (subscription_status !== 'active') return res.status(403).json({ error: 'Abonnement requis' });
  if (subscription_expires_at && new Date(subscription_expires_at) < new Date()) {
    await pool.query('UPDATE users SET subscription_status = $1 WHERE id = $2', ['inactive', req.user.id]);
    return res.status(403).json({ error: 'Abonnement expire' });
  }
  next();
};

module.exports = { signToken, requireAuth, requireAdmin, requireSubscription };
