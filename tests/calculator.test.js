'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateBmi } = require('../lib/calculator');

test('1. Normal BMI calculation and healthy range', () => {
  const res = calculateBmi({ weight: 70, height: 175, age: 25 });
  assert.equal(res.bmi, 22.9);
  assert.equal(res.category, 'normal');
  assert.deepEqual(res.healthyWeightKg, { min: 56.7, max: 76.3 });
});

test('2. Underweight category', () => {
  const res = calculateBmi({ weight: 50, height: 175, age: 22 });
  assert.equal(res.bmi, 16.3);
  assert.equal(res.category, 'underweight');
});

test('3. Overweight category', () => {
  const res = calculateBmi({ weight: 85, height: 175, age: 30 });
  assert.equal(res.bmi, 27.8);
  assert.equal(res.category, 'overweight');
});

test('4. Obese category', () => {
  const res = calculateBmi({ weight: 100, height: 175, age: 40 });
  assert.equal(res.bmi, 32.7);
  assert.equal(res.category, 'obese');
});

test('5. Boundary value: BMI exactly 18.5 is normal', () => {
  const res = calculateBmi({ weight: 74, height: 200, age: 25 });
  assert.equal(res.bmi, 18.5);
  assert.equal(res.category, 'normal');
});

test('6. Boundary value: BMI exactly 25.0 is overweight', () => {
  const res = calculateBmi({ weight: 100, height: 200, age: 25 });
  assert.equal(res.bmi, 25.0);
  assert.equal(res.category, 'overweight');
});

test('7. Boundary value: BMI exactly 30.0 is obese', () => {
  const res = calculateBmi({ weight: 120, height: 200, age: 25 });
  assert.equal(res.bmi, 30.0);
  assert.equal(res.category, 'obese');
});

test('8. Underage input returns message instead of adult category', () => {
  const res = calculateBmi({ weight: 55, height: 165, age: 16 });
  assert.equal(res.bmi, 20.2);
  assert.equal(res.category, 'underage');
  assert.equal(res.healthyWeightKg, null);
  assert.ok(res.message.toLowerCase().includes('18'));
});
