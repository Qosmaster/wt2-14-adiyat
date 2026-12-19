'use strict';

const doctorsService = require('../services/doctors.service');

const CODE_TO_STATUS = {
  VALIDATION_ERROR: 400,
  INVALID_QUERY: 400,
  NOT_FOUND: 404,
  CONFLICT: 409
};

const STATUS_NAMES = {
  400: 'ValidationError',
  404: 'NotFound',
  409: 'Conflict',
  500: 'InternalServerError'
};

function errorHandler(err, req, res, next) {
  const status = err.status || CODE_TO_STATUS[err.code] || 500;
  const errorName = err.name && err.name !== 'Error' ? err.name : (STATUS_NAMES[status] || 'Error');
  const message = status === 500 ? 'Something went wrong on the server.' : err.message;

  if (status === 500) {
    console.error(err.stack);
  }

  if (req.originalUrl.startsWith('/api/')) {
    const payload = {
      error: errorName,
      message
    };
    if (err.errors) {
      payload.errors = err.errors;
    }
    return res.status(status).json(payload);
  }

  if (req.method === 'POST' && req.originalUrl.startsWith('/doctors') && (status === 400 || status === 409)) {
    const isEdit = Boolean(req.doctor);
    const body = req.body || {};
    const rawDays = body.workingDays;
    const normalizedDays = Array.isArray(rawDays)
      ? rawDays
      : (rawDays ? [rawDays] : []);

    return res.status(status).render('doctors/form', {
      title: isEdit ? 'Edit Doctor' : 'Add Doctor',
      mode: isEdit ? 'edit' : 'create',
      action: isEdit ? `/doctors/${req.doctor.id}` : '/doctors',
      values: {
        ...body,
        workingDays: normalizedDays
      },
      errors: err.errors || { form: message },
      specialties: doctorsService.SPECIALTIES,
      weekdays: doctorsService.WEEKDAYS
    });
  }

  return res.status(status).render('error', {
    title: `${status} - ${errorName}`,
    status,
    message
  });
}

module.exports = errorHandler;
