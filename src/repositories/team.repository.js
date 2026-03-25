const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Teams are the root multi-tenant entity — they are not scoped by teamId.
 *
 * Shape: { id, name, slug, createdAt, updatedAt }
 */

function create({ name, slug }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const team = { id, name, slug, createdAt: ts, updatedAt: ts };
  store.teams.set(id, team);
  return { ...team };
}

function findById(id) {
  const record = getStore().teams.get(id);
  return record ? { ...record } : null;
}

function findAll() {
  return Array.from(getStore().teams.values()).map(t => ({ ...t }));
}

function update(id, updates) {
  const store = getStore();
  const team = store.teams.get(id);
  if (!team) return null;

  const allowed = ['name', 'slug'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) team[key] = updates[key];
  });
  team.updatedAt = nowIso();

  store.teams.set(id, team);
  return { ...team };
}

function remove(id) {
  return getStore().teams.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
