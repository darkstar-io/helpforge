const ticketModel = require('../models/ticket.model');
const messageModel = require('../models/message.model');
const { findUserById } = require('../models/user.model');

/**
 * Build the visibility filter based on caller role.
 *   admin  → sees all tickets
 *   agent  → sees tickets assigned to them
 *   customer → sees their own tickets
 */
function visibilityFilter(user) {
  if (user.role === 'admin') return {};
  if (user.role === 'agent') return { assigned_agent_id: user.id };
  return { created_by_id: user.id };
}

function listTickets(query, user) {
  const { status, priority, sort_by, sort_dir } = query;
  const filter = {
    ...visibilityFilter(user),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(sort_by ? { sort_by } : {}),
    ...(sort_dir ? { sort_dir } : {}),
  };
  return ticketModel.findAll(filter);
}

function getTicket(id, user) {
  const ticket = ticketModel.findById(id);
  if (!ticket) return { error: 'not_found' };
  if (!canAccess(ticket, user)) return { error: 'forbidden' };

  const includeInternal = user.role === 'agent' || user.role === 'admin';
  const messages = messageModel.findByTicketId(id, { include_internal: includeInternal });
  return { ticket, messages };
}

function createTicket({ subject, description, priority, tags }, user) {
  return ticketModel.create({ subject, description, priority, tags, created_by_id: user.id });
}

function updateTicket(id, fields, user) {
  const ticket = ticketModel.findById(id);
  if (!ticket) return { error: 'not_found' };
  if (!canAccess(ticket, user)) return { error: 'forbidden' };

  // Only agents/admins can assign tickets
  if (fields.assigned_agent_id !== undefined && user.role === 'customer') {
    return { error: 'forbidden' };
  }

  // Validate assigned_agent_id refers to a real agent/admin
  if (fields.assigned_agent_id !== null && fields.assigned_agent_id !== undefined) {
    const agent = findUserById(fields.assigned_agent_id);
    if (!agent || (agent.role !== 'agent' && agent.role !== 'admin')) {
      return { error: 'invalid_agent' };
    }
  }

  const result = ticketModel.update(id, fields);
  if (result && result.error) return { error: result.error };
  return { ticket: result };
}

function addMessage(ticket_id, { body, is_internal }, user) {
  const ticket = ticketModel.findById(ticket_id);
  if (!ticket) return { error: 'not_found' };
  if (!canAccess(ticket, user)) return { error: 'forbidden' };

  // Customers cannot post internal notes
  if (is_internal && user.role === 'customer') {
    return { error: 'forbidden' };
  }

  const message = messageModel.create({ ticket_id, author_id: user.id, body, is_internal });
  return { message };
}

function canAccess(ticket, user) {
  if (user.role === 'admin') return true;
  if (user.role === 'agent') return ticket.assigned_agent_id === user.id || ticket.created_by_id === user.id;
  return ticket.created_by_id === user.id;
}

module.exports = { listTickets, getTicket, createTicket, updateTicket, addMessage };
