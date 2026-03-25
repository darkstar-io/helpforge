const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createUser, findUserByEmail, findUserById } = require('../models/user.model');
const { createTeam, findTeamById, addTeamMember, findTeamMember } = require('../models/team.model');
const { createApiKey, revokeApiKey, listApiKeys } = require('../models/apiKey.model');
const { getDb } = require('../db');

const BCRYPT_ROUNDS = 12;

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, teamId: user.teamId },
    secret,
    { expiresIn }
  );
}

async function register(req, res) {
  const { email, password, team_name } = req.body;

  if (!team_name) {
    return res.status(400).json({ error: 'team_name is required' });
  }
  if (!email) {
    return res.status(400).json({ error: 'email is required' });
  }
  if (!password) {
    return res.status(400).json({ error: 'password is required' });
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

  const team = createTeam({ name: team_name });
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = createUser({ email, passwordHash, role: 'admin' });
  const member = addTeamMember({ teamId: team.id, userId: user.id, role: 'admin' });

  const token = signToken({ id: user.id, email: user.email, role: 'admin', teamId: team.id });

  return res.status(201).json({
    token,
    user: { id: user.id, email: user.email, role: 'admin', teamId: team.id },
    team: { id: team.id, name: team.name },
    member: { id: member.id, teamId: member.team_id, userId: member.user_id, role: member.role },
  });
}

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

  const db = getDb();
  const membership = db.team_members.find(m => m.user_id === record.id);
  const teamId = membership ? membership.team_id : null;
  const role = membership ? membership.role : record.role;

  const token = signToken({ id: record.id, email: record.email, role, teamId });

  return res.status(200).json({
    token,
    user: { id: record.id, email: record.email, role, teamId },
  });
}

function logout(req, res) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (token) {
    getDb().token_blocklist.add(token);
  }
  return res.status(200).json({ message: 'Logged out' });
}

function me(req, res) {
  const user = findUserById(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  const db = getDb();
  const membership = db.team_members.find(m => m.user_id === user.id);
  return res.status(200).json({
    user: {
      id: user.id,
      email: user.email,
      role: req.user.role,
      teamId: req.user.teamId,
    },
    team: membership ? findTeamById(membership.team_id) : null,
  });
}

async function addTeamMemberHandler(req, res) {
  const { teamId } = req.params;
  const { email, password, role } = req.body;

  const team = findTeamById(teamId);
  if (!team) {
    return res.status(404).json({ error: 'Team not found' });
  }

  let user = findUserByEmail(email);

  if (!user) {
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'password must be at least 8 characters for new users' });
    }
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const created = createUser({ email, passwordHash, role: role || 'customer' });
    user = { id: created.id, email: created.email };
  }

  const existing = findTeamMember({ teamId, userId: user.id });
  if (existing) {
    return res.status(409).json({ error: 'User is already a member of this team' });
  }

  const memberRole = ['admin', 'agent', 'customer'].includes(role) ? role : 'customer';
  const member = addTeamMember({ teamId, userId: user.id, role: memberRole });

  return res.status(201).json({
    user: { id: user.id, email: user.email },
    member: { id: member.id, teamId: member.team_id, userId: member.user_id, role: member.role },
  });
}

function createApiKeyHandler(req, res) {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'name is required' });
  }
  const { key, record } = createApiKey({
    teamId: req.user.teamId,
    createdByUserId: req.user.id,
    name,
  });
  return res.status(201).json({
    key,
    api_key: {
      id: record.id,
      name: record.name,
      key_prefix: record.key_prefix,
      created_at: record.created_at,
    },
  });
}

function listApiKeysHandler(req, res) {
  const keys = listApiKeys(req.user.teamId);
  return res.status(200).json({
    api_keys: keys.map(k => ({
      id: k.id,
      name: k.name,
      key_prefix: k.key_prefix,
      created_at: k.created_at,
      revoked_at: k.revoked_at,
    })),
  });
}

function revokeApiKeyHandler(req, res) {
  const revoked = revokeApiKey(req.params.id, req.user.teamId);
  if (!revoked) {
    return res.status(404).json({ error: 'API key not found' });
  }
  return res.status(200).json({ message: 'API key revoked' });
}

module.exports = {
  register,
  login,
  logout,
  me,
  addTeamMemberHandler,
  createApiKeyHandler,
  listApiKeysHandler,
  revokeApiKeyHandler,
};
