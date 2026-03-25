const { randomUUID } = require('crypto');
const { getDb } = require('../db');

const VALID_STATUSES = ['open', 'pending', 'resolved', 'closed'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

/**
 * Allowed status transitions.
 * Key = current status, value = statuses it may transition to.
 */
const STATUS_TRANSITIONS = {
  open: ['pending', 'resolved'],
  pending: ['open', 'resolved'],
  resolved: ['open', 'closed'],
  closed: ['open'],
};

/**
 * Find tickets with optional filters.
 * @param {{ status?, priority?, assigned_agent_id?, created_by_id?, team_id?,
 *           sort_by?, sort_dir? }} opts
 * @returns {Ticket[]}
 */
function findAll({ status, priority, assigned_agent_id, created_by_id, team_id, sort_by = 'created_at', sort_dir = 'desc' } = {}) {
  let tickets = [...getDb().tickets];

  if (team_id !== undefined) tickets = tickets.filter((t) => t.team_id === team_id);
  if (status) tickets = tickets.filter((t) => t.status === status);
  if (priority) tickets = tickets.filter((t) => t.priority === priority);
  if (assigned_agent_id !== undefined) tickets = tickets.filter((t) => t.assigned_agent_id === assigned_agent_id);
  if (created_by_id !== undefined) tickets = tickets.filter((t) => t.created_by_id === created_by_id);

  const dir = sort_dir === 'asc' ? 1 : -1;
  tickets.sort((a, b) => {
    const av = a[sort_by] ?? '';
    const bv = b[sort_by] ?? '';
    return av < bv ? -dir : av > bv ? dir : 0;
  });

  return tickets;
}

/** Find a single ticket by id. Returns null if not found. */
function findById(id) {
  return getDb().tickets.find((t) => t.id === id) || null;
}

/**
 * Create a new ticket.
 * @param {{ subject, description?, priority?, tags?, created_by_id, team_id }} data
 * @returns {Ticket}
 */
function create({ subject, description = '', priority = 'medium', tags = [], created_by_id, team_id }) {
  const db = getDb();
  const now = new Date().toISOString();
  const ticket = {
    id: randomUUID(),
    subject,
    description,
    status: 'open',
    priority,
    tags: Array.isArray(tags) ? [...tags] : [],
    assigned_agent_id: null,
    created_by_id,
    team_id,
    created_at: now,
    updated_at: now,
  };
  db.tickets.push(ticket);
  return { ...ticket };
}

/**
 * Update a ticket by id.
 * Returns { error } if transition is invalid or ticket not found.
 * @param {string} id
 * @param {{ subject?, description?, priority?, tags?, assigned_agent_id?, status? }} fields
 * @returns {Ticket | { error: string } | null}
 */
function update(id, { subject, description, priority, tags, assigned_agent_id, status }) {
  const db = getDb();
  const ticket = db.tickets.find((t) => t.id === id);
  if (!ticket) return null;

  if (status !== undefined) {
    const allowed = STATUS_TRANSITIONS[ticket.status] || [];
    if (!allowed.includes(status)) {
      const allowedStr = allowed.length ? allowed.join(', ') : 'none';
      return { error: `Cannot transition from '${ticket.status}' to '${status}'. Allowed next statuses: ${allowedStr}` };
    }
    ticket.status = status;
  }
  if (subject !== undefined) ticket.subject = subject;
  if (description !== undefined) ticket.description = description;
  if (priority !== undefined) ticket.priority = priority;
  if (tags !== undefined) ticket.tags = Array.isArray(tags) ? [...tags] : [];
  if (assigned_agent_id !== undefined) ticket.assigned_agent_id = assigned_agent_id;

  ticket.updated_at = new Date().toISOString();
  return { ...ticket };
}

module.exports = { findAll, findById, create, update, VALID_STATUSES, VALID_PRIORITIES, STATUS_TRANSITIONS };
