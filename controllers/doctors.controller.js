'use strict';

const doctorsService = require('../services/doctors.service');

const FLASH_MESSAGES = {
  created: 'Doctor created successfully.',
  updated: 'Doctor updated successfully.',
  deleted: 'Doctor deleted successfully.'
};

function isApiRequest(req) {
  return req.baseUrl === '/api';
}

async function list(req, res) {
  const api = isApiRequest(req);
  const result = await doctorsService.listDoctors(req.query, {
    paginate: !api,
    defaultLimit: 5
  });

  if (api) {
    return res.json(result.items);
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
  res.redirect(303, `/doctors/${doctor.id}?msg=created`);
}

function show(req, res) {
  if (isApiRequest(req)) {
    return res.json(req.doctor);
  }

  return res.render('doctors/show', {
    title: req.doctor.fullName,
    doctor: req.doctor,
    flash: FLASH_MESSAGES[req.query.msg] || null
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
  res.redirect(303, `/doctors/${doctor.id}?msg=updated`);
}

async function remove(req, res) {
  await doctorsService.deleteDoctor(req.doctor.id);
  res.redirect(303, '/doctors?msg=deleted');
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
