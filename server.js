'use strict';

require('dotenv').config();
const app = require('./app');
const { closePool } = require('./db/pool');

const PORT = Number(process.env.PORT) || 3000;

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`Received ${signal}. Closing HTTP server and PostgreSQL pool...`);

  server.close(async () => {
    try {
      await closePool();
      console.log('Shutdown complete.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing PostgreSQL pool:', err.message);
      process.exit(1);
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
