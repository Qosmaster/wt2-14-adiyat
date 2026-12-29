'use strict';

const express = require('express');
const doctorsController = require('../controllers/doctors.controller');
const appointmentsController = require('../controllers/appointments.controller');
const externalController = require('../controllers/external.controller');
const calculatorController = require('../controllers/calculator.controller');
const { doctorSchema } = require('../services/doctors.service');
const { appointmentSchema, patientSchema } = require('../services/appointments.service');
const validate = require('../middlewares/validate');
const loadDoctor = require('../middlewares/load-doctor');

const router = express.Router();

// Main resource CRUD (PostgreSQL)
router.get('/doctors', doctorsController.list);
router.post('/doctors', validate(doctorSchema), doctorsController.create);
router.get('/doctors/:id', loadDoctor, doctorsController.show);
router.put('/doctors/:id', loadDoctor, validate(doctorSchema), doctorsController.update);
router.delete('/doctors/:id', loadDoctor, doctorsController.remove);

// Nested appointments (1:N / M:N + transaction)
router.get('/doctors/:id/appointments', loadDoctor, appointmentsController.listByDoctor);
router.post('/doctors/:id/appointments', loadDoctor, validate(appointmentSchema), appointmentsController.book);

// Patients helper endpoints
router.get('/patients', appointmentsController.listPatients);
router.post('/patients', validate(patientSchema), appointmentsController.createPatient);

// SQL aggregate report
router.get('/reports/doctor-appointments', appointmentsController.report);

// External API integration (openFDA Drug Label + PostgreSQL cache)
router.get('/external/drugs', externalController.lookupDrugApi);

// A1 BMI Calculator
router.get('/calculate', calculatorController.handleCalculate);

module.exports = router;
