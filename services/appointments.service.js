'use strict';

const appointmentsRepository = require('../models/appointments.repository');
const patientsRepository = require('../models/patients.repository');

const APPOINTMENT_STATUSES = ['scheduled', 'completed', 'cancelled'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const appointmentSchema = {
  patientId: { type: 'string', required: false, min: 1, max: 60 },
  patientName: { type: 'string', required: false, min: 2, max: 120 },
  patientEmail: { type: 'string', required: false, min: 5, max: 160, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  patientPhone: { type: 'string', required: false, min: 6, max: 30 },
  startsAt: { type: 'date', required: true },
  notes: { type: 'string', required: false, min: 0, max: 500 }
};

const patientSchema = {
  fullName: { type: 'string', required: true, min: 2, max: 120 },
  email: { type: 'string', required: true, min: 5, max: 160, pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { type: 'string', required: true, min: 6, max: 30 },
  dateOfBirth: { type: 'date', required: false }
};

function createDomainError(code, message, errors) {
  const err = new Error(message);
  err.code = code;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

function getWeekdayKey(startsAtValue) {
  const str = String(startsAtValue).trim();
  const datePartMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (datePartMatch) {
    const year = Number(datePartMatch[1]);
    const month = Number(datePartMatch[2]);
    const day = Number(datePartMatch[3]);
    const utcDate = new Date(Date.UTC(year, month - 1, day));
    return DAY_KEYS[utcDate.getUTCDay()];
  }
  return DAY_KEYS[new Date(str).getUTCDay()];
}

function normalizeStartsAt(startsAtValue) {
  const raw = String(startsAtValue).trim();
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) {
    return `${raw}:00Z`;
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw createDomainError('VALIDATION_ERROR', 'Invalid appointment date/time', {
      startsAt: 'Invalid appointment date/time'
    });
  }
  return parsed.toISOString();
}

async function listDoctorAppointments(doctorId, statusQuery = '') {
  const status = String(statusQuery || '').trim().toLowerCase();
  if (status !== '' && !APPOINTMENT_STATUSES.includes(status)) {
    throw createDomainError(
      'INVALID_QUERY',
      `Invalid status filter. Allowed: ${APPOINTMENT_STATUSES.join(', ')}`
    );
  }
  return appointmentsRepository.findByDoctorId(doctorId, status);
}

async function bookAppointment(doctorId, data) {
  const hasExistingPatient = Boolean(data.patientId);
  const hasInlinePatient = Boolean(data.patientName || data.patientEmail || data.patientPhone);

  if (!hasExistingPatient && !hasInlinePatient) {
    throw createDomainError(
      'VALIDATION_ERROR',
      'Select an existing patient or enter new patient details',
      { patientId: 'Select an existing patient or fill in name, email, and phone' }
    );
  }

  let newPatient = null;
  if (!hasExistingPatient && hasInlinePatient) {
    const fieldErrors = {};
    if (!data.patientName) fieldErrors.patientName = 'patientName is required for a new patient';
    if (!data.patientEmail) fieldErrors.patientEmail = 'patientEmail is required for a new patient';
    if (!data.patientPhone) fieldErrors.patientPhone = 'patientPhone is required for a new patient';
    if (Object.keys(fieldErrors).length > 0) {
      throw createDomainError('VALIDATION_ERROR', 'New patient details are incomplete', fieldErrors);
    }
    newPatient = {
      fullName: data.patientName,
      email: data.patientEmail,
      phone: data.patientPhone
    };
  }

  const startsAtIso = normalizeStartsAt(data.startsAt);
  const weekday = getWeekdayKey(data.startsAt);

  return appointmentsRepository.bookAppointmentTransaction({
    doctorId,
    patientId: hasExistingPatient ? data.patientId : null,
    newPatient,
    startsAt: startsAtIso,
    notes: data.notes || null,
    weekday
  });
}

async function getDoctorAppointmentsReport(query = {}) {
  const rawFrom = query.from !== undefined ? String(query.from).trim() : '';
  const rawTo = query.to !== undefined ? String(query.to).trim() : '';

  if (rawFrom !== '' && (!ISO_DATE_ONLY.test(rawFrom) || Number.isNaN(Date.parse(rawFrom)))) {
    throw createDomainError('INVALID_QUERY', 'Invalid "from" date. Use YYYY-MM-DD format.');
  }

  if (rawTo !== '' && (!ISO_DATE_ONLY.test(rawTo) || Number.isNaN(Date.parse(rawTo)))) {
    throw createDomainError('INVALID_QUERY', 'Invalid "to" date. Use YYYY-MM-DD format.');
  }

  if (rawFrom !== '' && rawTo !== '' && rawFrom > rawTo) {
    throw createDomainError('INVALID_QUERY', '"from" date must be earlier than or equal to "to" date.');
  }

  const rows = await appointmentsRepository.getDoctorAppointmentsReport({
    from: rawFrom || null,
    to: rawTo || null
  });

  const totals = rows.reduce(
    (acc, row) => {
      acc.totalAppointments += row.totalAppointments;
      acc.scheduledCount += row.scheduledCount;
      acc.completedCount += row.completedCount;
      acc.cancelledCount += row.cancelledCount;
      return acc;
    },
    { totalAppointments: 0, scheduledCount: 0, completedCount: 0, cancelledCount: 0 }
  );

  return {
    filters: { from: rawFrom, to: rawTo },
    totals,
    rows
  };
}

async function listPatients() {
  return patientsRepository.findAll();
}

async function createPatient(data) {
  return patientsRepository.create(data);
}

module.exports = {
  APPOINTMENT_STATUSES,
  appointmentSchema,
  patientSchema,
  listDoctorAppointments,
  bookAppointment,
  getDoctorAppointmentsReport,
  listPatients,
  createPatient
};
