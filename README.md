# WT2 — Assignment 1: Clinic Appointments (BMI Calculator)

- **Student:** Adiyat Smagul
- **Student ID:** 251597
- **Variant:** 14 — Clinic Appointments
- **Course:** Web Technologies 2 (Back End), WT (B) 1208

## How to Install and Run

1. Make sure **Node.js 24.x LTS** (or Node.js 20+) is installed.
2. Clone the repository and open the folder:
   ```bash
   git clone <repository-url>
   cd wt2-14-adiyat
   ```
3. Run `npm install` (no third-party runtime dependencies are used in Assignment 1).
4. Run unit tests:
   ```bash
   npm test
   ```
5. Start the server:
   ```bash
   npm start
   ```
   For development with auto-restart on file save:
   ```bash
   npm run dev
   ```
6. Open `http://localhost:3000` in your browser.

## Environment Variables

See `.env.example`:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port on which the HTTP server listens |

## Endpoints

| Method | Path | Input | Success | Errors |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | — | `200` HTML form | — |
| `GET` | `/style.css` | — | `200` CSS stylesheet | — |
| `GET` | `/about` | — | `200` HTML student & variant info | — |
| `POST` | `/calculate` | Form body (`weight`, `height`, `age`) | `200` HTML result + last 10 history | `400` HTML with errors & kept values; `413` if body > 10 KB |
| `GET` | `/api/calculate` | Query (`?weight=&height=&age=`) | `200` JSON calculation result | `400` JSON `ValidationError` |
| `GET` | `/api/history` | Query (`?limit=1..100`, default `20`) | `200` JSON array (newest first) | `400` invalid limit |
| `DELETE` | `/api/history` | — | `204` empty body | — |
| `GET` | `/api/history.csv` | — | `200` CSV download (`history.csv`) | — |
| Any | Unknown path | — | — | `404` HTML (or JSON for `/api/*`) |
| Wrong method | Known path | — | — | `405` with `Allow` header |

## Decisions

1. **Zero external dependencies:** Built exclusively with Node.js core modules (`node:http`, `node:fs/promises`, `node:crypto`, `node:test`) to master raw request streaming, status codes, headers, and routing before adopting Express in Assignment 2.
2. **Pure calculation module:** Isolated `calculateBmi` in `lib/calculator.js` without any HTTP or file I/O so it is deterministic, easy to test with `node:test`, and directly reusable in later assignments.
3. **Concurrent write safety:** Used a promise chain queue in `lib/storage.js` with `fs/promises` so simultaneous POST/API requests append to `data/history.json` sequentially without blocking the event loop or losing records.
4. **Centralized Map-based routing:** Stored all routes in a `Map` (`"METHOD /path" -> handler`) in `server.js`, allowing `404 Not Found` and `405 Method Not Allowed` (with the `Allow` header) to be resolved cleanly in one place.

## Screenshots

Place your screenshots in the `screenshots/` folder and verify they render below:

1. **Main Form (`GET /`)**  
   ![Form](screenshots/01_form.png)
2. **Calculation Result (`POST /calculate`)**  
   ![Result](screenshots/02_result.png)
3. **Validation Error (`400 Bad Request`)**  
   ![Validation Error](screenshots/03_error_400.png)
4. **Postman JSON API (`GET /api/calculate`)**  
   ![Postman](screenshots/04_postman_api.png)
