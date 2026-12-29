'use strict';

const { pool } = require('../db/pool');

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function toDateString(value) {
  if (!value) {
    return null;
  }
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
}

function mapPatientRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    dateOfBirth: toDateString(row.date_of_birth),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

async function findAll() {
  const result = await pool.query(
    `SELECT id, full_name, email, phone, date_of_birth, created_at, updated_at
     FROM patients
     ORDER BY full_name ASC`
  );
  return result.rows.map(mapPatientRow);
}

async function findById(id) {
  const result = await pool.query(
    `SELECT id, full_name, email, phone, date_of_birth, created_at, updated_at
     FROM patients
     WHERE id = $1`,
    [id]
  );
  return result.rows.length > 0 ? mapPatientRow(result.rows[0]) : null;
}

async function create(data) {
  const result = await pool.query(
    `INSERT INTO patients (full_name, email, phone, date_of_birth)
     VALUES ($1, $2, $3, $4)
     RETURNING id, full_name, email, phone, date_of_birth, created_at, updated_at`,
    [data.fullName, data.email, data.phone, data.dateOfBirth || null]
  );
  return mapPatientRow(result.rows[0]);
}

module.exports = {
  findAll,
  findById,
  create
};
