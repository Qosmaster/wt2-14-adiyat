'use strict';

const express = require('express');
const calculatorController = require('../controllers/calculator.controller');

const router = express.Router();

router.get('/', calculatorController.handleCalculate);
router.post('/', calculatorController.handleCalculate);

module.exports = router;
