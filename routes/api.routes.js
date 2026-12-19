'use strict';

const express = require('express');
const doctorsController = require('../controllers/doctors.controller');
const calculatorController = require('../controllers/calculator.controller');
const loadDoctor = require('../middlewares/load-doctor');

const router = express.Router();

router.get('/doctors', doctorsController.list);
router.get('/doctors/:id', loadDoctor, doctorsController.show);
router.get('/calculate', calculatorController.handleCalculate);

module.exports = router;
