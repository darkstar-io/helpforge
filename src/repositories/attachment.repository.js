const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Shape: { id, teamId, ticketId, messageId, filename, url, size, mimeType, createdAt }
 *
 * Attachments are immutable once created — no updatedAt.
 */

function create({ teamId, ticketId, messageId, filename, url, size, mimeType }) {
  const store = getStore();
  const id = randomUUID();
  const attachment = {
    id,
    teamId,
    ticketId: ticketId || null,
    messageId: messageId || null,
    filename,
    url,
    size: size || 0,
    mimeType: mimeType || 'application/octet-stream',
    createdAt: nowIso(),
  };
  store.attachments.set(id, attachment);
  return { ...attachment };
}

function findById(id, teamId) {
  const record = getStore().attachments.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().attachments.values())
    .filter(a => a.teamId === teamId)
    .map(a => ({ ...a }));
}

/**
 * Attachments are immutable — update is a no-op that returns the existing record.
 * Kept to satisfy the standard repository interface.
 */
function update(id, teamId, _updates) {
  return findById(id, teamId);
}

function remove(id, teamId) {
  const store = getStore();
  const attachment = store.attachments.get(id);
  if (!attachment || attachment.teamId !== teamId) return false;
  return store.attachments.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
