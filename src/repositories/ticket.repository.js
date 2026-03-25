const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Shape: { id, teamId, subject, status, priority, customerId, assigneeId, createdAt, updatedAt }
 *
 * status   : 'open' | 'pending' | 'resolved' | 'closed'
 * priority : 'low' | 'normal' | 'high' | 'urgent'
 */

function create({ teamId, subject, status, priority, customerId, assigneeId }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const ticket = {
    id,
    teamId,
    subject,
    status: status || 'open',
    priority: priority || 'normal',
    customerId: customerId || null,
    assigneeId: assigneeId || null,
    createdAt: ts,
    updatedAt: ts,
  };
  store.tickets.set(id, ticket);
  return { ...ticket };
}

function findById(id, teamId) {
  const record = getStore().tickets.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().tickets.values())
    .filter(t => t.teamId === teamId)
    .map(t => ({ ...t }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const ticket = store.tickets.get(id);
  if (!ticket || ticket.teamId !== teamId) return null;

  const allowed = ['subject', 'status', 'priority', 'customerId', 'assigneeId'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) ticket[key] = updates[key];
  });
  ticket.updatedAt = nowIso();

  store.tickets.set(id, ticket);
  return { ...ticket };
}

function remove(id, teamId) {
  const store = getStore();
  const ticket = store.tickets.get(id);
  if (!ticket || ticket.teamId !== teamId) return false;
  return store.tickets.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
