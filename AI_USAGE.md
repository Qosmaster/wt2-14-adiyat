# AI Usage Disclosure

- **AI Tool Used:** Gemini
- **Parts Assisted:** Initial structure for the pure Node.js HTTP server (`server.js`), helper modules (`lib/`), responsive HTML/CSS templates, and unit test scaffolding for Variant 14 (Clinic Appointments — BMI Calculator).
- **My Own Changes & Verification:**
  - Added my personal student details (name and student ID) to the page footers, `/about` route, and initial seed record in `data/history.json`.
  - Verified the BMI formula, WHO adult category boundaries, and healthy weight range calculations manually and ran all tests with `npm test`.
  - Tested every endpoint, status code (200, 204, 400, 404, 405, 413, 500), and CSV export using a browser and Postman.
  - Reviewed each module to understand and explain the full request lifecycle during the defense.
