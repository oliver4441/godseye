// KEDIS — Auth Setup (one-time)
// GET /api/auth/setup
// Creates users table + seeds admin accounts (if not exist)

import { neon } from '@neondatabase/serverless';
import bcrypt from 'bcryptjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    // Create users table
    await sql`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'field-agent' CHECK (role IN ('management', 'field-agent')),
        display_name TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        last_login TIMESTAMP WITH TIME ZONE
      )
    `;
    console.log('[auth/setup] users table ready');

    // Seed admin accounts (if not exist)
    const adminHash = await bcrypt.hash('GoDs3y3!', 10);
    const agentHash = await bcrypt.hash('F13ldW0rk!', 10);

    await sql`
      INSERT INTO users (email, password_hash, role, display_name)
      VALUES ('admin@gov.ke', ${adminHash}, 'management', 'System Administrator')
      ON CONFLICT (email) DO NOTHING
    `;
    await sql`
      INSERT INTO users (email, password_hash, role, display_name)
      VALUES ('agent@gov.ke', ${agentHash}, 'field-agent', 'Field Agent')
      ON CONFLICT (email) DO NOTHING
    `;
    console.log('[auth/setup] admin accounts seeded');

    // Verify
    const result = await sql`SELECT COUNT(*)::int AS total FROM users`;
    const total = result?.[0]?.total || 0;

    // Also verify password for existing admin
    const adminCheck = await sql`SELECT email, role, display_name FROM users ORDER BY id`;
    const users = adminCheck.map(u => ({ email: u.email, role: u.role, displayName: u.display_name }));

    res.json({
      status: 'ok',
      tableCreated: true,
      usersSeeded: total,
      users,
      message: `Auth setup complete — ${total} user(s) in the database.`,
    });
  } catch (err) {
    console.error('[auth/setup] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
