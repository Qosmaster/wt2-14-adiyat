# Clinic Appointments — Assignment 2 (Express 5 + MVC)

**Student:** Adiyat Smagul  
**Student ID:** 251597  
**Variant:** 14 — Clinic Appointments  
**Main Resource:** Doctor (`fullName`, `specialty`, `experienceYears`, `room`, `workingDays`, `slotMinutes`)

## How to Run

```bash
npm install
npm start
```

Development mode with auto-reload:

```bash
npm run dev
```

Run all tests (A1 calculator tests + A2 API & validator tests):

```bash
npm test
```

Open `http://localhost:3000`.

## Architecture

* `app.js` / `server.js` — Express app configuration separated from `app.listen()`.
* `routes/` — Express routers mounted by prefix (`/`, `/doctors`, `/calculator`, `/api`).
* `controllers/` — Handles `req`/`res`, shared between EJS pages and JSON API endpoints.
* `services/` — Domain logic, filtering, sorting, pagination, and business rules (no `req`/`res` or HTTP status codes).
* `models/` — Async JSON file persistence in `data/doctors.json` using `fs/promises` and a write queue.
* `middlewares/` — Custom `logger`, reusable `validate(schema)` factory, `loadDoctor`, `notFound`, and central `errorHandler`.
* `views/` — EJS templates with shared `header.ejs` and `footer.ejs` partials.
* `lib/calculator.js` — A1 pure BMI calculator (unchanged).

## Business Rule

**Unique Consultation Room (`409 Conflict`):** Each clinic consultation room can only be assigned to one doctor at a time (checked case-insensitively in `services/doctors.service.js`). Creating or updating a doctor with a room already assigned to another doctor throws a domain `CONFLICT` error, which the error handler converts to HTTP `409` (re-rendering the form with the error message and entered values).

## Pages (EJS)

| Method | Path | Purpose | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/` | Home page with links | 200 | — |
| GET | `/doctors` | List with search (`?q=`), filter (`?specialty=`), sort (`?sort=&order=`), pagination (`?page=&limit=`) | 200 | 400 |
| GET | `/doctors/new` | Empty create form | 200 | — |
| POST | `/doctors` | Create doctor | 303 redirect to `/doctors/:id` | 400, 409 |
| GET | `/doctors/:id` | Doctor details | 200 | 404 |
| GET | `/doctors/:id/edit` | Filled edit form | 200 | 404 |
| POST | `/doctors/:id` | Update doctor | 303 redirect to `/doctors/:id` | 400, 404, 409 |
| POST | `/doctors/:id/delete` | Delete doctor (with confirmation) | 303 redirect to `/doctors` | 404 |
| GET/POST | `/calculator` | A1 BMI calculator as EJS view | 200 | 400 |
| GET | `/about` | Student name, ID, variant, domain | 200 | — |

## JSON API Endpoints

| Method | Path | Purpose | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/doctors` | JSON array supporting `q`, `specialty`, `sort`, `order` | 200 | 400 |
| GET | `/api/doctors/:id` | Single doctor JSON object | 200 | 404 |
| GET | `/api/calculate` | A1 BMI calculator JSON result | 200 | 400 |

## Bonus Features

1. **Pagination** on `/doctors` (`?page=&limit=`) with Previous/Next links preserving active search, filter, and sort parameters.
2. **Automated tests** (`tests/api.test.js`) using `node:test` and `supertest` (devDependency) covering JSON endpoints and the validator middleware.

## Screenshots

1. List with filters: `screenshots/01_list_filters.png`
2. Form with validation errors: `screenshots/02_form_errors.png`
3. Doctor details: `screenshots/03_details.png`
4. 404 page: `screenshots/04_not_found.png`
5. XSS `<script>` test: `screenshots/05_xss_test.png`

![List with filters](screenshots/01_list_filters.png)
![Form with validation errors](screenshots/02_form_errors.png)
![Doctor details](screenshots/03_details.png)
![404 page](screenshots/04_not_found.png)
![XSS test](screenshots/05_xss_test.png)
