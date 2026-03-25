const bcrypt = require('bcryptjs');
const { getDb } = require('../db');

function nextId() {
  const db = getDb();
  const ids = db.users.map((u) => u.id);
  return ids.length === 0 ? 1 : Math.max(...ids) + 1;
}

/**
 * Create a new user (hashes the password).
 * @param {{ email: string, password: string, role?: string, team_id?: number }} data
 * @returns {Promise<{ id, email, role, team_id, created_at }>}
 */
async function create({ email, password, role = 'customer', team_id = null }) {
  const db = getDb();
  const password_hash = await bcrypt.hash(password, 10);
  const now = new Date().toISOString();
  const user = {
    id: nextId(),
    email: email.toLowerCase().trim(),
    password_hash,
    role,
    team_id: team_id ? Number(team_id) : null,
    created_at: now,
  };
  db.users.push(user);
  return { id: user.id, email: user.email, role: user.role, team_id: user.team_id, created_at: user.created_at };
}

/** Find a user by email (case-insensitive). Returns null if not found. */
function findByEmail(email) {
  const db = getDb();
  return db.users.find((u) => u.email === email.toLowerCase().trim()) || null;
}

/** Find a user by id. Returns null if not found. */
function findById(id) {
  const db = getDb();
  return db.users.find((u) => u.id === Number(id)) || null;
}

/** Return all users belonging to a team. */
function findByTeam(team_id) {
  const db = getDb();
  return db.users
    .filter((u) => u.team_id === Number(team_id))
    .map((u) => ({ id: u.id, email: u.email, role: u.role, team_id: u.team_id, created_at: u.created_at }));
}

module.exports = { create, findByEmail, findById, findByTeam };
