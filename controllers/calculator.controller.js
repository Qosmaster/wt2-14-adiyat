'use strict';

const { calculateBmi } = require('../lib/calculator');
const { validateInput } = require('../lib/validate');

function isApiRequest(req) {
  return req.baseUrl === '/api';
}

function handleCalculate(req, res) {
  const raw = req.method === 'POST' ? req.body : req.query;
  const hasInput = raw.weight !== undefined || raw.height !== undefined || raw.age !== undefined;

  if (!isApiRequest(req) && req.method === 'GET' && !hasInput) {
    return res.render('calculator', {
      title: 'BMI Calculator',
      values: { weight: '', height: '', age: '' },
      errors: {},
      result: null
    });
  }

  const validation = validateInput(raw);

  if (!validation.ok) {
    if (isApiRequest(req)) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Invalid query parameters',
        errors: validation.errors
      });
    }

    return res.status(400).render('calculator', {
      title: 'BMI Calculator',
      values: {
        weight: raw.weight || '',
        height: raw.height || '',
        age: raw.age || ''
      },
      errors: validation.errors,
      result: null
    });
  }

  const result = calculateBmi(validation.values);
  const calculatedAt = new Date().toISOString();

  if (isApiRequest(req)) {
    return res.status(200).json({
      input: validation.values,
      result,
      calculatedAt
    });
  }

  return res.status(200).render('calculator', {
    title: 'BMI Calculator',
    values: validation.values,
    errors: {},
    result
  });
}

module.exports = {
  handleCalculate
};
