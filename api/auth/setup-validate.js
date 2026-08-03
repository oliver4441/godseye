// KEDIS auth setup validation middleware
// Validates that auth tables are set up before allowing sensitive operations

import { neon } from '@neondatabase/serverless';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'GET only' });
  }
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'DATABASE_URL not configured' });
  }

  const sql = neon(process.env.DATABASE_URL);
  
  const results = {
    usersTable: false,
    apiKeysTable: false,
    auditLogsTable: false,
    inspectionLogsTable: false,
  };

  try {
    const tables = await sql`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('users', 'api_keys', 'audit_logs', 'inspection_log')
    `;
    
    for (const row of tables) {
      results[`${row.table_name}Table`] = true;
    }
    
    const usersTableCheck = await sql`
      SELECT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'users' 
        AND column_name = 'role'
      )
    `;
    
    results.usersTableReady = !!usersTableCheck[0]?.exists;
    
    res.json({
      status: 'ok',
      message: 'Auth setup validation complete',
      tables: results,
      ready: results.usersTable && results.usersTableReady && results.apiKeysTable,
      note: 'Run POST /api/auth/setup to provision missing tables',
    });
  } catch (err) {
    console.error('[auth/setup/validate] Error:', err);
    res.status(500).json({ error: 'Setup validation failed' });
  }
}