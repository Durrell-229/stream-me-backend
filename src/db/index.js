const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

const createSchema = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(50),
        password_hash TEXT NOT NULL,
        is_admin BOOLEAN DEFAULT FALSE,
        subscription_status VARCHAR(20) DEFAULT 'inactive',
        subscription_plan VARCHAR(50),
        subscription_expires_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS profiles (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        is_kids BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS content (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        genre VARCHAR(100),
        year INTEGER,
        duration VARCHAR(50),
        rating VARCHAR(20) DEFAULT 'TG',
        tags TEXT[] DEFAULT '{}',
        redirect_url TEXT NOT NULL,
        poster_image TEXT,
        poster_color_1 VARCHAR(20) DEFAULT '#EF4444',
        poster_color_2 VARCHAR(20) DEFAULT '#7C2D12',
        poster_accent VARCHAR(20) DEFAULT '#FCA5A5',
        is_featured BOOLEAN DEFAULT FALSE,
        access_type VARCHAR(20) DEFAULT 'free',
        required_plan VARCHAR(50) DEFAULT 'any',
        purchase_price INTEGER DEFAULT 0,
        views INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS watchlist (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
        content_id INTEGER REFERENCES content(id) ON DELETE CASCADE,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(profile_id, content_id)
      );
      CREATE TABLE IF NOT EXISTS watch_progress (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE,
        content_id INTEGER REFERENCES content(id) ON DELETE CASCADE,
        position_seconds INTEGER DEFAULT 0,
        total_seconds INTEGER DEFAULT 0,
        updated_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(profile_id, content_id)
      );
      CREATE TABLE IF NOT EXISTS payments (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        plan_id VARCHAR(50),
        amount INTEGER,
        status VARCHAR(20) DEFAULT 'pending',
        transaction_id TEXT UNIQUE,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS purchases (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        content_id INTEGER REFERENCES content(id),
        transaction_id TEXT UNIQUE,
        amount INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS downloads (
        id SERIAL PRIMARY KEY,
        user_id INTEGER REFERENCES users(id),
        content_id INTEGER REFERENCES content(id),
        size_bytes INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      );
    `);
    const { rows } = await client.query('SELECT COUNT(*) FROM content');
    if (parseInt(rows[0].count) === 0) {
      await client.query(`
        INSERT INTO content (title, description, genre, year, duration, rating, tags, redirect_url, poster_color_1, poster_color_2, poster_accent, is_featured, access_type)
        VALUES
          ('Demo Film 1', 'Un film gratuit.', 'Action', 2024, '1h 30m', 'TG', ARRAY['Action'], 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '#EF4444', '#7C2D12', '#FCA5A5', true, 'free'),
          ('Demo Film 2', 'Sur abonnement.', 'Drame', 2024, '2h', 'TG', ARRAY['Drame'], 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '#3B82F6', '#0C4A6E', '#93C5FD', false, 'subscription'),
          ('Demo Film 3', 'Payant.', 'Comedie', 2024, '1h 45m', 'TG', ARRAY['Comedie'], 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', '#10B981', '#064E3B', '#6EE7B7', false, 'purchase')
        ON CONFLICT DO NOTHING;
      `);
    }
    console.log('Database schema ready');
  } catch (err) {
    console.error('Schema error:', err);
  } finally {
    client.release();
  }
};

createSchema();
module.exports = pool;
