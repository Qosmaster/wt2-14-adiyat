'use strict';

function validateData(schema, rawData) {
  const errors = {};
  const cleaned = {};
  const source = rawData || {};

  for (const [field, rules] of Object.entries(schema)) {
    const raw = source[field];

    if (rules.type === 'array') {
      let arr;
      if (raw === undefined || raw === null || raw === '') {
        arr = [];
      } else if (Array.isArray(raw)) {
        arr = raw.map((item) => String(item).trim()).filter(Boolean);
      } else {
        arr = [String(raw).trim()].filter(Boolean);
      }

      arr = [...new Set(arr)];

      if (rules.required && arr.length === 0) {
        errors[field] = `${field} is required`;
        continue;
      }

      if (rules.min !== undefined && arr.length < rules.min) {
        errors[field] = `${field} must have at least ${rules.min} item(s)`;
        continue;
      }

      if (rules.max !== undefined && arr.length > rules.max) {
        errors[field] = `${field} must have at most ${rules.max} item(s)`;
        continue;
      }

      if (rules.values) {
        const invalid = arr.filter((item) => !rules.values.includes(item));
        if (invalid.length > 0) {
          errors[field] = `${field} contains invalid value(s): ${invalid.join(', ')}`;
          continue;
        }
      }

      cleaned[field] = arr;
      continue;
    }

    const str = raw !== undefined && raw !== null ? String(raw).trim() : '';

    if (str === '') {
      if (rules.required) {
        errors[field] = `${field} is required`;
      } else {
        cleaned[field] = null;
      }
      continue;
    }

    if (rules.type === 'string') {
      if (rules.min !== undefined && str.length < rules.min) {
        errors[field] = `${field} must be at least ${rules.min} characters`;
      } else if (rules.max !== undefined && str.length > rules.max) {
        errors[field] = `${field} must be at most ${rules.max} characters`;
      } else if (rules.pattern && !rules.pattern.test(str)) {
        errors[field] = `${field} format is invalid`;
      } else {
        cleaned[field] = str;
      }
    } else if (rules.type === 'number') {
      const num = Number(str);
      if (!Number.isFinite(num)) {
        errors[field] = `${field} must be a valid number`;
      } else if (rules.min !== undefined && num < rules.min) {
        errors[field] = `${field} must be at least ${rules.min}`;
      } else if (rules.max !== undefined && num > rules.max) {
        errors[field] = `${field} must be at most ${rules.max}`;
      } else {
        cleaned[field] = num;
      }
    } else if (rules.type === 'integer') {
      const num = Number(str);
      if (!Number.isInteger(num)) {
        errors[field] = `${field} must be an integer`;
      } else if (rules.min !== undefined && num < rules.min) {
        errors[field] = `${field} must be at least ${rules.min}`;
      } else if (rules.max !== undefined && num > rules.max) {
        errors[field] = `${field} must be at most ${rules.max}`;
      } else {
        cleaned[field] = num;
      }
    } else if (rules.type === 'date') {
      const timestamp = Date.parse(str);
      if (Number.isNaN(timestamp)) {
        errors[field] = `${field} must be a valid date`;
      } else if (rules.min !== undefined && timestamp < Date.parse(rules.min)) {
        errors[field] = `${field} must be on or after ${rules.min}`;
      } else if (rules.max !== undefined && timestamp > Date.parse(rules.max)) {
        errors[field] = `${field} must be on or before ${rules.max}`;
      } else {
        cleaned[field] = str;
      }
    } else if (rules.type === 'enum') {
      if (!Array.isArray(rules.values) || !rules.values.includes(str)) {
        errors[field] = `${field} must be one of: ${(rules.values || []).join(', ')}`;
      } else {
        cleaned[field] = str;
      }
    }
  }

  return {
    ok: Object.keys(errors).length === 0,
    values: cleaned,
    errors
  };
}

function validate(schema, sourceKey = 'body') {
  return (req, res, next) => {
    const result = validateData(schema, req[sourceKey]);

    if (!result.ok) {
      const err = new Error('Validation failed');
      err.status = 400;
      err.name = 'ValidationError';
      err.errors = result.errors;
      return next(err);
    }

    req.validated = result.values;
    next();
  };
}

module.exports = validate;
module.exports.validateData = validateData;
