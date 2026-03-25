const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Shape: { id, teamId, ticketId, authorId, body, createdAt, updatedAt }
 */

function create({ teamId, ticketId, authorId, body }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const message = { id, teamId, ticketId, authorId, body, createdAt: ts, updatedAt: ts };
  store.messages.set(id, message);
  return { ...message };
}

function findById(id, teamId) {
  const record = getStore().messages.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().messages.values())
    .filter(m => m.teamId === teamId)
    .map(m => ({ ...m }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const message = store.messages.get(id);
  if (!message || message.teamId !== teamId) return null;

  const allowed = ['body'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) message[key] = updates[key];
  });
  message.updatedAt = nowIso();

  store.messages.set(id, message);
  return { ...message };
}

function remove(id, teamId) {
  const store = getStore();
  const message = store.messages.get(id);
  if (!message || message.teamId !== teamId) return false;
  return store.messages.delete(id);
}

function findByTicket(ticketId, teamId) {
  return Array.from(getStore().messages.values())
    .filter(m => m.ticketId === ticketId && m.teamId === teamId)
    .map(m => ({ ...m }));
}

module.exports = { create, findById, findAll, update, remove, findByTicket };
