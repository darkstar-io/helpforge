const service = require('../services/tickets');
const { VALID_STATUSES, VALID_PRIORITIES } = require('../models/ticket.model');

const VALID_SORT_FIELDS = ['created_at', 'updated_at', 'priority', 'status', 'subject'];

function getAll(req, res) {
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

  const tickets = service.listTickets({ status, priority, sort_by, sort_dir }, req.user);
  return res.json({ tickets });
}

function getOne(req, res) {
  const result = service.getTicket(req.params.id, req.user);
  if (result.error === 'not_found') return res.status(404).json({ error: 'Ticket not found' });
  if (result.error === 'forbidden') return res.status(403).json({ error: 'Forbidden' });
  return res.json({ ticket: result.ticket, messages: result.messages });
}

function create(req, res) {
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

  const ticket = service.createTicket(
    { subject: subject.trim(), description, priority, tags },
    req.user
  );
  return res.status(201).json({ ticket });
}

function update(req, res) {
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

  const result = service.updateTicket(
    req.params.id,
    { subject, description, priority, tags, assigned_agent_id, status },
    req.user
  );

  if (result.error === 'not_found') return res.status(404).json({ error: 'Ticket not found' });
  if (result.error === 'forbidden') return res.status(403).json({ error: 'Forbidden' });
  if (result.error === 'invalid_agent') return res.status(400).json({ error: 'assigned_agent_id must refer to a valid agent or admin' });
  if (result.error) return res.status(400).json({ error: result.error });

  return res.json({ ticket: result.ticket });
}

function addMessage(req, res) {
  const { body, is_internal = false } = req.body;

  if (!body || typeof body !== 'string' || !body.trim()) {
    return res.status(400).json({ error: 'body is required' });
  }
  if (typeof is_internal !== 'boolean') {
    return res.status(400).json({ error: 'is_internal must be a boolean' });
  }

  const result = service.addMessage(req.params.id, { body: body.trim(), is_internal }, req.user);

  if (result.error === 'not_found') return res.status(404).json({ error: 'Ticket not found' });
  if (result.error === 'forbidden') return res.status(403).json({ error: 'Forbidden' });

  return res.status(201).json({ message: result.message });
}

module.exports = { getAll, getOne, create, update, addMessage };
