const { randomUUID } = require('crypto');
const { getDb } = require('../db');

const VALID_ROLES = ['customer', 'agent', 'admin'];

function createUser({ email, passwordHash, role = 'customer' }) {
  const db = getDb();
  const id = randomUUID();
  const ts = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const userRole = VALID_ROLES.includes(role) ? role : 'customer';
  db.users.push({ id, email, password_hash: passwordHash, role: userRole, created_at: ts, updated_at: ts });
  return { id, email, role: userRole };
}

function findUserByEmail(email) {
  return getDb().users.find(u => u.email === email) || null;
}

function findUserById(id) {
  return getDb().users.find(u => u.id === id) || null;
}

function findAgents() {
  return getDb().users.filter(u => u.role === 'agent' || u.role === 'admin');
}

module.exports = { createUser, findUserByEmail, findUserById, findAgents, VALID_ROLES };
