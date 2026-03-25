const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createUser, findUserByEmail } = require('../models/user.model');
const { create: createTicket, findAll: findAllTickets, findById: findTicketById } = require('../models/ticket.model');
const { create: createMessage, findByTicketId } = require('../models/message.model');
const { search: searchKb } = require('../models/kb_article.model');
const { VALID_PRIORITIES } = require('../models/ticket.model');

const BCRYPT_ROUNDS = 12;

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign({ id: user.id, email: user.email, role: user.role }, secret, { expiresIn });
}

/** POST /api/portal/auth/register — always creates a 'customer' account */
async function register(req, res) {
  const { email, password, name } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'password must be at least 8 characters' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'invalid email format' });
  }
  if (findUserByEmail(email)) {
    return res.status(409).json({ error: 'Email already registered' });
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  // Role is always 'customer' for portal registrations
  const user = createUser({ email, passwordHash, role: 'customer', name });
  const token = signToken(user);

  return res.status(201).json({ token, user });
}

/** POST /api/portal/auth/login */
async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const record = findUserByEmail(email);
  if (!record) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const match = await bcrypt.compare(password, record.password_hash);
  if (!match) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  if (record.role !== 'customer') {
    return res.status(403).json({ error: 'This login is for customers only' });
  }

  const user = { id: record.id, email: record.email, role: record.role };
  const token = signToken(user);

  return res.status(200).json({ token, user });
}

/** GET /api/portal/tickets — list the authenticated customer's tickets */
function listTickets(req, res) {
  const tickets = findAllTickets({ created_by_id: req.user.id });
  return res.json({ tickets });
}

/** POST /api/portal/tickets — submit a new ticket */
function submitTicket(req, res) {
  const { subject, description, priority } = req.body;

  if (!subject || typeof subject !== 'string' || !subject.trim()) {
    return res.status(400).json({ error: 'subject is required' });
  }
  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: `priority must be one of: ${VALID_PRIORITIES.join(', ')}` });
  }

  const ticket = createTicket({
    subject: subject.trim(),
    description: description ? String(description).trim() : '',
    priority: priority || 'medium',
    created_by_id: req.user.id,
  });

  return res.status(201).json({ ticket });
}

/** GET /api/portal/tickets/:id — get a ticket and its public replies */
function getTicket(req, res) {
  const ticket = findTicketById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (ticket.created_by_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  // Only expose non-internal messages to customers
  const messages = findByTicketId(req.params.id, { include_internal: false });

  return res.json({ ticket, messages });
}

/** POST /api/portal/tickets/:id/replies — add a public reply to a ticket */
function addReply(req, res) {
  const { body } = req.body;

  if (!body || typeof body !== 'string' || !body.trim()) {
    return res.status(400).json({ error: 'body is required' });
  }

  const ticket = findTicketById(req.params.id);
  if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
  if (ticket.created_by_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }

  const message = createMessage({
    ticket_id: req.params.id,
    author_id: req.user.id,
    body: body.trim(),
    is_internal: false,
  });

  return res.status(201).json({ message });
}

/** GET /api/portal/kb/search?q= — search KB articles by keyword */
function searchKbArticles(req, res) {
  const { q } = req.query;
  if (!q || !q.trim()) {
    return res.json({ articles: [] });
  }
  const articles = searchKb(q);
  return res.json({ articles });
}

module.exports = { register, login, listTickets, submitTicket, getTicket, addReply, searchKbArticles };
