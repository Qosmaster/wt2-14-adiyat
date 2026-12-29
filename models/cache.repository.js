'use strict';

const { pool } = require('../db/pool');

async function getFresh(key, ttlMs) {
  const ttlSeconds = Math.max(1, Math.floor(ttlMs / 1000));
  const result = await pool.query(
    `SELECT payload, fetched_at
     FROM api_cache
     WHERE key = $1
       AND fetched_at >= now() - make_interval(secs => $2)`,
    [key, ttlSeconds]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return {
    payload: result.rows[0].payload,
    fetchedAt: result.rows[0].fetched_at instanceof Date
      ? result.rows[0].fetched_at.toISOString()
      : result.rows[0].fetched_at
  };
}

async function set(key, payload) {
  const result = await pool.query(
    `INSERT INTO api_cache (key, payload, fetched_at)
     VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE
     SET payload = EXCLUDED.payload,
         fetched_at = now()
     RETURNING fetched_at`,
    [key, JSON.stringify(payload)]
  );

  return result.rows[0].fetched_at instanceof Date
    ? result.rows[0].fetched_at.toISOString()
    : result.rows[0].fetched_at;
}

module.exports = {
  getFresh,
  set
};
