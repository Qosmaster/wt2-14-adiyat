'use strict';

const express = require('express');
const doctorsService = require('../services/doctors.service');
const appointmentsController = require('../controllers/appointments.controller');
const externalController = require('../controllers/external.controller');

const router = express.Router();

router.get('/', async (req, res) => {
  const stats = await doctorsService.getClinicStats();
  res.render('home', {
    title: 'Clinic Appointments',
    stats
  });
});

router.get('/reports', appointmentsController.report);
router.get('/prescriptions', externalController.renderPrescriptionsPage);

router.get('/about', (req, res) => {
  res.render('about', {
    title: 'About'
  });
});

module.exports = router;
