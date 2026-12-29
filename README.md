# Clinic Appointments — Assignment 3 (PostgreSQL + openFDA API)

**Student:** Adiyat Smagul  
**Student ID:** 251597  
**Variant:** 14 — Clinic Appointments  
**Main Resource:** Doctor (`doctors`, `patients`, `appointments` + bonus `api_cache`)

## 1. ER Diagram

```mermaid
erDiagram
    doctors ||--o{ appointments : "has (1:N)"
    patients ||--o{ appointments : "books (1:N)"

    doctors {
        uuid id PK
        varchar full_name
        varchar specialty
        integer experience_years
        varchar room UK
        text_array working_days
        integer slot_minutes
        integer total_appointments
        timestamptz created_at
        timestamptz updated_at
    }

    patients {
        uuid id PK
        varchar full_name
        varchar email UK
        varchar phone
        date date_of_birth
        timestamptz created_at
        timestamptz updated_at
    }

    appointments {
        uuid id PK
        uuid doctor_id FK
        uuid patient_id FK
        timestamptz starts_at
        varchar status
        text notes
        timestamptz created_at
        timestamptz updated_at
    }

    api_cache {
        text key PK
        jsonb payload
        timestamptz fetched_at
    }
```

The `appointments` table models the **M:N relationship** between `doctors` and `patients` with `UNIQUE (doctor_id, starts_at)` to prevent double booking the same doctor slot.

## 2. Database Design Choices

* **Driver choice (`pg` / node-postgres):** Chosen over an ORM to write explicit parameterized SQL (`$1, $2, ...`), control `LEFT JOIN` queries to avoid N+1 problems, use `SELECT ... FOR UPDATE` inside transactions, and inspect real SQL during defense.
* **Added dependencies:** `pg` (PostgreSQL pool and queries) and `dotenv` (loads `DATABASE_URL` and external API configuration from `.env`).
* **`ON DELETE RESTRICT` justification:** Both `appointments.doctor_id` and `appointments.patient_id` use `ON DELETE RESTRICT` so deleting a doctor or patient with existing appointment history is blocked (`23503` → `409 Conflict`). `CASCADE` would silently erase medical records, and `SET NULL` would create invalid orphan appointments.
* **CHECK constraints (≥ 3):** `chk_doctors_specialty`, `chk_doctors_experience` (0–60), `chk_doctors_slot_minutes` (10–60), `chk_doctors_working_days`, `chk_doctors_total_appointments` (≥ 0), `chk_patients_dob`, `chk_appointments_status`.
* **Indexes:** Every foreign key (`doctor_id`, `patient_id`), search columns (`lower(full_name)` on doctors and patients, `specialty`, `starts_at`, `status`), and case-insensitive unique room (`lower(room)`).
* **Error mapping (`middlewares/error-handler.js`):** `23505` → `409`, `23503` → `409` on delete or `400` on unknown FK reference, `23514` → `400`, `22P02` → `400`. Raw PostgreSQL messages are logged on the server and never returned to clients.
* **Controller changes from A2:** `controllers/doctors.controller.js` was updated only to wrap `/api/doctors` in `{ data, meta }`, add JSON `POST` (`201` + `Location`), `PUT` (`200`), `DELETE` (`204`), and optional `?include=external` enrichment. All A2 EJS pages continue working on top of PostgreSQL.

## 3. Setup & Running (Clean Clone)

```bash
npm install
cp .env.example .env
# Edit .env with your real PostgreSQL DATABASE_URL
npm run db:setup
npm start
```

Other scripts:
* `npm run dev` — start with `node --watch server.js`
* `npm run db:reset` — drop tables, re-create schema, and re-seed
* `npm test` — run A1 BMI calculator tests + A3 unit tests (validation, DB error mapping, openFDA client)

## 4. JSON API Endpoints

| Method | Path | Query / Body | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| GET | `/api/doctors` | `q`, `specialty`, `sort`, `order`, `page`, `limit` (≤ 50) | `200`, `{ data, meta }` | `400` |
| GET | `/api/doctors/:id` | optional `?include=external` (single `LEFT JOIN`) | `200`, doctor + `appointments` | `400`, `404` |
| POST | `/api/doctors` | JSON doctor payload | `201` + `Location` | `400`, `409` |
| PUT | `/api/doctors/:id` | JSON doctor payload | `200`, updated doctor | `400`, `404`, `409` |
| DELETE | `/api/doctors/:id` | — | `204` | `400`, `404`, `409` |
| GET | `/api/doctors/:id/appointments` | optional `?status=` | `200`, array | `400`, `404` |
| POST | `/api/doctors/:id/appointments` | `{ patientId, startsAt, notes }` OR inline new patient (`patientName`, `patientEmail`, `patientPhone`) | `201` | `400`, `404`, `409` |
| GET | `/api/patients` | — | `200`, array | — |
| POST | `/api/patients` | `{ fullName, email, phone, dateOfBirth? }` | `201` | `400`, `409` |
| GET | `/api/reports/doctor-appointments` | optional `?from=YYYY-MM-DD&to=YYYY-MM-DD` | `200`, report object | `400` |
| GET | `/api/external/drugs` | `?q=<medicine name>` | `200`, cleaned drug JSON | `400`, `404`, `502`, `504` |
| GET | `/api/calculate` | `?weight=&height=&age=` | `200`, A1 BMI result | `400` |

### Web Pages (EJS)
`/` (Home with live clinic stats), `/doctors`, `/doctors/new`, `/doctors/:id` (profile + appointments + booking form + optional FDA drug card), `/doctors/:id/edit`, `/reports`, `/prescriptions`, `/calculator`, `/about`.

## 5. Transaction (`models/appointments.repository.js`)

Booking an appointment (`POST /api/doctors/:id/appointments` or form on `/doctors/:id`) runs in one PostgreSQL transaction (`BEGIN` → `COMMIT` / `ROLLBACK`):
1. Locks the target doctor row with `SELECT ... FOR UPDATE` and verifies the appointment weekday matches `working_days`.
2. If new patient details are provided, inserts the new row into `patients`.
3. Inserts the row into `appointments` (protected by `UNIQUE (doctor_id, starts_at)`).
4. Atomically increments `doctors.total_appointments = total_appointments + 1`.
5. If any step fails (duplicate slot `23505`, unknown patient `23503`, weekday mismatch), `ROLLBACK` cancels all changes across every table.

## 6. Report SQL (`GET /api/reports/doctor-appointments`)

Uses `LEFT JOIN` so doctors with 0 appointments still appear with `0`:

```sql
SELECT
  d.id,
  d.full_name,
  d.specialty,
  d.room,
  COUNT(a.id)::int AS total_appointments,
  COUNT(a.id) FILTER (WHERE a.status = 'scheduled')::int AS scheduled_count,
  COUNT(a.id) FILTER (WHERE a.status = 'completed')::int AS completed_count,
  COUNT(a.id) FILTER (WHERE a.status = 'cancelled')::int AS cancelled_count,
  COUNT(DISTINCT a.patient_id)::int AS unique_patients,
  ROUND(AVG(d.slot_minutes), 1)::float AS avg_slot_minutes
FROM doctors d
LEFT JOIN appointments a
  ON a.doctor_id = d.id
  AND ($1::timestamptz IS NULL OR a.starts_at >= $1::timestamptz)
  AND ($2::timestamptz IS NULL OR a.starts_at < ($2::timestamptz + interval '1 day'))
GROUP BY d.id, d.full_name, d.specialty, d.room
ORDER BY total_appointments DESC, d.full_name ASC;
```

## 7. External API Integration (`services/openfda.client.js`)

* **Provider:** openFDA Drug Label API (`OPENFDA_BASE_URL` in `.env`, no key required).
* **Timeout & error mapping:** `AbortSignal.timeout(5000)` → invalid query `400`, not found `404`, upstream 5xx / bad JSON / network error `502`, timeout `504`.
* **Returned fields (10):** `query`, `brandName`, `genericName`, `manufacturer`, `productType`, `route`, `purpose`, `dosageSummary`, `warnings`, `hasWarningAlert` (server-computed flag checking warning severity keywords).
* **Bonus persistent cache (+0.5):** Stored in PostgreSQL table `api_cache` (`key`, `payload jsonb`, `fetched_at`) with a 10-minute TTL (`EXTERNAL_CACHE_TTL_MS=600000`), so cached responses survive server restarts.
* **Domain enrichment:** Used on `/prescriptions` and on `GET /api/doctors/:id?include=external` (maps each specialty to a reference medication).

## 8. Postman Collection

Import both files from `postman/`:
* `postman/clinic-appointments.postman_collection.json`
* `postman/clinic-appointments.postman_environment.json`

Includes positive tests for every endpoint (saving `doctorId` automatically) plus 8 negative tests (400 validation, 400 bad UUID, 404 missing doctor, 409 duplicate room, 409 delete referenced doctor, 409 duplicate appointment slot, 400 invalid drug query, 404 missing drug) and a manual 502/504 upstream failure test.
