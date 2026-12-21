import fs from 'fs';
import path from 'path';
import pg from 'pg';
import bcrypt from 'bcryptjs';

const { Pool } = pg;

const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx > 0) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^"|"$/g, '');
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Missing DATABASE_URL');
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  const client = await pool.connect();
  try {
    console.log('Connected to Supabase PostgreSQL...');
    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/migrations/001_schema.sql'),
      'utf8'
    );
    await client.query(schemaSql);
    console.log('Schema applied successfully.');

    const seedSql = fs.readFileSync(
      path.join(process.cwd(), 'supabase/seed.sql'),
      'utf8'
    );
    const adminHash = await bcrypt.hash('Admin@2026!', 10);
    const customerHash = await bcrypt.hash('Customer@2026!', 10);
    const finalSeed = seedSql
      .replace('__ADMIN_HASH__', adminHash)
      .replace('__CUSTOMER_HASH__', customerHash);

    await client.query(finalSeed);
    console.log('Seed data applied successfully.');
  } finally {
    client.release();
    await pool.end();
  }
}

run().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});

