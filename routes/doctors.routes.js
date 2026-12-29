'use strict';

const express = require('express');
const doctorsController = require('../controllers/doctors.controller');
const appointmentsController = require('../controllers/appointments.controller');
const { doctorSchema } = require('../services/doctors.service');
const { appointmentSchema } = require('../services/appointments.service');
const validate = require('../middlewares/validate');
const loadDoctor = require('../middlewares/load-doctor');

const router = express.Router();

router.get('/', doctorsController.list);
router.get('/new', doctorsController.renderNewForm);
router.post('/', validate(doctorSchema), doctorsController.create);

router.get('/:id', loadDoctor, doctorsController.show);
router.get('/:id/edit', loadDoctor, doctorsController.renderEditForm);
router.post('/:id', loadDoctor, validate(doctorSchema), doctorsController.update);
router.post('/:id/delete', loadDoctor, doctorsController.remove);
router.post('/:id/appointments', loadDoctor, validate(appointmentSchema), appointmentsController.book);

module.exports = router;
