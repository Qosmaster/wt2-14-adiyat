'use strict';

const { pool } = require('../db/pool');

const SORT_COLUMNS = {
  fullName: 'full_name',
  experienceYears: 'experience_years',
  slotMinutes: 'slot_minutes',
  createdAt: 'created_at',
  totalAppointments: 'total_appointments'
};

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function mapDoctorRow(row) {
  return {
    id: row.id,
    fullName: row.full_name,
    specialty: row.specialty,
    experienceYears: Number(row.experience_years),
    room: row.room,
    workingDays: Array.isArray(row.working_days) ? row.working_days : [],
    slotMinutes: Number(row.slot_minutes),
    totalAppointments: Number(row.total_appointments || 0),
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

function mapDoctorWithAppointments(rows) {
  if (!rows || rows.length === 0) {
    return null;
  }

  const doctor = mapDoctorRow(rows[0]);
  doctor.appointments = [];

  for (const row of rows) {
    if (row.appointment_id) {
      doctor.appointments.push({
        id: row.appointment_id,
        doctorId: row.id,
        patientId: row.patient_id,
        patientName: row.patient_name,
        patientEmail: row.patient_email,
        startsAt: toIso(row.starts_at),
        status: row.appointment_status,
        notes: row.appointment_notes,
        createdAt: toIso(row.appointment_created_at)
      });
    }
  }

  return doctor;
}

async function findAll({ q = '', specialty = '', sort = 'createdAt', order = 'desc', page = 1, limit = 10 } = {}) {
  const conditions = [];
  const params = [];

  if (q !== '') {
    params.push(`%${q}%`);
    const idx = params.length;
    conditions.push(`(full_name ILIKE $${idx} OR room ILIKE $${idx} OR specialty ILIKE $${idx})`);
  }

  if (specialty !== '') {
    params.push(specialty);
    conditions.push(`specialty = $${params.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sortColumn = SORT_COLUMNS[sort] || 'created_at';
  const sortDirection = order === 'asc' ? 'ASC' : 'DESC';

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total FROM doctors ${whereClause}`,
    params
  );
  const total = countResult.rows[0].total;

  const dataParams = [...params];
  dataParams.push(limit);
  const limitIdx = dataParams.length;
  dataParams.push((page - 1) * limit);
  const offsetIdx = dataParams.length;

  const dataResult = await pool.query(
    `SELECT id, full_name, specialty, experience_years, room, working_days, slot_minutes, total_appointments, created_at, updated_at
     FROM doctors
     ${whereClause}
     ORDER BY ${sortColumn} ${sortDirection}, id ASC
     LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
    dataParams
  );

  return {
    items: dataResult.rows.map(mapDoctorRow),
    total
  };
}

async function findById(id) {
  const result = await pool.query(
    `SELECT id, full_name, specialty, experience_years, room, working_days, slot_minutes, total_appointments, created_at, updated_at
     FROM doctors
     WHERE id = $1`,
    [id]
  );

  return result.rows.length > 0 ? mapDoctorRow(result.rows[0]) : null;
}

// Single LEFT JOIN query — avoids the N+1 problem when loading doctor details + appointments
async function findByIdWithAppointments(id) {
  const result = await pool.query(
    `SELECT
       d.id,
       d.full_name,
       d.specialty,
       d.experience_years,
       d.room,
       d.working_days,
       d.slot_minutes,
       d.total_appointments,
       d.created_at,
       d.updated_at,
       a.id AS appointment_id,
       a.patient_id,
       a.starts_at,
       a.status AS appointment_status,
       a.notes AS appointment_notes,
       a.created_at AS appointment_created_at,
       p.full_name AS patient_name,
       p.email AS patient_email
     FROM doctors d
     LEFT JOIN appointments a ON a.doctor_id = d.id
     LEFT JOIN patients p ON p.id = a.patient_id
     WHERE d.id = $1
     ORDER BY a.starts_at DESC NULLS LAST`,
    [id]
  );

  return mapDoctorWithAppointments(result.rows);
}

async function findByRoom(room, ignoreId = null) {
  const params = [room.trim().toLowerCase()];
  let sql = `SELECT id, full_name, room FROM doctors WHERE lower(room) = $1`;

  if (ignoreId) {
    params.push(ignoreId);
    sql += ` AND id <> $2`;
  }

  const result = await pool.query(sql, params);
  return result.rows[0] || null;
}

async function create(data) {
  const result = await pool.query(
    `INSERT INTO doctors (full_name, specialty, experience_years, room, working_days, slot_minutes)
     VALUES ($1, $2, $3, $4, $5::text[], $6)
     RETURNING id, full_name, specialty, experience_years, room, working_days, slot_minutes, total_appointments, created_at, updated_at`,
    [
      data.fullName,
      data.specialty,
      data.experienceYears,
      data.room,
      data.workingDays,
      data.slotMinutes
    ]
  );

  return mapDoctorRow(result.rows[0]);
}

async function update(id, data) {
  const result = await pool.query(
    `UPDATE doctors
     SET full_name = $1,
         specialty = $2,
         experience_years = $3,
         room = $4,
         working_days = $5::text[],
         slot_minutes = $6,
         updated_at = now()
     WHERE id = $7
     RETURNING id, full_name, specialty, experience_years, room, working_days, slot_minutes, total_appointments, created_at, updated_at`,
    [
      data.fullName,
      data.specialty,
      data.experienceYears,
      data.room,
      data.workingDays,
      data.slotMinutes,
      id
    ]
  );

  return result.rows.length > 0 ? mapDoctorRow(result.rows[0]) : null;
}

async function remove(id) {
  const result = await pool.query(
    `DELETE FROM doctors WHERE id = $1 RETURNING id`,
    [id]
  );
  return result.rowCount > 0;
}

async function getClinicStats() {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM doctors) AS doctors_count,
      (SELECT COUNT(*)::int FROM patients) AS patients_count,
      (SELECT COUNT(*)::int FROM appointments WHERE status = 'scheduled') AS scheduled_count,
      (SELECT COUNT(DISTINCT specialty)::int FROM doctors) AS specialties_count
  `);
  const row = result.rows[0];
  return {
    doctorsCount: row.doctors_count,
    patientsCount: row.patients_count,
    scheduledCount: row.scheduled_count,
    specialtiesCount: row.specialties_count
  };
}

module.exports = {
  SORT_COLUMNS,
  findAll,
  findById,
  findByIdWithAppointments,
  findByRoom,
  create,
  update,
  remove,
  getClinicStats
};
