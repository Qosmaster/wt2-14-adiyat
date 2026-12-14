'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'history.json');

// Promise queue guarantees concurrent writes do not overwrite each other
let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const result = writeQueue.then(task);
  // Keep the queue alive even if a single write rejects
  writeQueue = result.catch(() => {});
  return result;
}

async function getHistory() {
  try {
    const content = await fs.readFile(HISTORY_FILE, 'utf8');
    const parsed = JSON.parse(content);
    if (!Array.isArray(parsed)) {
      throw new Error('History file content must be a JSON array');
    }
    return parsed;
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

function addRecord(input, result) {
  const record = {
    id: crypto.randomUUID(),
    input,
    result,
    createdAt: new Date().toISOString()
  };

  return enqueueWrite(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const history = await getHistory();
    history.unshift(record);
    await fs.writeFile(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
    return record;
  });
}

function clearHistory() {
  return enqueueWrite(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(HISTORY_FILE, '[]\n', 'utf8');
  });
}

module.exports = { getHistory, addRecord, clearHistory };
