const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Shape: { id, teamId, userId, type, title, body, read, createdAt, updatedAt }
 */

function create({ teamId, userId, type, title, body }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const notification = {
    id,
    teamId,
    userId,
    type: type || 'info',
    title,
    body: body || '',
    read: false,
    createdAt: ts,
    updatedAt: ts,
  };
  store.notifications.set(id, notification);
  return { ...notification };
}

function findById(id, teamId) {
  const record = getStore().notifications.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().notifications.values())
    .filter(n => n.teamId === teamId)
    .map(n => ({ ...n }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const notification = store.notifications.get(id);
  if (!notification || notification.teamId !== teamId) return null;

  const allowed = ['title', 'body', 'read', 'type'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) notification[key] = updates[key];
  });
  notification.updatedAt = nowIso();

  store.notifications.set(id, notification);
  return { ...notification };
}

function remove(id, teamId) {
  const store = getStore();
  const notification = store.notifications.get(id);
  if (!notification || notification.teamId !== teamId) return false;
  return store.notifications.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
