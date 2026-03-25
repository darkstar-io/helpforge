const { randomUUID } = require('crypto');
const { getDb } = require('../db');

function createUser({ email, passwordHash }) {
  const db = getDb();
  const id = randomUUID();
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  db.users.push({ id, email, password_hash: passwordHash, created_at: ts, updated_at: ts });
  return { id, email };
}

function findUserByEmail(email) {
  return getDb().users.find(u => u.email === email) || null;
}

module.exports = { createUser, findUserByEmail };
