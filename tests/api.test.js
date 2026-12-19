'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../app');
const { validateData } = require('../middlewares/validate');
const { doctorSchema } = require('../services/doctors.service');

test('1. GET /api/doctors returns JSON array with seed records', async () => {
  const res = await request(app).get('/api/doctors');
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body));
  assert.ok(res.body.length >= 8);
});

test('2. GET /api/doctors filters by specialty and sorts ascending', async () => {
  const res = await request(app).get('/api/doctors?specialty=therapist&sort=experienceYears&order=asc');
  assert.equal(res.status, 200);
  assert.ok(res.body.length >= 2);
  assert.ok(res.body.every((d) => d.specialty === 'therapist'));
  assert.ok(res.body[0].experienceYears <= res.body[1].experienceYears);
});

test('3. GET /api/doctors rejects invalid sort field with 400', async () => {
  const res = await request(app).get('/api/doctors?sort=unknownField');
  assert.equal(res.status, 400);
  assert.equal(res.body.error, 'ValidationError');
});

test('4. GET /api/doctors/:id returns 404 JSON for missing id', async () => {
  const res = await request(app).get('/api/doctors/non-existent-id');
  assert.equal(res.status, 404);
  assert.equal(res.body.error, 'NotFound');
});

test('5. GET /api/calculate returns BMI result and 400 on invalid input', async () => {
  const okRes = await request(app).get('/api/calculate?weight=70&height=175&age=20');
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.result.bmi, 22.9);

  const badRes = await request(app).get('/api/calculate?weight=999&height=175&age=20');
  assert.equal(badRes.status, 400);
  assert.equal(badRes.body.error, 'ValidationError');
});

test('6. Validator collects multiple errors and accepts valid doctor input', () => {
  const bad = validateData(doctorSchema, {
    fullName: 'A',
    specialty: 'wizard',
    experienceYears: -5,
    room: '',
    workingDays: [],
    slotMinutes: 5
  });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.fullName);
  assert.ok(bad.errors.specialty);
  assert.ok(bad.errors.experienceYears);
  assert.ok(bad.errors.room);
  assert.ok(bad.errors.workingDays);
  assert.ok(bad.errors.slotMinutes);

  const good = validateData(doctorSchema, {
    fullName: 'Dr. Test User',
    specialty: 'therapist',
    experienceYears: '10',
    room: '404A',
    workingDays: 'mon',
    slotMinutes: '20'
  });
  assert.equal(good.ok, true);
  assert.equal(good.values.experienceYears, 10);
  assert.deepEqual(good.values.workingDays, ['mon']);
});

test('7. POST /doctors returns 400 and keeps entered values on invalid input', async () => {
  const res = await request(app)
    .post('/doctors')
    .type('form')
    .send({
      fullName: 'A',
      specialty: 'therapist',
      experienceYears: '5',
      room: '999',
      workingDays: 'mon',
      slotMinutes: '20'
    });
  assert.equal(res.status, 400);
  assert.ok(res.text.includes('999'));
});

test('8. POST /doctors returns 409 when room is already taken', async () => {
  const res = await request(app)
    .post('/doctors')
    .type('form')
    .send({
      fullName: 'Dr. Duplicate Room',
      specialty: 'therapist',
      experienceYears: '5',
      room: '101',
      workingDays: 'mon',
      slotMinutes: '20'
    });
  assert.equal(res.status, 409);
  assert.ok(res.text.includes('already assigned'));
});
