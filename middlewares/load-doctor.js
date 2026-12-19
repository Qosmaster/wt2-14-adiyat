'use strict';

const doctorsService = require('../services/doctors.service');

async function loadDoctor(req, res, next) {
  const doctor = await doctorsService.getDoctorById(req.params.id);

  if (!doctor) {
    const err = new Error('Doctor not found');
    err.status = 404;
    err.name = 'NotFound';
    return next(err);
  }

  req.doctor = doctor;
  res.locals.doctor = doctor;
  next();
}

module.exports = loadDoctor;
