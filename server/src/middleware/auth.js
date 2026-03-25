const jwt = require('jsonwebtoken');
const { getDb } = require('../db');
const ApiKeys = require('../models/apiKeys');
const Users = require('../models/users');

const JWT_SECRET = process.env.JWT_SECRET || 'darkstar-dev-secret';

/**
 * Verify the request's credentials and attach decoded user info to req.user.
 *
 * Supports two mechanisms via the Authorization: Bearer header:
 *   1. API key — Bearer token starting with 'hf_' is validated against apiKeys collection
 *   2. JWT    — any other Bearer token is verified as a JWT
 *
 * Returns 401 if credentials are missing or invalid.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.slice(7);

  // API key — identified by the hf_ prefix
  if (token.startsWith('hf_')) {
    const apiKey = ApiKeys.findByKey(token);
    if (!apiKey) {
      return res.status(401).json({ error: 'Invalid or revoked API key' });
    }
    const user = Users.findById(apiKey.user_id);
    if (!user) {
      return res.status(401).json({ error: 'Invalid or revoked API key' });
    }
    req.user = { id: user.id, email: user.email, role: user.role, team_id: user.team_id };
    return next();
  }

  // JWT bearer token
  const db = getDb();
  if (db.revokedTokens.has(token)) {
    return res.status(401).json({ error: 'Token has been revoked' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

/** Allow only users with role 'admin'. Must be used after authenticate. */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden — admin role required' });
  }
  next();
}

module.exports = { authenticate, requireAdmin };
