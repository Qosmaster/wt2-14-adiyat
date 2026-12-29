# AI Usage Disclosure

During Assignment 3, AI assistance (Gemini) was used to:
* Design the 3-table PostgreSQL ER model (`doctors`, `patients`, `appointments`) and bonus `api_cache` table for Variant 14 (Clinic Appointments).
* Convert the A2 JSON repository layer to `pg` parameterized queries, add the `LEFT JOIN` detail query, two-table booking transaction (`FOR UPDATE`), and `GROUP BY` report query.
* Build `services/openfda.client.js` with `AbortSignal.timeout`, error mapping (`400`/`404`/`502`/`504`), and persistent caching.
* Upgrade the EJS clinical UI stylesheet and generate the Postman collection and unit tests.

All SQL scripts, endpoints, transactions, and Postman tests should be verified locally against PostgreSQL before submission.
