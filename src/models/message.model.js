const { randomUUID } = require('crypto');
const { getDb } = require('../db');

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function findByTicketId(ticket_id, { include_internal = true } = {}) {
  const messages = getDb().messages.filter(m => m.ticket_id === ticket_id);
  if (!include_internal) {
    return messages.filter(m => !m.is_internal);
  }
  return messages;
}

function create({ ticket_id, author_id, body, is_internal = false }) {
  const db = getDb();
  const id = randomUUID();
  const ts = nowIso();
  const message = { id, ticket_id, author_id, body, is_internal: Boolean(is_internal), created_at: ts };
  db.messages.push(message);
  return { ...message };
}

module.exports = { findByTicketId, create };
