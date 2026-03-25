const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Canned (pre-written) reply for common support scenarios.
 *
 * Shape: { id, teamId, title, body, shortcut, createdAt, updatedAt }
 */

function create({ teamId, title, body, shortcut }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const cannedResponse = {
    id,
    teamId,
    title,
    body,
    shortcut: shortcut || '',
    createdAt: ts,
    updatedAt: ts,
  };
  store.cannedResponses.set(id, cannedResponse);
  return { ...cannedResponse };
}

function findById(id, teamId) {
  const record = getStore().cannedResponses.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().cannedResponses.values())
    .filter(c => c.teamId === teamId)
    .map(c => ({ ...c }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const cannedResponse = store.cannedResponses.get(id);
  if (!cannedResponse || cannedResponse.teamId !== teamId) return null;

  const allowed = ['title', 'body', 'shortcut'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) cannedResponse[key] = updates[key];
  });
  cannedResponse.updatedAt = nowIso();

  store.cannedResponses.set(id, cannedResponse);
  return { ...cannedResponse };
}

function remove(id, teamId) {
  const store = getStore();
  const cannedResponse = store.cannedResponses.get(id);
  if (!cannedResponse || cannedResponse.teamId !== teamId) return false;
  return store.cannedResponses.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
