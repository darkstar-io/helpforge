const { randomUUID } = require('crypto');
const { getDb } = require('../db');

const VALID_STATUSES = ['open', 'pending', 'resolved', 'closed'];
const VALID_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

/**
 * Allowed status transitions for server-side enforcement.
 * Key = current status, value = array of statuses it may transition to.
 */
const STATUS_TRANSITIONS = {
  open: ['pending', 'resolved'],
  pending: ['open', 'resolved'],
  resolved: ['open', 'closed'],
  closed: ['open'],
};

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function findAll({ status, priority, assigned_agent_id, created_by_id, sort_by = 'created_at', sort_dir = 'desc' } = {}) {
  let tickets = [...getDb().tickets];

  if (status) tickets = tickets.filter(t => t.status === status);
  if (priority) tickets = tickets.filter(t => t.priority === priority);
  if (assigned_agent_id) tickets = tickets.filter(t => t.assigned_agent_id === assigned_agent_id);
  if (created_by_id) tickets = tickets.filter(t => t.created_by_id === created_by_id);

  const dir = sort_dir === 'asc' ? 1 : -1;
  tickets.sort((a, b) => {
    const av = a[sort_by] || '';
    const bv = b[sort_by] || '';
    return av < bv ? -dir : av > bv ? dir : 0;
  });

  return tickets;
}

function findById(id) {
  return getDb().tickets.find(t => t.id === id) || null;
}

function create({ subject, description = '', priority = 'medium', tags = [], created_by_id }) {
  const db = getDb();
  const id = randomUUID();
  const ts = nowIso();
  const ticket = {
    id,
    subject,
    description,
    status: 'open',
    priority,
    tags: Array.isArray(tags) ? tags : [],
    assigned_agent_id: null,
    created_by_id,
    created_at: ts,
    updated_at: ts,
  };
  db.tickets.push(ticket);
  return { ...ticket };
}

function update(id, { subject, description, priority, tags, assigned_agent_id, status }) {
  const db = getDb();
  const ticket = db.tickets.find(t => t.id === id);
  if (!ticket) return null;

  if (status !== undefined) {
    const allowed = STATUS_TRANSITIONS[ticket.status] || [];
    if (!allowed.includes(status)) {
      return { error: `Cannot transition from '${ticket.status}' to '${status}'. Allowed: ${allowed.join(', ') || 'none'}` };
    }
    ticket.status = status;
  }
  if (subject !== undefined) ticket.subject = subject;
  if (description !== undefined) ticket.description = description;
  if (priority !== undefined) ticket.priority = priority;
  if (tags !== undefined) ticket.tags = Array.isArray(tags) ? tags : [];
  if (assigned_agent_id !== undefined) ticket.assigned_agent_id = assigned_agent_id;

  ticket.updated_at = nowIso();
  return { ...ticket };
}

module.exports = {
  findAll,
  findById,
  create,
  update,
  VALID_STATUSES,
  VALID_PRIORITIES,
  STATUS_TRANSITIONS,
};
