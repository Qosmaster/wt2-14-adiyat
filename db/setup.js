'use strict';

require('dotenv').config();
const fs = require('fs/promises');
const path = require('path');
const { pool, closePool } = require('./pool');

async function runSetup() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Create a .env file from .env.example first.');
  }

  const shouldReset = process.argv.includes('--reset');
  const schemaSql = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const seedSql = await fs.readFile(path.join(__dirname, 'seed.sql'), 'utf8');

  const client = await pool.connect();
  try {
    if (shouldReset) {
      console.log('Resetting database tables...');
      await client.query(`
        DROP TABLE IF EXISTS appointments;
        DROP TABLE IF EXISTS api_cache;
        DROP TABLE IF EXISTS patients;
        DROP TABLE IF EXISTS doctors;
      `);
    }

    console.log('Applying db/schema.sql...');
    await client.query(schemaSql);

    console.log('Applying db/seed.sql...');
    await client.query(seedSql);

    const counts = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM doctors) AS doctors,
        (SELECT COUNT(*)::int FROM patients) AS patients,
        (SELECT COUNT(*)::int FROM appointments) AS appointments
    `);

    const row = counts.rows[0];
    console.log(`Database ready: ${row.doctors} doctors, ${row.patients} patients, ${row.appointments} appointments.`);
  } finally {
    client.release();
    await closePool();
  }
}

runSetup().catch((err) => {
  console.error('Database setup failed:', err.message);
  process.exit(1);
});
