require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const catalogRoutes = require('./routes/catalog');
const adminRoutes = require('./routes/admin');
const paymentRoutes = require('./routes/payments');
const downloadRoutes = require('./routes/downloads');
const pool = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: (origin, callback) => callback(null, true),
  credentials: true,
}));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 200 });
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20 });
app.use(limiter);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/downloads', downloadRoutes);

// ============================================================
// ROUTE SETUP ADMIN — Utilise SETUP_SECRET depuis Render
// Appelle: /setup-admin?email=ton@email.com&secret=TON_SECRET
// ============================================================
app.get('/setup-admin', async (req, res) => {
  const { email, secret } = req.query;
  const SETUP_SECRET = process.env.SETUP_SECRET;

  if (!SETUP_SECRET) {
    return res.status(403).json({ error: 'SETUP_SECRET non configuré sur le serveur' });
  }
  if (secret !== SETUP_SECRET) {
    return res.status(403).json({ error: 'Secret incorrect' });
  }
  if (!email) {
    return res.status(400).json({ error: 'Email requis' });
  }

  try {
    const { rows } = await pool.query(
      'UPDATE users SET is_admin = TRUE WHERE email = $1 RETURNING id, name, email, is_admin',
      [email.toLowerCase()]
    );
    if (!rows[0]) {
      return res.status(404).json({ error: 'Utilisateur introuvable. Crée d\'abord un compte sur le site.' });
    }
    res.json({ success: true, message: `✅ ${rows[0].name} est maintenant admin !`, user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// 404
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(PORT, () => console.log(`✅ Stream·Me API running on port ${PORT}`));
