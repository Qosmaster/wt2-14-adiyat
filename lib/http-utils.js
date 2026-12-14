'use strict';

function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders
  });
  res.end(html);
}

function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders
  });
  res.end(JSON.stringify(data, null, 2));
}

function parseQuery(searchParams) {
  const obj = {};
  for (const [key, value] of searchParams.entries()) {
    obj[key] = value;
  }
  return obj;
}

/**
 * Reads an application/x-www-form-urlencoded body as a stream.
 * Rejects with err.statusCode = 413 if the body exceeds maxBytes (default 10 KB).
 */
function readBody(req, maxBytes = 10 * 1024) {
  return new Promise((resolve, reject) => {
    let totalBytes = 0;
    let rejected = false;
    const chunks = [];

    req.on('data', (chunk) => {
      if (rejected) return;

      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        rejected = true;
        const err = new Error('Payload Too Large');
        err.statusCode = 413;
        req.resume(); // Drain remaining bytes so we can cleanly send 413
        reject(err);
        return;
      }

      chunks.push(chunk);
    });

    req.on('end', () => {
      if (rejected) return;
      const rawBody = Buffer.concat(chunks).toString('utf8');
      const params = new URLSearchParams(rawBody);
      resolve(parseQuery(params));
    });

    req.on('error', (err) => {
      if (rejected) return;
      rejected = true;
      reject(err);
    });
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function escapeCsvCell(value) {
  const text = String(value ?? '');
  if (text.includes(',') || text.includes('"') || text.includes('\n')) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

module.exports = {
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
  escapeHtml,
  escapeCsvCell
};
