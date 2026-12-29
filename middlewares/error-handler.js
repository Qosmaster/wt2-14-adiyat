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
  500: 'InternalServerError',
  502: 'BadGateway',
  504: 'GatewayTimeout'
};

function mapDatabaseError(err, req) {
  if (err.code === '23505') {
    return {
      status: 409,
      name: 'Conflict',
      message: 'A record with this unique value already exists (duplicate room, email, or appointment slot).'
    };
  }

  if (err.code === '23503') {
    const isDeleteConflict = req.method === 'DELETE' || req.originalUrl.includes('/delete') || /still referenced/i.test(err.detail || '');
    if (isDeleteConflict) {
      return {
        status: 409,
        name: 'Conflict',
        message: 'Cannot delete this record because related appointments still exist.'
      };
    }
    return {
      status: 400,
      name: 'ValidationError',
      message: 'Referenced record does not exist.'
    };
  }

  if (err.code === '23514') {
    return {
      status: 400,
      name: 'ValidationError',
      message: 'Data violates a database integrity check rule.'
    };
  }

  if (err.code === '22P02') {
    return {
      status: 400,
      name: 'ValidationError',
      message: 'Invalid identifier or input format.'
    };
  }

  return null;
}

function errorHandler(err, req, res, next) {
  const dbMapped = mapDatabaseError(err, req);

  if (dbMapped) {
    console.error(`[DB ${err.code}]`, err.message, err.detail || '');
  }

  const status = dbMapped ? dbMapped.status : (err.status || CODE_TO_STATUS[err.code] || 500);
  const errorName = dbMapped
    ? dbMapped.name
    : (err.name && err.name !== 'Error' ? err.name : (STATUS_NAMES[status] || 'Error'));
  const message = dbMapped
    ? dbMapped.message
    : (status === 500 ? 'Something went wrong on the server.' : err.message);

  if (status === 500) {
    console.error(err.stack || err);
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

  if (
    req.method === 'POST' &&
    req.originalUrl.startsWith('/doctors') &&
    !req.originalUrl.includes('/appointments') &&
    !req.originalUrl.includes('/delete') &&
    (status === 400 || status === 409)
  ) {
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
module.exports.mapDatabaseError = mapDatabaseError;
