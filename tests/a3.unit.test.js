'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateData } = require('../middlewares/validate');
const { mapDatabaseError } = require('../middlewares/error-handler');
const { doctorSchema } = require('../services/doctors.service');
const { lookupDrug } = require('../services/openfda.client');

function createMemoryCache() {
  const store = new Map();
  return {
    async getFresh(key) {
      return store.get(key) || null;
    },
    async set(key, payload) {
      const fetchedAt = new Date().toISOString();
      store.set(key, { payload, fetchedAt });
      return fetchedAt;
    }
  };
}

test('1. Validator collects all errors on invalid doctor payload', () => {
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
});

test('2. PostgreSQL error codes map cleanly to HTTP statuses', () => {
  const dup = mapDatabaseError({ code: '23505' }, { method: 'POST', originalUrl: '/api/doctors' });
  assert.equal(dup.status, 409);

  const fkDel = mapDatabaseError(
    { code: '23503', detail: 'is still referenced from table "appointments"' },
    { method: 'DELETE', originalUrl: '/api/doctors/1' }
  );
  assert.equal(fkDel.status, 409);

  const fkInsert = mapDatabaseError(
    { code: '23503', detail: 'is not present in table "patients"' },
    { method: 'POST', originalUrl: '/api/doctors/1/appointments' }
  );
  assert.equal(fkInsert.status, 400);

  const chk = mapDatabaseError({ code: '23514' }, { method: 'POST', originalUrl: '/api/doctors' });
  assert.equal(chk.status, 400);

  const badUuid = mapDatabaseError({ code: '22P02' }, { method: 'GET', originalUrl: '/api/doctors/abc' });
  assert.equal(badUuid.status, 400);
});

test('3. openFDA client rejects invalid query with 400 before calling fetch', async () => {
  let called = false;
  await assert.rejects(
    () => lookupDrug('x', {
      cache: createMemoryCache(),
      fetchFn: async () => { called = true; }
    }),
    (err) => err.status === 400
  );
  assert.equal(called, false);
});

test('4. openFDA client maps 404, 502 (5xx / bad JSON), and 504 (timeout)', async () => {
  const cache = createMemoryCache();

  await assert.rejects(
    () => lookupDrug('notfounddrug', {
      cache,
      fetchFn: async () => ({ status: 404, ok: false })
    }),
    (err) => err.status === 404
  );

  await assert.rejects(
    () => lookupDrug('servererrdrug', {
      cache,
      fetchFn: async () => ({ status: 503, ok: false })
    }),
    (err) => err.status === 502
  );

  await assert.rejects(
    () => lookupDrug('badjsondrug', {
      cache,
      fetchFn: async () => ({
        status: 200,
        ok: true,
        json: async () => { throw new SyntaxError('Unexpected token'); }
      })
    }),
    (err) => err.status === 502
  );

  await assert.rejects(
    () => lookupDrug('timeoutdrug', {
      cache,
      fetchFn: async () => {
        const err = new Error('Timed out');
        err.name = 'TimeoutError';
        throw err;
      }
    }),
    (err) => err.status === 504
  );
});

test('5. openFDA client cleans fields and caches responses on second lookup', async () => {
  const cache = createMemoryCache();
  let calls = 0;

  const mockFetch = async () => {
    calls += 1;
    return {
      status: 200,
      ok: true,
      json: async () => ({
        results: [{
          openfda: {
            brand_name: ['Advil'],
            generic_name: ['IBUPROFEN'],
            manufacturer_name: ['Haleon'],
            product_type: ['HUMAN OTC DRUG'],
            route: ['ORAL']
          },
          purpose: ['Pain reliever / fever reducer'],
          dosage_and_administration: ['Take 1 tablet every 4 to 6 hours'],
          warnings: ['May cause severe stomach bleeding']
        }]
      })
    };
  };

  const first = await lookupDrug('ibuprofen', { cache, fetchFn: mockFetch });
  assert.equal(first.cached, false);
  assert.equal(first.data.brandName, 'Advil');
  assert.equal(first.data.hasWarningAlert, true);
  assert.equal(Object.keys(first.data).length, 10);
  assert.equal(calls, 1);

  const second = await lookupDrug('ibuprofen', { cache, fetchFn: mockFetch });
  assert.equal(second.cached, true);
  assert.equal(second.data.brandName, 'Advil');
  assert.equal(calls, 1);
});
