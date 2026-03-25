const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Shape: { id, teamId, name, email, role, passwordHash, createdAt, updatedAt }
 */

function create({ teamId, name, email, role, passwordHash }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const user = { id, teamId, name, email, role: role || 'agent', passwordHash: passwordHash || null, createdAt: ts, updatedAt: ts };
  store.users.set(id, user);
  return { ...user };
}

function findById(id, teamId) {
  const record = getStore().users.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().users.values())
    .filter(u => u.teamId === teamId)
    .map(u => ({ ...u }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const user = store.users.get(id);
  if (!user || user.teamId !== teamId) return null;

  const allowed = ['name', 'email', 'role', 'passwordHash'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) user[key] = updates[key];
  });
  user.updatedAt = nowIso();

  store.users.set(id, user);
  return { ...user };
}

function remove(id, teamId) {
  const store = getStore();
  const user = store.users.get(id);
  if (!user || user.teamId !== teamId) return false;
  return store.users.delete(id);
}

function findByEmail(email, teamId) {
  const record = Array.from(getStore().users.values())
    .find(u => u.email === email && u.teamId === teamId);
  return record ? { ...record } : null;
}

module.exports = { create, findById, findAll, update, remove, findByEmail };
