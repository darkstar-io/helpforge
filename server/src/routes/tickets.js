const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const Tickets = require('../models/tickets');
const Messages = require('../models/messages');
const Users = require('../models/users');

const { VALID_STATUSES, VALID_PRIORITIES, STATUS_TRANSITIONS } = Tickets;
const VALID_SORT_FIELDS = ['created_at', 'updated_at', 'priority', 'status', 'subject'];

// All ticket routes require authentication
router.use(authenticate);

// ---------------------------------------------------------------------------
// Visibility helpers
// ---------------------------------------------------------------------------

/**
 * Build the query filter that scopes a list request to what the user may see.
 *   admin  → all tickets in their team
 *   agent  → all tickets in their team
 *   customer → only their own tickets
 */
function visibilityFilter(user) {
  if (user.role === 'customer') {
    return { created_by_id: user.id, team_id: user.team_id };
  }
  return { team_id: user.team_id };
}

/**
 * Return true if the user is allowed to see the ticket at all.
 */
function canRead(ticket, user) {
  if (ticket.team_id !== user.team_id) return false;
  if (user.role === 'admin' || user.role === 'agent') return true;
  return ticket.created_by_id === user.id;
}

/**
 * Return true if the user is allowed to mutate the ticket.
 * Customers may only update their own tickets (and only some fields).
 */
function canWrite(ticket, user) {
  if (ticket.team_id !== user.team_id) return false;
  if (user.role === 'admin' || user.role === 'agent') return true;
  return ticket.created_by_id === user.id;
}

// ---------------------------------------------------------------------------
// GET /api/tickets
// ---------------------------------------------------------------------------

router.get('/tickets', (req, res) => {
  const { status, priority, sort_by, sort_dir } = req.query;

  if (status && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
  }
  if (sort_by && !VALID_SORT_FIELDS.includes(sort_by)) {
    return res.status(400).json({ error: `sort_by must be one of: ${VALID_SORT_FIELDS.join(', ')}` });
  }
  if (sort_dir && !['asc', 'desc'].includes(sort_dir)) {
    return res.status(400).json({ error: 'sort_dir must be asc or desc' });
  }

  const filter = {
    ...visibilityFilter(req.user),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(sort_by ? { sort_by } : {}),
    ...(sort_dir ? { sort_dir } : {}),
  };

  const tickets = Tickets.findAll(filter);
  return res.json({ tickets });
});

// ---------------------------------------------------------------------------
// POST /api/tickets
// ---------------------------------------------------------------------------

router.post('/tickets', (req, res) => {
  const { subject, description, priority, tags } = req.body;

  if (!subject || typeof subject !== 'string' || !subject.trim()) {
    return res.status(400).json({ error: 'subject is required' });
  }
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
  }
  if (tags !== undefined && !Array.isArray(tags)) {
    return res.status(400).json({ error: 'tags must be an array' });
  }
  if (tags !== undefined && !tags.every((t) => typeof t === 'string')) {
    return res.status(400).json({ error: 'tags must be an array of strings' });
  }

  const ticket = Tickets.create({
    subject: subject.trim(),
    description,
    priority,
    tags,
    created_by_id: req.user.id,
    team_id: req.user.team_id,
  });

  return res.status(201).json({ ticket });
});

// ---------------------------------------------------------------------------
// GET /api/tickets/:id
// ---------------------------------------------------------------------------

router.get('/tickets/:id', (req, res) => {
  const ticket = Tickets.findById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!canRead(ticket, req.user)) return res.status(403).json({ error: 'Forbidden' });

  const includeInternal = req.user.role === 'agent' || req.user.role === 'admin';
  const messages = Messages.findByTicketId(ticket.id, { include_internal: includeInternal });

  return res.json({ ticket, messages });
});

// ---------------------------------------------------------------------------
// PATCH /api/tickets/:id
// ---------------------------------------------------------------------------

router.patch('/tickets/:id', (req, res) => {
  const ticket = Tickets.findById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!canWrite(ticket, req.user)) return res.status(403).json({ error: 'Forbidden' });

  const { subject, description, priority, tags, assigned_agent_id, status } = req.body;

  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
  }
  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }
  if (tags !== undefined && !Array.isArray(tags)) {
    return res.status(400).json({ error: 'tags must be an array' });
  }
  if (tags !== undefined && !tags.every((t) => typeof t === 'string')) {
    return res.status(400).json({ error: 'tags must be an array of strings' });
  }

  // Only agents/admins can assign tickets
  if (assigned_agent_id !== undefined && req.user.role === 'customer') {
    return res.status(403).json({ error: 'Forbidden — only agents and admins can assign tickets' });
  }

  // Validate assigned_agent_id refers to a real agent/admin on the same team
  if (assigned_agent_id !== null && assigned_agent_id !== undefined) {
    const agent = Users.findById(assigned_agent_id);
    if (!agent || (agent.role !== 'agent' && agent.role !== 'admin') || agent.team_id !== req.user.team_id) {
      return res.status(400).json({ error: 'assigned_agent_id must refer to a valid agent or admin on your team' });
    }
  }

  const result = Tickets.update(req.params.id, { subject, description, priority, tags, assigned_agent_id, status });
  if (!result) return res.status(404).json({ error: 'Ticket not found' });
  if (result.error) return res.status(400).json({ error: result.error });

  return res.json({ ticket: result });
});

// ---------------------------------------------------------------------------
// POST /api/tickets/:id/messages
// ---------------------------------------------------------------------------

router.post('/tickets/:id/messages', (req, res) => {
  const ticket = Tickets.findById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (!canRead(ticket, req.user)) return res.status(403).json({ error: 'Forbidden' });

  const { body, is_internal = false } = req.body;

  if (!body || typeof body !== 'string' || !body.trim()) {
    return res.status(400).json({ error: 'body is required' });
  }
  if (typeof is_internal !== 'boolean') {
    return res.status(400).json({ error: 'is_internal must be a boolean' });
  }

  // Customers cannot post internal notes
  if (is_internal && req.user.role === 'customer') {
    return res.status(403).json({ error: 'Forbidden — customers cannot post internal notes' });
  }

  const message = Messages.create({
    ticket_id: ticket.id,
    author_id: req.user.id,
    body: body.trim(),
    is_internal,
  });

  return res.status(201).json({ message });
});

module.exports = router;
