// KEDIS — Field Agent Assessment Submission
// POST /api/assessment
// Body: {
//   schoolId, facilities, capacity, contact, address, photos,
//   inspection: { status, type, result, scheduledAt },
//   gps: { lat, lng }
// }
// Returns updated school data

import { neon } from '@neondatabase/serverless';
import { authenticate } from './auth-utils.js';

// Normalise allowed lifecycle values (fall back to sensible defaults if malformed).
function pick(allowed, value, fallback) {
  if (value == null) return fallback;
  const s = String(value).toLowerCase();
  return allowed.includes(s) ? s : fallback;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'POST only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);

    // Verify principal — require field-agent or management. Server-side identity
    // (JWT or API key) is authoritative; the client-supplied name is only a
    // display fallback. API-key submissions are attributed to the key name.
    const session = await authenticate(req, sql);
    if (!session) {
      return res.status(401).json({ error: 'Not authenticated' });
    }
    if (session.role !== 'field-agent' && session.role !== 'management') {
      return res.status(403).json({ error: 'Insufficient role to submit assessments' });
    }
    const userId = session.userId != null ? Number(session.userId) : null;
    const agentName = session.displayName || 'Field Agent';

    // Auto-create / migrate tables (idempotent). inspection_log carries the
    // full inspection lifecycle + the agent attribution + GPS evidence, while
    // facilities carries objective counts/utility source captured on-site.
    await ensureSchema(sql);

    const body = req.body || {};
    const schoolId = parseInt(body.schoolId);
    if (!schoolId) {
      return res.status(400).json({ error: 'schoolId required' });
    }

    const { facilities, capacity, contact, address, photos, evidence, inspection, gps } = body;

    // Optimistic conflict detection for offline/mobile field work. The mobile
    // client sends the score it read before going offline. If another source
    // has changed that school meanwhile, preserve both versions and require an
    // explicit Keep Server / Keep Local decision rather than silently winning
    // by last write. `force` is only accepted from an already-authorized
    // management/field principal after that explicit client confirmation.
    const baseScore = body.baseScore === '' || body.baseScore == null ? null : Number(body.baseScore);
    const force = body.force === true;
    const currentSchool = await sql`SELECT id, name, score, health FROM schools WHERE id = ${schoolId} LIMIT 1`;
    if (!currentSchool.length) {
      return res.status(404).json({ error: 'School not found' });
    }
    if (!force && Number.isFinite(baseScore) && Number(currentSchool[0].score) !== baseScore) {
      return res.status(409).json({
        error: 'Sync conflict: the school record changed on the server after this field visit was prepared.',
        conflict: 'school_changed',
        server: {
          score: currentSchool[0].score,
          health: currentSchool[0].health,
          status: 'Current server record',
        },
        local: {
          baseScore,
          inspection: inspection || {},
        },
      });
    }

    // ── Inspection lifecycle ───────────────────────────────────
    const status = pick(['planned', 'in_progress', 'completed', 'rescheduled'], inspection?.status, 'completed');
    const type = pick(['routine', 'follow_up', 'conditional'], inspection?.type, 'routine');
    const result = status === 'completed' ? pick(['pass', 'conditional', 'fail', 'refer'], inspection?.result, 'conditional') : null;
    const scheduledTs = inspection?.scheduledAt ? new Date(inspection.scheduledAt).toISOString() : null;
    const capturedTs = body.capturedAt ? new Date(body.capturedAt).toISOString() : new Date().toISOString();

    // ── 1. Update facilities (with optional counts + utility fields) ──
    if (facilities) {
      for (const [type, data] of Object.entries(facilities)) {
        if (!['classrooms', 'washrooms', 'sportsFields'].includes(type)) continue;
        const rating = pick(['good', 'warning', 'critical', 'fair'], data.rating, 'warning');
        const notes = data.notes || '';
        const count = Math.max(0, parseInt(data.count) || 0) || null;
        const capacityPer = Math.max(0, parseInt(data.capacity) || 0) || null;
        // Utility status fields live on the classroom record (piped water, power).
        const waterSource = type === 'classrooms' ? String(data.waterSource || '') : '';
        const electricity = type === 'classrooms' ? String(data.electricity || '') : '';

        await sql`DELETE FROM facilities WHERE school_id = ${schoolId} AND type = ${type}`;
        await sql`
          INSERT INTO facilities (school_id, type, rating, notes, count, capacity, water_source, electricity)
          VALUES (${schoolId}, ${type}, ${rating}, ${notes}, ${count}, ${capacityPer}, ${waterSource}, ${electricity})
        `;
      }
    }

    // ── 2. Update capacity ─────────────────────────────────────
    if (capacity) {
      const students = parseInt(capacity.students) || 0;
      const teachers = parseInt(capacity.teachers) || 0;
      await sql`DELETE FROM capacity WHERE school_id = ${schoolId}`;
      await sql`
        INSERT INTO capacity (school_id, students, teachers)
        VALUES (${schoolId}, ${students}, ${teachers})
      `;
    }

    // ── 3. Update contact / address on school ──────────────────
    if (contact !== undefined || address !== undefined) {
      const current = await sql`SELECT contact, address FROM schools WHERE id = ${schoolId}`;
      const cur = current?.[0] || {};
      const newContact = contact !== undefined ? contact : cur.contact;
      const newAddress = address !== undefined ? address : cur.address;
      await sql`
        UPDATE schools SET contact = ${newContact}, address = ${newAddress}
        WHERE id = ${schoolId}
      `;
    }

    // ── 4. Recalculate health & score ──────────────────────────
    // Score now weighs the facility ratings (primary) and, if reported, room
    // counts/capacity so a physically full school isn't scored as healthy.
    const updatedFacs = await sql`
      SELECT type, rating, count, capacity FROM facilities WHERE school_id = ${schoolId}
    `;
    const scoreMap = { good: 90, warning: 55, critical: 25, fair: 45 };
    let scoreAdjust = 0;
    const ratings = updatedFacs.map(f => f.rating);
    updatedFacs.forEach(f => {
      if (f.count || f.capacity) {
        // Over-capacity classrooms drag the score down slightly.
        if (f.type === 'classrooms' && f.capacity > 0 && f.count > f.capacity) scoreAdjust -= 8;
      }
    });
    const base = ratings.length > 0
      ? Math.round(ratings.reduce((a, r) => a + (scoreMap[r] || 50), 0) / ratings.length)
      : 50;
    const avgScore = Math.max(10, Math.min(99, base + scoreAdjust));
    let health = 'warning';
    if (ratings.length > 0 && ratings.every(r => r === 'good')) health = scoreAdjust < 0 ? 'warning' : 'good';
    if (ratings.some(r => r === 'critical')) health = 'critical';

    await sql`UPDATE schools SET health = ${health}, score = ${avgScore} WHERE id = ${schoolId}`;

    // ── 5. Photos ──────────────────────────────────────────────
    if (photos && Array.isArray(photos) && photos.length > 0) {
      const existing = (await sql`SELECT photos FROM schools WHERE id = ${schoolId}`)?.[0]?.photos || '';
      // Avoid re-appending the same URLs — dedupe.
      const merged = Array.from(new Set([
        ...String(existing).split(',').map(x => x.trim()).filter(Boolean),
        ...photos.map(x => String(x).trim()).filter(Boolean),
      ]));
      await sql`UPDATE schools SET photos = ${merged.join(',')} WHERE id = ${schoolId}`;
    }

    // ── 6. Log the inspection with lifecycle + attribution ─────
    const gpsLat = gps?.lat != null && isFinite(Number(gps.lat)) ? Number(gps.lat) : null;
    const gpsLng = gps?.lng != null && isFinite(Number(gps.lng)) ? Number(gps.lng) : null;
    const gpsEvidence = {
      lat: gpsLat,
      lng: gpsLng,
      accuracy: gps?.accuracy != null && isFinite(Number(gps.accuracy)) ? Number(gps.accuracy) : null,
      timestamp: gps?.timestamp || capturedTs,
      source: String(gps?.source || 'unknown').slice(0, 80),
    };
    const assignmentId = parseInt(inspection?.assignmentId, 10);
    const inspectionData = {
      facilities: facilities || {},
      capacity: capacity || {},
      contact, address,
      photos: photos || [],
      // Evidence metadata gives every mobile photo an explicit inspection,
      // school, agent/GPS/timestamp context without exposing client-only blobs.
      evidence: Array.isArray(evidence) ? evidence : [],
      inspection: { status, type, result, assignmentId: Number.isFinite(assignmentId) ? assignmentId : null },
      gps: gpsEvidence,
      user_id: userId,
    };

    let submitted;
    if (Number.isFinite(assignmentId) && assignmentId > 0) {
      // Completing an assigned inspection updates the original planned row
      // instead of creating a second completion and leaving work falsely open.
      const assigned = await sql`SELECT id, school_id, user_id FROM inspection_log WHERE id = ${assignmentId} LIMIT 1`;
      if (!assigned.length) {
        return res.status(404).json({ error: 'Assigned inspection not found' });
      }
      if (Number(assigned[0].school_id) !== schoolId) {
        return res.status(400).json({ error: 'Assigned inspection belongs to a different school' });
      }
      if (session.role !== 'management' && assigned[0].user_id != null && Number(assigned[0].user_id) !== userId) {
        return res.status(403).json({ error: 'This assignment belongs to another field agent' });
      }
      submitted = await sql`
        UPDATE inspection_log
        SET user_id = COALESCE(user_id, ${userId}), submitted_by = ${agentName},
            submitted_at = ${capturedTs}, status = ${status}, inspection_type = ${type},
            result = ${result}, scheduled_at = COALESCE(${scheduledTs}, scheduled_at),
            captured_at = ${capturedTs}, lat = ${gpsLat}, lng = ${gpsLng},
            score = ${avgScore}, health = ${health}, data = ${JSON.stringify(inspectionData)}
        WHERE id = ${assignmentId}
        RETURNING *
      `;
    } else {
      submitted = await sql`
        INSERT INTO inspection_log (
          school_id, user_id, submitted_by, submitted_at, status, inspection_type, result,
          scheduled_at, captured_at, lat, lng, score, health, data
        )
        VALUES (
          ${schoolId}, ${userId}, ${agentName}, ${capturedTs}, ${status},
          ${type}, ${result}, ${scheduledTs}, ${capturedTs},
          ${gpsLat}, ${gpsLng}, ${avgScore}, ${health}, ${JSON.stringify(inspectionData)}
        )
        RETURNING *
      `;
    }

    // Preserve the audit trail even when the inspection tables were created
    // lazily on a newly provisioned environment.
    try {
      await sql`
        INSERT INTO audit_logs (user_id, actor, action, details)
        VALUES (${userId}, ${agentName}, 'mobile_assessment_submitted', ${JSON.stringify({
          school_id: schoolId,
          inspection_id: submitted[0]?.id || null,
          assignment_id: Number.isFinite(assignmentId) ? assignmentId : null,
          status, health, score: avgScore,
          gps_accuracy: gpsEvidence.accuracy,
          evidence_count: Array.isArray(evidence) ? evidence.length : 0,
          synced_from_mobile: true,
        })})
      `;
    } catch (_) { /* Audit table may not be provisioned in an older deployment. */ }

    // Return updated school + the stored inspection
    const updatedSchool = await sql`
      SELECT * FROM school_overview WHERE id = ${schoolId}
    `;
    const inspectionRow = submitted[0] || null;

    res.json({
      status: 'ok',
      school: updatedSchool?.[0] || null,
      inspection: inspectionRow
        ? {
            id: inspectionRow.id,
            status: inspectionRow.status,
            type: inspectionRow.inspection_type,
            result: inspectionRow.result,
            submittedAt: inspectionRow.submitted_at,
            scheduledAt: inspectionRow.scheduled_at,
            score: inspectionRow.score,
            health: inspectionRow.health,
            gps: { lat: inspectionRow.lat, lng: inspectionRow.lng },
          }
        : null,
      message: `Assessment submitted for school #${schoolId} (${status}). Score: ${avgScore}% — ${health.toUpperCase()}`,
    });
  } catch (err) {
    console.error('[assessment] Error:', err);
    res.status(500).json({ error: err.message });
  }
}

async function ensureSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS inspection_log (
      id SERIAL PRIMARY KEY,
      school_id INTEGER NOT NULL REFERENCES schools(id),
      user_id INTEGER,
      submitted_by TEXT NOT NULL DEFAULT 'Field Agent',
      submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      status TEXT NOT NULL DEFAULT 'completed',
      inspection_type TEXT NOT NULL DEFAULT 'inspection',
      result TEXT,
      scheduled_at TIMESTAMP WITH TIME ZONE,
      captured_at TIMESTAMP WITH TIME ZONE,
      lat DOUBLE PRECISION,
      lng DOUBLE PRECISION,
      score INTEGER,
      health TEXT,
      data JSONB NOT NULL DEFAULT '{}'
    )
  `;
  const ALTERS = [
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS user_id INTEGER`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed'`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS inspection_type TEXT NOT NULL DEFAULT 'inspection'`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS result TEXT`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMP WITH TIME ZONE`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS captured_at TIMESTAMP WITH TIME ZONE`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS score INTEGER`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS health TEXT`,
    `ALTER TABLE inspection_log ADD COLUMN IF NOT EXISTS data JSONB NOT NULL DEFAULT '{}'`,
    `ALTER TABLE facilities ADD COLUMN IF NOT EXISTS count INTEGER`,
    `ALTER TABLE facilities ADD COLUMN IF NOT EXISTS capacity INTEGER`,
    `ALTER TABLE facilities ADD COLUMN IF NOT EXISTS water_source TEXT DEFAULT ''`,
    `ALTER TABLE facilities ADD COLUMN IF NOT EXISTS electricity TEXT DEFAULT ''`,
  ];
  for (const a of ALTERS) await sql`${sql.unsafe(a)}`;

  // ── Safety net: drop coordinate-validation triggers attached to tables
  // that lack lat/lng columns. A manually-run variant of
  // sql/coordinate_validation.sql can attach trigger_coordinate_validation()
  // to tables (e.g. inspection_log / facilities in their pre-migration form)
  // that have no lat/lng, which breaks every INSERT with
  // `record "new" has no field "lat"`. The legit schools trigger (table HAS
  // lat/lng) is preserved — only mis-attached triggers are dropped.
  await sql`${sql.unsafe(`
    DO $$
    DECLARE
      t RECORD;
    BEGIN
      FOR t IN
        SELECT pg_trigger.tgname, pg_trigger.tgrelid
        FROM pg_trigger
        JOIN pg_proc ON pg_proc.oid = pg_trigger.tgfoid
        WHERE pg_proc.proname = 'trigger_coordinate_validation'
          AND NOT pg_trigger.tgisinternal
      LOOP
        IF NOT EXISTS (
          SELECT 1 FROM pg_attribute
          WHERE attrelid = t.tgrelid AND attname IN ('lat', 'lng') AND NOT attisdropped
        ) THEN
          EXECUTE format('DROP TRIGGER IF EXISTS %I ON %s', t.tgname, t.tgrelid::regclass::text);
        END IF;
      END LOOP;
    END $$;
  `)}`;
}