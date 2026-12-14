'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateBmi } = require('../lib/calculator');

test('1. Typical input: normal weight (70 kg, 175 cm, age 20)', () => {
  // 70 / (1.75^2) = 22.857... -> 22.9
  // healthy min: 18.5 * 3.0625 = 56.65625 -> 56.7
  // healthy max: 24.9 * 3.0625 = 76.25625 -> 76.3
  const res = calculateBmi({ weight: 70, height: 175, age: 20 });
  assert.equal(res.bmi, 22.9);
  assert.equal(res.category, 'normal');
  assert.deepEqual(res.healthyWeightKg, { min: 56.7, max: 76.3 });
});

test('2. Typical input: overweight (85 kg, 175 cm, age 30)', () => {
  // 85 / 3.0625 = 27.755... -> 27.8
  const res = calculateBmi({ weight: 85, height: 175, age: 30 });
  assert.equal(res.bmi, 27.8);
  assert.equal(res.category, 'overweight');
  assert.deepEqual(res.healthyWeightKg, { min: 56.7, max: 76.3 });
});

test('3. Category: underweight (< 18.5)', () => {
  // 50 / 3.0625 = 16.326... -> 16.3
  const res = calculateBmi({ weight: 50, height: 175, age: 22 });
  assert.equal(res.bmi, 16.3);
  assert.equal(res.category, 'underweight');
});

test('4. Category: obese (>= 30)', () => {
  // 100 / 3.0625 = 32.653... -> 32.7
  const res = calculateBmi({ weight: 100, height: 175, age: 40 });
  assert.equal(res.bmi, 32.7);
  assert.equal(res.category, 'obese');
});

test('5. Boundary value: BMI exactly 18.5 is normal', () => {
  // 74 / (2.0^2) = 18.5
  const res = calculateBmi({ weight: 74, height: 200, age: 25 });
  assert.equal(res.bmi, 18.5);
  assert.equal(res.category, 'normal');
});

test('6. Boundary value: BMI exactly 25.0 is overweight', () => {
  // 100 / (2.0^2) = 25.0
  const res = calculateBmi({ weight: 100, height: 200, age: 25 });
  assert.equal(res.bmi, 25.0);
  assert.equal(res.category, 'overweight');
});

test('7. Boundary value: BMI exactly 30.0 is obese', () => {
  // 120 / (2.0^2) = 30.0
  const res = calculateBmi({ weight: 120, height: 200, age: 25 });
  assert.equal(res.bmi, 30.0);
  assert.equal(res.category, 'obese');
});

test('8. Boundary value: under age 18 returns underage message', () => {
  // 55 / (1.65^2) = 20.202... -> 20.2
  const res = calculateBmi({ weight: 55, height: 165, age: 17 });
  assert.equal(res.bmi, 20.2);
  assert.equal(res.category, 'underage');
  assert.equal(res.healthyWeightKg, null);
  assert.match(res.message, /under 18/i);
});
