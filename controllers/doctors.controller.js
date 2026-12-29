'use strict';

const doctorsService = require('../services/doctors.service');
const appointmentsService = require('../services/appointments.service');

const FLASH_MESSAGES = {
  created: 'Doctor created successfully.',
  updated: 'Doctor updated successfully.',
  deleted: 'Doctor deleted successfully.',
  booked: 'Appointment booked successfully (transaction committed).'
};

function isApiRequest(req) {
  return req.baseUrl === '/api';
}

async function list(req, res) {
  const api = isApiRequest(req);
  const result = await doctorsService.listDoctors(req.query, {
    defaultLimit: api ? 10 : 6
  });

  if (api) {
    return res.json({
      data: result.items,
      meta: {
        page: result.pagination.page,
        limit: result.pagination.limit,
        total: result.total
      }
    });
  }

  return res.render('doctors/list', {
    title: 'Clinic Doctors',
    doctors: result.items,
    total: result.total,
    filters: result.filters,
    pagination: result.pagination,
    specialties: doctorsService.SPECIALTIES,
    flash: FLASH_MESSAGES[req.query.msg] || null
  });
}

function renderNewForm(req, res) {
  res.render('doctors/form', {
    title: 'Add Doctor',
    mode: 'create',
    action: '/doctors',
    values: {
      fullName: '',
      specialty: '',
      experienceYears: '',
      room: '',
      workingDays: [],
      slotMinutes: 20
    },
    errors: {},
    specialties: doctorsService.SPECIALTIES,
    weekdays: doctorsService.WEEKDAYS
  });
}

async function create(req, res) {
  const doctor = await doctorsService.createDoctor(req.validated);

  if (isApiRequest(req)) {
    return res
      .status(201)
      .location(`/api/doctors/${doctor.id}`)
      .json(doctor);
  }

  return res.redirect(303, `/doctors/${doctor.id}?msg=created`);
}

async function show(req, res) {
  const includeExternal = req.query.include === 'external';

  if (isApiRequest(req)) {
    const payload = { ...req.doctor };
    if (includeExternal) {
      payload.external = await doctorsService.getExternalInfoForDoctor(req.doctor);
    }
    return res.json(payload);
  }

  const patients = await appointmentsService.listPatients();
  const externalInfo = includeExternal
    ? await doctorsService.getExternalInfoForDoctor(req.doctor)
    : null;

  return res.render('doctors/show', {
    title: req.doctor.fullName,
    doctor: req.doctor,
    patients,
    externalInfo,
    flash: FLASH_MESSAGES[req.query.msg] || null,
    bookingError: null
  });
}

function renderEditForm(req, res) {
  res.render('doctors/form', {
    title: 'Edit Doctor',
    mode: 'edit',
    action: `/doctors/${req.doctor.id}`,
    values: req.doctor,
    errors: {},
    specialties: doctorsService.SPECIALTIES,
    weekdays: doctorsService.WEEKDAYS
  });
}

async function update(req, res) {
  const doctor = await doctorsService.updateDoctor(req.doctor, req.validated);

  if (isApiRequest(req)) {
    return res.json(doctor);
  }

  return res.redirect(303, `/doctors/${doctor.id}?msg=updated`);
}

async function remove(req, res) {
  await doctorsService.deleteDoctor(req.doctor.id);

  if (isApiRequest(req)) {
    return res.status(204).send();
  }

  return res.redirect(303, '/doctors?msg=deleted');
}

module.exports = {
  list,
  renderNewForm,
  create,
  show,
  renderEditForm,
  update,
  remove
};
