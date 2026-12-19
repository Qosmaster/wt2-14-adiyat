'use strict';

const fs = require('fs/promises');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'doctors.json');

let writeQueue = Promise.resolve();

function enqueueWrite(task) {
  const next = writeQueue.then(task);
  writeQueue = next.catch(() => {});
  return next;
}

async function readAll() {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }
}

async function writeAll(doctors) {
  await fs.mkdir(path.dirname(DATA_FILE), { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(doctors, null, 2), 'utf8');
}

async function findAll() {
  return readAll();
}

async function findById(id) {
  const doctors = await readAll();
  return doctors.find((item) => item.id === id) || null;
}

async function create(doctor) {
  return enqueueWrite(async () => {
    const doctors = await readAll();
    doctors.unshift(doctor);
    await writeAll(doctors);
    return doctor;
  });
}

async function update(id, updatedDoctor) {
  return enqueueWrite(async () => {
    const doctors = await readAll();
    const index = doctors.findIndex((item) => item.id === id);
    if (index === -1) {
      return null;
    }
    doctors[index] = updatedDoctor;
    await writeAll(doctors);
    return updatedDoctor;
  });
}

async function remove(id) {
  return enqueueWrite(async () => {
    const doctors = await readAll();
    const index = doctors.findIndex((item) => item.id === id);
    if (index === -1) {
      return false;
    }
    doctors.splice(index, 1);
    await writeAll(doctors);
    return true;
  });
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove
};
