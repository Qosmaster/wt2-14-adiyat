'use strict';

const doctorsRepository = require('../models/doctors.repository');
const openfdaClient = require('./openfda.client');

const SPECIALTIES = [
  'therapist',
  'cardiologist',
  'pediatrician',
  'neurologist',
  'dermatologist',
  'surgeon',
  'dentist'
];

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const ALLOWED_SORTS = ['fullName', 'experienceYears', 'slotMinutes', 'createdAt', 'totalAppointments'];
const ALLOWED_ORDERS = ['asc', 'desc'];

const doctorSchema = {
  fullName: { type: 'string', required: true, min: 2, max: 120 },
  specialty: { type: 'enum', required: true, values: SPECIALTIES },
  experienceYears: { type: 'integer', required: true, min: 0, max: 60 },
  room: { type: 'string', required: true, min: 1, max: 20 },
  workingDays: { type: 'array', required: true, values: WEEKDAYS, min: 1, max: 7 },
  slotMinutes: { type: 'integer', required: true, min: 10, max: 60 }
};

function createDomainError(code, message, errors) {
  const err = new Error(message);
  err.code = code;
  if (errors) {
    err.errors = errors;
  }
  return err;
}

async function listDoctors(query = {}, options = {}) {
  const q = query.q !== undefined ? String(query.q).trim() : '';
  const specialty = query.specialty !== undefined ? String(query.specialty).trim() : '';
  const sort = query.sort !== undefined && String(query.sort).trim() !== ''
    ? String(query.sort).trim()
    : 'createdAt';
  const order = query.order !== undefined && String(query.order).trim() !== ''
    ? String(query.order).trim().toLowerCase()
    : 'desc';

  if (specialty !== '' && !SPECIALTIES.includes(specialty)) {
    throw createDomainError('INVALID_QUERY', `Invalid specialty filter: ${specialty}`);
  }

  if (!ALLOWED_SORTS.includes(sort)) {
    throw createDomainError('INVALID_QUERY', `Invalid sort field: ${sort}`);
  }

  if (!ALLOWED_ORDERS.includes(order)) {
    throw createDomainError('INVALID_QUERY', `Invalid sort order: ${order}`);
  }

  const rawPage = query.page !== undefined && String(query.page).trim() !== ''
    ? String(query.page).trim()
    : '1';
  const rawLimit = query.limit !== undefined && String(query.limit).trim() !== ''
    ? String(query.limit).trim()
    : String(options.defaultLimit || 10);

  const page = Number(rawPage);
  const limit = Number(rawLimit);

  if (!Number.isInteger(page) || page < 1) {
    throw createDomainError('INVALID_QUERY', 'Page must be a positive integer');
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw createDomainError('INVALID_QUERY', 'Limit must be an integer between 1 and 50');
  }

  const { items, total } = await doctorsRepository.findAll({
    q,
    specialty,
    sort,
    order,
    page,
    limit
  });

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return {
    items,
    total,
    filters: { q, specialty, sort, order },
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasPrev: page > 1,
      hasNext: page < totalPages
    }
  };
}

async function getDoctorById(id) {
  return doctorsRepository.findByIdWithAppointments(id);
}

async function getExternalInfoForDoctor(doctor) {
  const referenceDrug = openfdaClient.getReferenceDrugForSpecialty(doctor.specialty);
  try {
    const lookup = await openfdaClient.lookupDrug(referenceDrug);
    return {
      referenceDrug,
      cached: lookup.cached,
      data: lookup.data
    };
  } catch (err) {
    return {
      referenceDrug,
      unavailable: true,
      message: err.message || 'External drug database is temporarily unavailable.'
    };
  }
}

async function ensureRoomAvailable(room, ignoreId = null) {
  const conflict = await doctorsRepository.findByRoom(room, ignoreId);
  if (conflict) {
    throw createDomainError(
      'CONFLICT',
      `Room "${room}" is already assigned to ${conflict.full_name}`,
      { room: `Room "${room}" is already assigned to ${conflict.full_name}` }
    );
  }
}

async function createDoctor(data) {
  await ensureRoomAvailable(data.room);
  return doctorsRepository.create(data);
}

async function updateDoctor(existing, data) {
  await ensureRoomAvailable(data.room, existing.id);
  return doctorsRepository.update(existing.id, data);
}

async function deleteDoctor(id) {
  return doctorsRepository.remove(id);
}

async function getClinicStats() {
  return doctorsRepository.getClinicStats();
}

module.exports = {
  SPECIALTIES,
  WEEKDAYS,
  ALLOWED_SORTS,
  ALLOWED_ORDERS,
  doctorSchema,
  listDoctors,
  getDoctorById,
  getExternalInfoForDoctor,
  createDoctor,
  updateDoctor,
  deleteDoctor,
  getClinicStats
};
