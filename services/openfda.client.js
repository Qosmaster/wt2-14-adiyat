'use strict';

const cacheRepository = require('../models/cache.repository');

const SPECIALTY_REFERENCE_DRUGS = {
  therapist: 'ibuprofen',
  cardiologist: 'aspirin',
  pediatrician: 'acetaminophen',
  neurologist: 'sumatriptan',
  dermatologist: 'hydrocortisone',
  surgeon: 'naproxen',
  dentist: 'lidocaine'
};

function createUpstreamError(status, name, message) {
  const err = new Error(message);
  err.status = status;
  err.name = name;
  return err;
}

function cleanText(arr, maxLen = 320) {
  if (!Array.isArray(arr) || arr.length === 0) {
    return null;
  }
  const text = String(arr[0]).replace(/\s+/g, ' ').trim();
  if (text.length <= maxLen) {
    return text;
  }
  return `${text.slice(0, maxLen - 3).trim()}...`;
}

function firstValue(arr, fallback = 'Not specified') {
  if (!Array.isArray(arr) || arr.length === 0) {
    return fallback;
  }
  return String(arr[0]).trim() || fallback;
}

function getReferenceDrugForSpecialty(specialty) {
  return SPECIALTY_REFERENCE_DRUGS[specialty] || 'ibuprofen';
}

function validateDrugQuery(rawQuery) {
  const q = rawQuery !== undefined && rawQuery !== null ? String(rawQuery).trim() : '';
  if (q.length < 2 || q.length > 80 || !/^[a-zA-Z0-9\s\-]+$/.test(q)) {
    throw createUpstreamError(
      400,
      'ValidationError',
      'Query parameter "q" must be 2–80 characters (letters, numbers, spaces, hyphens).'
    );
  }
  return q;
}

function mapOpenFdaResult(query, record) {
  const openfda = record.openfda || {};
  const warningsText = cleanText(record.warnings || record.warnings_and_cautions, 360);
  const boxedWarning = cleanText(record.boxed_warning, 240);
  const combinedWarnings = boxedWarning || warningsText;

  // Server-computed clinical alert flag
  const hasWarningAlert = Boolean(
    boxedWarning ||
    (combinedWarnings && /(severe|bleeding|overdose|liver|fatal|allergic|emergency)/i.test(combinedWarnings))
  );

  return {
    query,
    brandName: firstValue(openfda.brand_name, query),
    genericName: firstValue(openfda.generic_name, query),
    manufacturer: firstValue(openfda.manufacturer_name),
    productType: firstValue(openfda.product_type),
    route: firstValue(openfda.route),
    purpose: cleanText(record.purpose || record.indications_and_usage, 260) || 'Not specified',
    dosageSummary: cleanText(record.dosage_and_administration, 260) || 'Consult prescribing physician.',
    warnings: combinedWarnings || 'No warning summary provided.',
    hasWarningAlert
  };
}

async function lookupDrug(rawQuery, options = {}) {
  const query = validateDrugQuery(rawQuery);
  const normalizedKey = `openfda:drug:${query.toLowerCase()}`;

  const cache = options.cache || cacheRepository;
  const fetchFn = options.fetchFn || global.fetch;
  const baseUrl = (options.baseUrl || process.env.OPENFDA_BASE_URL || 'https://api.fda.gov/drug').replace(/\/+$/, '');
  const timeoutMs = Number(options.timeoutMs || process.env.EXTERNAL_API_TIMEOUT_MS || 5000);
  const ttlMs = Number(options.ttlMs || process.env.EXTERNAL_CACHE_TTL_MS || 600000);

  const startedAt = process.hrtime.bigint();

  const cachedEntry = await cache.getFresh(normalizedKey, ttlMs);
  if (cachedEntry) {
    const durationMs = Number((Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(1));
    return {
      source: 'openFDA Drug Label',
      cached: true,
      cachedAt: cachedEntry.fetchedAt,
      responseTimeMs: durationMs,
      data: cachedEntry.payload
    };
  }

  const encoded = encodeURIComponent(query);
  const term = query.includes(' ') ? `"${encoded}"` : encoded;
  const url = `${baseUrl}/label.json?search=openfda.brand_name:${term}+openfda.generic_name:${term}&limit=1`;

  let response;
  try {
    response = await fetchFn(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (err) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') {
      throw createUpstreamError(504, 'GatewayTimeout', 'External openFDA API timed out.');
    }
    throw createUpstreamError(502, 'BadGateway', 'Unable to reach external openFDA API.');
  }

  if (response.status === 404) {
    throw createUpstreamError(404, 'NotFound', `No drug label found for "${query}".`);
  }

  if (!response.ok) {
    throw createUpstreamError(502, 'BadGateway', 'External openFDA API returned an error status.');
  }

  let body;
  try {
    body = await response.json();
  } catch {
    throw createUpstreamError(502, 'BadGateway', 'External openFDA API returned invalid JSON.');
  }

  if (!body || !Array.isArray(body.results) || body.results.length === 0) {
    throw createUpstreamError(404, 'NotFound', `No drug label found for "${query}".`);
  }

  const cleaned = mapOpenFdaResult(query, body.results[0]);
  const cachedAt = await cache.set(normalizedKey, cleaned);
  const durationMs = Number((Number(process.hrtime.bigint() - startedAt) / 1e6).toFixed(1));

  return {
    source: 'openFDA Drug Label',
    cached: false,
    cachedAt,
    responseTimeMs: durationMs,
    data: cleaned
  };
}

module.exports = {
  SPECIALTY_REFERENCE_DRUGS,
  getReferenceDrugForSpecialty,
  validateDrugQuery,
  lookupDrug
};
