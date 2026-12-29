'use strict';

const appointmentsService = require('../services/appointments.service');

function isApiRequest(req) {
  return req.baseUrl === '/api';
}

async function listByDoctor(req, res) {
  const appointments = await appointmentsService.listDoctorAppointments(
    req.doctor.id,
    req.query.status
  );
  return res.json(appointments);
}

async function book(req, res) {
  const appointment = await appointmentsService.bookAppointment(
    req.doctor.id,
    req.validated
  );

  if (isApiRequest(req)) {
    return res.status(201).json(appointment);
  }

  return res.redirect(303, `/doctors/${req.doctor.id}?msg=booked`);
}

async function report(req, res) {
  const data = await appointmentsService.getDoctorAppointmentsReport(req.query);

  if (isApiRequest(req)) {
    return res.json({
      report: 'doctor-appointments',
      filters: data.filters,
      totals: data.totals,
      data: data.rows
    });
  }

  return res.render('reports', {
    title: 'Doctor Appointments Report',
    filters: data.filters,
    totals: data.totals,
    rows: data.rows
  });
}

async function listPatients(req, res) {
  const patients = await appointmentsService.listPatients();
  return res.json(patients);
}

async function createPatient(req, res) {
  const patient = await appointmentsService.createPatient(req.validated);
  return res.status(201).json(patient);
}

module.exports = {
  listByDoctor,
  book,
  report,
  listPatients,
  createPatient
};
