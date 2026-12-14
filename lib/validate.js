'use strict';

const LIMITS = {
  weight: { min: 20, max: 300 },
  height: { min: 50, max: 250 },
  age: { min: 1, max: 120 }
};

/**
 * Validates raw string/object input from a form or query string.
 * Checks presence before Number() conversion so "" never becomes 0.
 * Returns all field errors at once.
 *
 * @param {Record<string, unknown>} raw
 * @returns {{ ok: boolean, values: { weight?: number, height?: number, age?: number }, errors: Record<string, string> }}
 */
function validateInput(raw = {}) {
  const errors = {};
  const values = {};

  // Weight (kg)
  const rawWeight = raw.weight !== undefined && raw.weight !== null ? String(raw.weight).trim() : '';
  if (rawWeight === '') {
    errors.weight = 'Weight is required';
  } else {
    const weight = Number(rawWeight);
    if (!Number.isFinite(weight) || weight < LIMITS.weight.min || weight > LIMITS.weight.max) {
      errors.weight = `Weight must be between ${LIMITS.weight.min} and ${LIMITS.weight.max} kg`;
    } else {
      values.weight = weight;
    }
  }

  // Height (cm)
  const rawHeight = raw.height !== undefined && raw.height !== null ? String(raw.height).trim() : '';
  if (rawHeight === '') {
    errors.height = 'Height is required';
  } else {
    const height = Number(rawHeight);
    if (!Number.isFinite(height) || height < LIMITS.height.min || height > LIMITS.height.max) {
      errors.height = `Height must be between ${LIMITS.height.min} and ${LIMITS.height.max} cm`;
    } else {
      values.height = height;
    }
  }

  // Age (whole years)
  const rawAge = raw.age !== undefined && raw.age !== null ? String(raw.age).trim() : '';
  if (rawAge === '') {
    errors.age = 'Age is required';
  } else {
    const age = Number(rawAge);
    if (!Number.isInteger(age) || age < LIMITS.age.min || age > LIMITS.age.max) {
      errors.age = `Age must be a whole number between ${LIMITS.age.min} and ${LIMITS.age.max}`;
    } else {
      values.age = age;
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values,
    errors
  };
}

module.exports = { validateInput, LIMITS };
