'use strict';

const crypto = require('crypto');
const doctorsRepository = require('../models/doctors.repository');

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

const ALLOWED_SORTS = ['fullName', 'experienceYears', 'slotMinutes', 'createdAt'];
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

function normalizeRoom(room) {
  return String(room).trim().toLowerCase();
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

  let page = null;
  let limit = null;
  const usePagination = options.paginate || query.page !== undefined || query.limit !== undefined;

  if (usePagination) {
    const rawPage = query.page !== undefined && String(query.page).trim() !== ''
      ? String(query.page).trim()
      : '1';
    const rawLimit = query.limit !== undefined && String(query.limit).trim() !== ''
      ? String(query.limit).trim()
      : String(options.defaultLimit || 5);

    page = Number(rawPage);
    limit = Number(rawLimit);

    if (!Number.isInteger(page) || page < 1) {
      throw createDomainError('INVALID_QUERY', 'Page must be a positive integer');
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw createDomainError('INVALID_QUERY', 'Limit must be an integer between 1 and 50');
    }
  }

  let items = await doctorsRepository.findAll();

  if (q !== '') {
    const needle = q.toLowerCase();
    items = items.filter((doc) => {
      return (
        doc.fullName.toLowerCase().includes(needle) ||
        doc.room.toLowerCase().includes(needle) ||
        doc.specialty.toLowerCase().includes(needle)
      );
    });
  }

  if (specialty !== '') {
    items = items.filter((doc) => doc.specialty === specialty);
  }

  items = [...items].sort((a, b) => {
    const valA = a[sort];
    const valB = b[sort];
    let comparison;

    if (typeof valA === 'number' && typeof valB === 'number') {
      comparison = valA - valB;
    } else {
      comparison = String(valA).localeCompare(String(valB), undefined, { sensitivity: 'base' });
    }

    return order === 'asc' ? comparison : -comparison;
  });

  const total = items.length;
  let totalPages = 1;
  let pagedItems = items;

  if (usePagination) {
    totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    pagedItems = items.slice(start, start + limit);
  }

  return {
    items: pagedItems,
    total,
    filters: { q, specialty, sort, order },
    pagination: usePagination
      ? {
          page,
          limit,
          total,
          totalPages,
          hasPrev: page > 1,
          hasNext: page < totalPages
        }
      : null
  };
}

async function getDoctorById(id) {
  return doctorsRepository.findById(id);
}

async function ensureRoomAvailable(room, ignoreId = null) {
  const target = normalizeRoom(room);
  const doctors = await doctorsRepository.findAll();
  const conflict = doctors.find(
    (doc) => doc.id !== ignoreId && normalizeRoom(doc.room) === target
  );

  if (conflict) {
    throw createDomainError(
      'CONFLICT',
      `Room "${room}" is already assigned to ${conflict.fullName}`,
      { room: `Room "${room}" is already assigned to ${conflict.fullName}` }
    );
  }
}

async function createDoctor(data) {
  await ensureRoomAvailable(data.room);

  const now = new Date().toISOString();
  const doctor = {
    id: crypto.randomUUID(),
    fullName: data.fullName,
    specialty: data.specialty,
    experienceYears: data.experienceYears,
    room: data.room,
    workingDays: data.workingDays,
    slotMinutes: data.slotMinutes,
    createdAt: now,
    updatedAt: now
  };

  return doctorsRepository.create(doctor);
}

async function updateDoctor(existing, data) {
  await ensureRoomAvailable(data.room, existing.id);

  const updated = {
    ...existing,
    fullName: data.fullName,
    specialty: data.specialty,
    experienceYears: data.experienceYears,
    room: data.room,
    workingDays: data.workingDays,
    slotMinutes: data.slotMinutes,
    updatedAt: new Date().toISOString()
  };

  return doctorsRepository.update(existing.id, updated);
}

async function deleteDoctor(id) {
  return doctorsRepository.remove(id);
}

module.exports = {
  SPECIALTIES,
  WEEKDAYS,
  ALLOWED_SORTS,
  ALLOWED_ORDERS,
  doctorSchema,
  listDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
  deleteDoctor
};
