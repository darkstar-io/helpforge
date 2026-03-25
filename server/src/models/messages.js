const { randomUUID } = require('crypto');
const { getDb } = require('../db');

/**
 * Find all messages for a ticket.
 * @param {string} ticket_id
 * @param {{ include_internal?: boolean }} opts
 * @returns {Message[]}
 */
function findByTicketId(ticket_id, { include_internal = true } = {}) {
  const messages = getDb().messages.filter((m) => m.ticket_id === ticket_id);
  if (!include_internal) {
    return messages.filter((m) => !m.is_internal);
  }
  return messages;
}

/**
 * Create a new message.
 * @param {{ ticket_id, author_id, body, is_internal? }} data
 * @returns {Message}
 */
function create({ ticket_id, author_id, body, is_internal = false }) {
  const db = getDb();
  const message = {
    id: randomUUID(),
    ticket_id,
    author_id,
    body,
    is_internal: Boolean(is_internal),
    created_at: new Date().toISOString(),
  };
  db.messages.push(message);
  return { ...message };
}

module.exports = { findByTicketId, create };
