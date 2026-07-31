// KEDIS — Field Agent Assessment Submission
// POST /api/assessment
// Body: { schoolId, facilities, capacity, contact, address, photos }
// Returns updated school data

import { neon } from '@neondatabase/serverless';
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'kedis-dev-secret-change-in-production';
const COOKIE_NAME = 'kedis_token';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  try {
    // Verify session (require field-agent or management)
    const cookies = (req.headers.cookie || '').split(';').map(c => c.trim());
    const tokenCookie = cookies.find(c => c.startsWith(COOKIE_NAME + '='));
    if (!tokenCookie) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    const token = tokenCookie.split('=')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    if (!decoded || (decoded.role !== 'field-agent' && decoded.role !== 'management')) {
      return res.status(403).json({ error: 'Insufficient role to submit assessments' });
    }

    const sql = neon(process.env.DATABASE_URL);

    // Auto-create tables if they don't exist (idempotent)
    await sql`
      CREATE TABLE IF NOT EXISTS inspection_log (
        id SERIAL PRIMARY KEY,
        school_id INTEGER NOT NULL REFERENCES schools(id),
        submitted_by TEXT NOT NULL DEFAULT 'Field Agent',
        submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        data JSONB NOT NULL DEFAULT '{}'
      )
    `;
    await sql`
      ALTER TABLE schools ADD COLUMN IF NOT EXISTS photos TEXT DEFAULT ''
    `;

    const body = req.body || {};
    const schoolId = parseInt(body.schoolId);
    if (!schoolId) {
      return res.status(400).json({ error: 'schoolId required' });
    }

    const { facilities, capacity, contact, address, photos } = body;

    // 1. Update facilities
    if (facilities) {
      for (const [type, data] of Object.entries(facilities)) {
        if (!['classrooms', 'washrooms', 'sportsFields'].includes(type)) continue;
        const rating = data.rating || 'warning';
        const notes = data.notes || '';

        // Upsert: delete existing, then insert fresh
        await sql`DELETE FROM facilities WHERE school_id = ${schoolId} AND type = ${type}`;
        await sql`
          INSERT INTO facilities (school_id, type, rating, notes)
          VALUES (${schoolId}, ${type}, ${rating}, ${notes})
        `;
      }
    }

    // 2. Update capacity
    if (capacity) {
      const students = parseInt(capacity.students) || 0;
      const teachers = parseInt(capacity.teachers) || 0;
      await sql`DELETE FROM capacity WHERE school_id = ${schoolId}`;
      await sql`
        INSERT INTO capacity (school_id, students, teachers)
        VALUES (${schoolId}, ${students}, ${teachers})
      `;
    }

    // 3. Update contact / address on school
    if (contact !== undefined || address !== undefined) {
      // Fetch current values so we only update provided fields
      const current = await sql`SELECT contact, address FROM schools WHERE id = ${schoolId}`;
      const cur = current?.[0] || {};
      const newContact = contact !== undefined ? contact : cur.contact;
      const newAddress = address !== undefined ? address : cur.address;
      await sql`
        UPDATE schools SET contact = ${newContact}, address = ${newAddress}
        WHERE id = ${schoolId}
      `;
    }

    // 4. Recalculate health & score from facility ratings
    const updatedFacs = await sql`
      SELECT type, rating FROM facilities WHERE school_id = ${schoolId}
    `;
    const scoreMap = { good: 90, warning: 55, critical: 25 };
    const ratings = updatedFacs.map(f => f.rating);
    const avgScore = ratings.length > 0
      ? Math.round(ratings.reduce((a, r) => a + (scoreMap[r] || 50), 0) / ratings.length)
      : 50;
    let health = 'warning';
    if (ratings.length > 0 && ratings.every(r => r === 'good')) health = 'good';
    else if (ratings.some(r => r === 'critical')) health = 'critical';

    await sql`UPDATE schools SET health = ${health}, score = ${avgScore} WHERE id = ${schoolId}`;

    // 5. Log the photos if provided (stored as JSON array on school or separate table)
    if (photos && Array.isArray(photos) && photos.length > 0) {
      // Store in a simple comma-separated field — or use a photos table
      // For now, add to school record
      const photoStr = photos.join(',');
      await sql`UPDATE schools SET photos = ${photoStr} WHERE id = ${schoolId}`;
    }

    // 6. Log to inspection log
    const submittedBy = body.submittedBy || 'Field Agent';
    const submittedAt = body.submittedAt || new Date().toISOString();
    await sql`
      INSERT INTO inspection_log (school_id, submitted_by, submitted_at, data)
      VALUES (${schoolId}, ${submittedBy}, ${submittedAt}, ${JSON.stringify({
        facilities, capacity, contact, address, photos: photos || []
      })})
    `;

    // Return updated school
    const updatedSchool = await sql`
      SELECT * FROM school_overview WHERE id = ${schoolId}
    `;

    res.json({
      status: 'ok',
      school: updatedSchool?.[0] || null,
      message: `Assessment submitted for school #${schoolId}. Score: ${avgScore}% — ${health.toUpperCase()}`,
    });
  } catch (err) {
    console.error('[assessment] Error:', err);
    res.status(500).json({ error: err.message });
  }
}
