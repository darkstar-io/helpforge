const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Users = require('../models/users');
const Teams = require('../models/teams');
const ApiKeys = require('../models/apiKeys');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { getDb } = require('../db');

const JWT_SECRET = process.env.JWT_SECRET || 'darkstar-dev-secret';

// ---------------------------------------------------------------------------
// Team registration
// ---------------------------------------------------------------------------

/**
 * POST /api/auth/register
 * Create a new team and its initial admin user.
 * Body: { team_name, email, password }
 */
router.post('/auth/register', async (req, res) => {
  const { team_name, email, password } = req.body;
  if (!team_name || !team_name.trim()) {
    return res.status(400).json({ error: 'team_name is required' });
  }
  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'email is required' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'password must be at least 6 characters' });
  }
  if (Users.findByEmail(email)) {
    return res.status(409).json({ error: 'Email already registered' });
  }
  try {
    const team = Teams.create({ name: team_name });
    const user = await Users.create({ email, password, role: 'admin', team_id: team.id });
    const token = jwt.sign({ id: user.id, role: user.role, team_id: user.team_id }, JWT_SECRET);
    res.status(201).json({ token, user, team });
  } catch {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
router.post('/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }
  const user = Users.findByEmail(email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }
  const token = jwt.sign({ id: user.id, role: user.role, team_id: user.team_id }, JWT_SECRET);
  res.json({ token, user: { id: user.id, email: user.email, role: user.role, team_id: user.team_id } });
});

// ---------------------------------------------------------------------------
// Invite
// ---------------------------------------------------------------------------

/**
 * POST /api/auth/invite
 * Admin-only. Creates a new user with the specified role in the admin's team.
 * Body: { email, password, role }  role must be 'admin', 'agent', or 'customer'
 */
router.post('/auth/invite', authenticate, requireAdmin, async (req, res) => {
  const { email, password, role } = req.body;
  if (!email || !email.trim()) {
    return res.status(400).json({ error: 'email is required' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'password must be at least 6 characters' });
  }
  if (!['admin', 'agent', 'customer'].includes(role)) {
    return res.status(400).json({ error: 'role must be "admin", "agent", or "customer"' });
  }
  if (Users.findByEmail(email)) {
    return res.status(409).json({ error: 'Email already registered' });
  }
  try {
    const user = await Users.create({ email, password, role, team_id: req.user.team_id });
    res.status(201).json({ user });
  } catch {
    res.status(500).json({ error: 'Invite failed' });
  }
});

// ---------------------------------------------------------------------------
// API keys
// ---------------------------------------------------------------------------

/**
 * POST /api/auth/api-keys
 * Generate a new API key for the current user.
 * Body: { name }
 */
router.post('/auth/api-keys', authenticate, (req, res) => {
  const { name } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'name is required' });
  }
  const apiKey = ApiKeys.create({ name, user_id: req.user.id });
  res.status(201).json({ api_key: apiKey });
});

/**
 * DELETE /api/auth/api-keys/:id
 * Revoke an API key owned by the current user.
 */
router.delete('/auth/api-keys/:id', authenticate, (req, res) => {
  const apiKey = ApiKeys.revoke(req.params.id, req.user.id);
  if (!apiKey) {
    return res.status(404).json({ error: 'API key not found' });
  }
  res.status(204).end();
});

/**
 * POST /api/auth/logout
 * Invalidate the current JWT by adding it to the revoked set.
 */
router.post('/auth/logout', authenticate, (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ') && !authHeader.slice(7).startsWith('hf_')) {
    const token = authHeader.slice(7);
    const db = getDb();
    db.revokedTokens.add(token);
  }
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
