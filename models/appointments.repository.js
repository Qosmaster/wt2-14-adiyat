'use strict';

const { pool } = require('../db/pool');

function toIso(value) {
  return value instanceof Date ? value.toISOString() : value;
}

function mapAppointmentRow(row) {
  return {
    id: row.id,
    doctorId: row.doctor_id,
    patientId: row.patient_id,
    patientName: row.patient_name || null,
    patientEmail: row.patient_email || null,
    startsAt: toIso(row.starts_at),
    status: row.status,
    notes: row.notes,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at)
  };
}

async function findByDoctorId(doctorId, status = '') {
  const params = [doctorId];
  let statusFilter = '';

  if (status !== '') {
    params.push(status);
    statusFilter = `AND a.status = $2`;
  }

  const result = await pool.query(
    `SELECT
       a.id, a.doctor_id, a.patient_id, a.starts_at, a.status, a.notes, a.created_at, a.updated_at,
       p.full_name AS patient_name,
       p.email AS patient_email
     FROM appointments a
     INNER JOIN patients p ON p.id = a.patient_id
     WHERE a.doctor_id = $1 ${statusFilter}
     ORDER BY a.starts_at DESC`,
    params
  );

  return result.rows.map(mapAppointmentRow);
}

// Transaction: locks doctor row (FOR UPDATE), optionally inserts a new patient,
// creates the appointment, and increments doctors.total_appointments atomically.
async function bookAppointmentTransaction({ doctorId, patientId, newPatient, startsAt, notes, weekday }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const doctorRes = await client.query(
      `SELECT id, full_name, working_days, slot_minutes
       FROM doctors
       WHERE id = $1
       FOR UPDATE`,
      [doctorId]
    );

    if (doctorRes.rows.length === 0) {
      const err = new Error('Doctor not found');
      err.code = 'NOT_FOUND';
      throw err;
    }

    const doctor = doctorRes.rows[0];
    if (weekday && !doctor.working_days.includes(weekday)) {
      const err = new Error(
        `Doctor does not work on ${weekday.toUpperCase()}. Working days: ${doctor.working_days.join(', ')}`
      );
      err.code = 'VALIDATION_ERROR';
      err.errors = { startsAt: err.message };
      throw err;
    }

    let finalPatientId = patientId;
    let patientName = null;
    let patientEmail = null;

    if (newPatient) {
      const insertedPatient = await client.query(
        `INSERT INTO patients (full_name, email, phone)
         VALUES ($1, $2, $3)
         RETURNING id, full_name, email`,
        [newPatient.fullName, newPatient.email, newPatient.phone]
      );
      finalPatientId = insertedPatient.rows[0].id;
      patientName = insertedPatient.rows[0].full_name;
      patientEmail = insertedPatient.rows[0].email;
    } else {
      const patientRes = await client.query(
        `SELECT id, full_name, email FROM patients WHERE id = $1`,
        [patientId]
      );
      if (patientRes.rows.length > 0) {
        patientName = patientRes.rows[0].full_name;
        patientEmail = patientRes.rows[0].email;
      }
    }

    const apptRes = await client.query(
      `INSERT INTO appointments (doctor_id, patient_id, starts_at, status, notes)
       VALUES ($1, $2, $3::timestamptz, 'scheduled', $4)
       RETURNING id, doctor_id, patient_id, starts_at, status, notes, created_at, updated_at`,
      [doctorId, finalPatientId, startsAt, notes || null]
    );

    await client.query(
      `UPDATE doctors
       SET total_appointments = total_appointments + 1,
           updated_at = now()
       WHERE id = $1`,
      [doctorId]
    );

    await client.query('COMMIT');

    const appt = apptRes.rows[0];
    return {
      ...mapAppointmentRow({
        ...appt,
        patient_name: patientName,
        patient_email: patientEmail
      })
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function getDoctorAppointmentsReport({ from = null, to = null } = {}) {
  const result = await pool.query(
    `SELECT
       d.id,
       d.full_name,
       d.specialty,
       d.room,
       COUNT(a.id)::int AS total_appointments,
       COUNT(a.id) FILTER (WHERE a.status = 'scheduled')::int AS scheduled_count,
       COUNT(a.id) FILTER (WHERE a.status = 'completed')::int AS completed_count,
       COUNT(a.id) FILTER (WHERE a.status = 'cancelled')::int AS cancelled_count,
       COUNT(DISTINCT a.patient_id)::int AS unique_patients,
       ROUND(AVG(d.slot_minutes), 1)::float AS avg_slot_minutes
     FROM doctors d
     LEFT JOIN appointments a
       ON a.doctor_id = d.id
       AND ($1::timestamptz IS NULL OR a.starts_at >= $1::timestamptz)
       AND ($2::timestamptz IS NULL OR a.starts_at < ($2::timestamptz + interval '1 day'))
     GROUP BY d.id, d.full_name, d.specialty, d.room
     ORDER BY total_appointments DESC, d.full_name ASC`,
    [from, to]
  );

  return result.rows.map((row) => ({
    doctorId: row.id,
    fullName: row.full_name,
    specialty: row.specialty,
    room: row.room,
    totalAppointments: row.total_appointments,
    scheduledCount: row.scheduled_count,
    completedCount: row.completed_count,
    cancelledCount: row.cancelled_count,
    uniquePatients: row.unique_patients,
    avgSlotMinutes: row.avg_slot_minutes
  }));
}

module.exports = {
  findByDoctorId,
  bookAppointmentTransaction,
  getDoctorAppointmentsReport
};
