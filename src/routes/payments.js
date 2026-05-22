const express = require('express');
const pool = require('../db');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

const getKkiapay = () => {
  const { kkiapay } = require('@kkiapay-org/nodejs-sdk');
  return kkiapay({ privatekey: process.env.KKIAPAY_PRIVATE_KEY, publickey: process.env.KKIAPAY_PUBLIC_KEY, secretkey: process.env.KKIAPAY_SECRET_KEY, sandbox: process.env.KKIAPAY_SANDBOX === 'true' });
};

const PLAN_PRICES = { essentiel: 2500, standard: 4500, premium: 7500 };

router.post('/verify', requireAuth, async (req, res) => {
  const { transactionId, planId } = req.body;
  if (!transactionId || !planId) return res.status(400).json({ error: 'transactionId et planId requis' });
  if (!PLAN_PRICES[planId]) return res.status(400).json({ error: 'Plan invalide' });
  try {
    const k = getKkiapay();
    const result = await k.verify(transactionId);
    if (result.status !== 'SUCCESS') return res.status(400).json({ error: 'Paiement non valide' });
    await pool.query('INSERT INTO payments (user_id,plan_id,amount,status,transaction_id) VALUES ($1,$2,$3,$4,$5)', [req.user.id, planId, result.amount, 'success', transactionId]);
    const expiresAt = new Date(); expiresAt.setDate(expiresAt.getDate() + 30);
    const { rows } = await pool.query("UPDATE users SET subscription_status='active',subscription_plan=$1,subscription_expires_at=$2 WHERE id=$3 RETURNING *", [planId, expiresAt, req.user.id]);
    res.json({ success: true, user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Erreur verification' });
  }
});

router.post('/purchase', requireAuth, async (req, res) => {
  const { transactionId, contentId } = req.body;
  if (!transactionId || !contentId) return res.status(400).json({ error: 'Champs manquants' });
  try {
    const k = getKkiapay();
    const result = await k.verify(transactionId);
    if (result.status !== 'SUCCESS') return res.status(400).json({ error: 'Paiement invalide' });
    await pool.query('INSERT INTO purchases (user_id,content_id,transaction_id,amount) VALUES ($1,$2,$3,$4)', [req.user.id, contentId, transactionId, result.amount]);
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/history', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM payments WHERE user_id=$1 ORDER BY created_at DESC', [req.user.id]);
  res.json(rows);
});

router.post('/cancel', requireAuth, async (req, res) => {
  await pool.query("UPDATE users SET subscription_status='inactive' WHERE id=$1", [req.user.id]);
  res.json({ success: true });
});

module.exports = router;
