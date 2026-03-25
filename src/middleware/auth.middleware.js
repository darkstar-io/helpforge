const jwt = require('jsonwebtoken');
const { getDb } = require('../db');
const { findApiKeyByRaw } = require('../models/apiKey.model');
const { findUserById } = require('../models/user.model');

function authMiddleware(req, res, next) {
  // API key authentication via x-api-key header
  const apiKey = req.headers['x-api-key'];
  if (apiKey) {
    const keyRecord = findApiKeyByRaw(apiKey);
    if (!keyRecord) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const db = getDb();
    const user = findUserById(keyRecord.created_by_user_id);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const membership = db.team_members.find(
      m => m.user_id === user.id && m.team_id === keyRecord.team_id
    );
    req.user = {
      id: user.id,
      email: user.email,
      role: membership ? membership.role : user.role,
      teamId: keyRecord.team_id,
    };
    return next();
  }

  // JWT Bearer token authentication
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.slice(7);

  if (getDb().token_blocklist.has(token)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role || 'customer',
      teamId: decoded.teamId || null,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

module.exports = authMiddleware;
