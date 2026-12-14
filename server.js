'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { calculateBmi } = require('./lib/calculator');
const { validateInput } = require('./lib/validate');
const { getHistory, addRecord, clearHistory } = require('./lib/storage');
const {
  sendHtml,
  sendJson,
  parseQuery,
  readBody,
  escapeHtml,
  escapeCsvCell
} = require('./lib/http-utils');

const PORT = Number(process.env.PORT) || 3000;
const STUDENT_NAME = 'Adiyat Smagul';
const STUDENT_ID = '251597';
const VARIANT_INFO = 'Variant 14: Clinic Appointments';

const FOOTER_HTML = `<footer>${escapeHtml(STUDENT_NAME)} | Student ID: ${escapeHtml(STUDENT_ID)} | ${escapeHtml(VARIANT_INFO)}</footer>`;

function wrapPage(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <main class="container">
    ${bodyHtml}
  </main>
  ${FOOTER_HTML}
</body>
</html>`;
}

function renderFormWithErrorsHtml(values = {}, errors = {}) {
  const body = `
    <h1>Clinic BMI Calculator</h1>
    <div class="alert-error">Please fix the validation errors below and submit again.</div>
    <form action="/calculate" method="POST">
      <div class="form-group">
        <label for="weight">Weight (kg)</label>
        <input type="number" id="weight" name="weight" step="0.1" min="20" max="300"
               class="${errors.weight ? 'input-error' : ''}"
               value="${escapeHtml(values.weight)}" required>
        ${errors.weight ? `<div class="error-msg">${escapeHtml(errors.weight)}</div>` : ''}
      </div>

      <div class="form-group">
        <label for="height">Height (cm)</label>
        <input type="number" id="height" name="height" step="0.1" min="50" max="250"
               class="${errors.height ? 'input-error' : ''}"
               value="${escapeHtml(values.height)}" required>
        ${errors.height ? `<div class="error-msg">${escapeHtml(errors.height)}</div>` : ''}
      </div>

      <div class="form-group">
        <label for="age">Age (years)</label>
        <input type="number" id="age" name="age" step="1" min="1" max="120"
               class="${errors.age ? 'input-error' : ''}"
               value="${escapeHtml(values.age)}" required>
        ${errors.age ? `<div class="error-msg">${escapeHtml(errors.age)}</div>` : ''}
      </div>

      <button type="submit">Calculate BMI</button>
    </form>
    <nav class="nav-links">
      <a href="/">Reset Form</a>
      <a href="/about">About Project</a>
    </nav>
  `;
  return wrapPage('Validation Error — Clinic BMI Calculator', body);
}

function renderResultHtml(record, recentHistory) {
  const { input, result } = record;
  const lastTen = recentHistory.slice(0, 10);

  const historyRows = lastTen.map((item) => {
    const bmiText = item.result.bmi !== null && item.result.bmi !== undefined ? item.result.bmi : 'N/A';
    return `
      <tr>
        <td>${escapeHtml(item.input.weight)} kg, ${escapeHtml(item.input.height)} cm, ${escapeHtml(item.input.age)} y</td>
        <td>${escapeHtml(bmiText)}</td>
        <td><span class="badge badge-${escapeHtml(item.result.category)}">${escapeHtml(item.result.label)}</span></td>
      </tr>
    `;
  }).join('');

  const detailsHtml = result.healthyWeightKg
    ? `<p><strong>BMI:</strong> ${escapeHtml(result.bmi)}</p>
       <p><strong>Healthy weight range:</strong> ${escapeHtml(result.healthyWeightKg.min)} – ${escapeHtml(result.healthyWeightKg.max)} kg</p>`
    : `<p><strong>BMI:</strong> ${escapeHtml(result.bmi)}</p>
       <p><strong>Note:</strong> ${escapeHtml(result.message)}</p>`;

  const body = `
    <h1>BMI Calculation Result</h1>
    <div class="result-card">
      <p><strong>Input:</strong> Weight ${escapeHtml(input.weight)} kg, Height ${escapeHtml(input.height)} cm, Age ${escapeHtml(input.age)} years</p>
      ${detailsHtml}
      <div>
        <span class="badge badge-${escapeHtml(result.category)}">${escapeHtml(result.label)}</span>
      </div>
    </div>

    <nav class="nav-links">
      <a href="/">Calculate again</a>
      <a href="#recent-history">Last 10 calculations</a>
      <a href="/api/history?limit=10">Last 10 (JSON)</a>
      <a href="/api/history.csv">Download CSV</a>
    </nav>

    <h2 id="recent-history">Last 10 Calculations</h2>
    <div class="table-wrapper">
      <table>
        <thead>
          <tr>
            <th>Input</th>
            <th>BMI</th>
            <th>Category</th>
          </tr>
        </thead>
        <tbody>
          ${historyRows || '<tr><td colspan="3">No calculations yet.</td></tr>'}
        </tbody>
      </table>
    </div>
  `;

  return wrapPage('BMI Result — Clinic Appointments', body);
}

// Route table (Bonus: Map of "METHOD /path" -> handler, centralized 404 & 405 handling)
const routes = new Map([
  ['GET /', async (req, res) => {
    const html = await fs.readFile(path.join(__dirname, 'public', 'index.html'), 'utf8');
    sendHtml(res, 200, html);
  }],

  ['GET /style.css', async (req, res) => {
    const css = await fs.readFile(path.join(__dirname, 'public', 'style.css'), 'utf8');
    res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
    res.end(css);
  }],

  ['GET /about', async (req, res) => {
    const body = `
      <h1>About This Application</h1>
      <p><strong>Student Name:</strong> ${escapeHtml(STUDENT_NAME)}</p>
      <p><strong>Student ID:</strong> ${escapeHtml(STUDENT_ID)}</p>
      <p><strong>Variant:</strong> 14 — Clinic Appointments</p>
      <p><strong>Calculator:</strong> BMI and Healthy Weight Range (WHO adult categories)</p>
      <p><strong>Course:</strong> Web Technologies 2 (Back End), WT (B) 1208</p>
      <nav class="nav-links">
        <a href="/">Back to Calculator</a>
      </nav>
    `;
    sendHtml(res, 200, wrapPage('About — Clinic Appointments', body));
  }],

  ['POST /calculate', async (req, res) => {
    const rawBody = await readBody(req);
    const validation = validateInput(rawBody);

    if (!validation.ok) {
      sendHtml(res, 400, renderFormWithErrorsHtml(rawBody, validation.errors));
      return;
    }

    const result = calculateBmi(validation.values);
    const record = await addRecord(validation.values, result);
    const history = await getHistory();
    sendHtml(res, 200, renderResultHtml(record, history));
  }],

  ['GET /api/calculate', async (req, res, url) => {
    const rawQuery = parseQuery(url.searchParams);
    const validation = validateInput(rawQuery);

    if (!validation.ok) {
      sendJson(res, 400, {
        error: 'ValidationError',
        details: validation.errors
      });
      return;
    }

    const result = calculateBmi(validation.values);
    const record = await addRecord(validation.values, result);

    sendJson(res, 200, {
      input: record.input,
      result: record.result,
      calculatedAt: record.createdAt
    });
  }],

  ['GET /api/history', async (req, res, url) => {
    const limitParam = url.searchParams.get('limit');
    let limit = 20;

    if (limitParam !== null) {
      const trimmed = limitParam.trim();
      const parsed = Number(trimmed);
      if (trimmed === '' || !Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
        sendJson(res, 400, {
          error: 'ValidationError',
          details: { limit: 'Limit must be an integer between 1 and 100' }
        });
        return;
      }
      limit = parsed;
    }

    const history = await getHistory();
    sendJson(res, 200, history.slice(0, limit));
  }],

  ['DELETE /api/history', async (req, res) => {
    await clearHistory();
    res.writeHead(204);
    res.end();
  }],

  // Bonus (+0.5): CSV export of calculation history
  ['GET /api/history.csv', async (req, res) => {
    const history = await getHistory();
    const header = 'id,createdAt,weight,height,age,bmi,category,healthyMinKg,healthyMaxKg';
    const lines = history.map((item) => {
      const minKg = item.result.healthyWeightKg ? item.result.healthyWeightKg.min : '';
      const maxKg = item.result.healthyWeightKg ? item.result.healthyWeightKg.max : '';
      return [
        item.id,
        item.createdAt,
        item.input.weight,
        item.input.height,
        item.input.age,
        item.result.bmi,
        item.result.category,
        minKg,
        maxKg
      ].map(escapeCsvCell).join(',');
    });

    const csv = [header, ...lines].join('\n') + '\n';
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="history.csv"'
    });
    res.end(csv);
  }]
]);

function getAllowedMethods(pathname) {
  const methods = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) {
      methods.push(method);
    }
  }
  return methods;
}

const server = http.createServer(async (req, res) => {
  const startTime = process.hrtime.bigint();
  const url = new URL(req.url, 'http://localhost');
  const pathname = url.pathname;
  const isApi = pathname.startsWith('/api/');

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(`${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${durationMs.toFixed(1)}ms`);
  });

  try {
    const handler = routes.get(`${req.method} ${pathname}`);
    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowedMethods = getAllowedMethods(pathname);
    if (allowedMethods.length > 0) {
      const allowHeader = allowedMethods.join(', ');
      if (isApi) {
        sendJson(
          res,
          405,
          { error: 'MethodNotAllowed', message: `Use ${allowHeader}` },
          { Allow: allowHeader }
        );
      } else {
        sendHtml(
          res,
          405,
          wrapPage('405 Method Not Allowed', `<h1>405 — Method Not Allowed</h1><p>Allowed methods: ${escapeHtml(allowHeader)}</p><a href="/">Go Home</a>`),
          { Allow: allowHeader }
        );
      }
      return;
    }

    if (isApi) {
      sendJson(res, 404, { error: 'NotFound', message: 'API endpoint not found' });
    } else {
      sendHtml(
        res,
        404,
        wrapPage('404 Not Found', '<h1>404 — Page Not Found</h1><p>The requested page does not exist.</p><a href="/">Go Home</a>')
      );
    }
  } catch (err) {
    if (err.statusCode === 413) {
      if (isApi) {
        sendJson(res, 413, { error: 'PayloadTooLarge', message: 'Request body exceeds 10 KB limit' }, { Connection: 'close' });
      } else {
        sendHtml(
          res,
          413,
          wrapPage('413 Payload Too Large', '<h1>413 — Payload Too Large</h1><p>Form submission must not exceed 10 KB.</p><a href="/">Go Back</a>'),
          { Connection: 'close' }
        );
      }
      return;
    }

    console.error('Unhandled server error:', err);
    if (!res.headersSent) {
      if (isApi) {
        sendJson(res, 500, { error: 'InternalServerError', message: 'An unexpected error occurred' });
      } else {
        sendHtml(
          res,
          500,
          wrapPage('500 Internal Server Error', '<h1>500 — Internal Server Error</h1><p>Something went wrong while processing your request.</p><a href="/">Go Home</a>')
        );
      }
    }
  }
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = { server };
