const crypto = require('crypto');
const { getDb } = require('../db');

function nextId() {
  const db = getDb();
  const ids = db.apiKeys.map((k) => k.id);
  return ids.length === 0 ? 1 : Math.max(...ids) + 1;
}

/** Generate a unique, hard-to-guess API key string with the hf_ prefix. */
function generateKey() {
  return 'hf_' + crypto.randomBytes(24).toString('hex');
}

/**
 * Create a new API key for a user.
 * @param {{ name: string, user_id: number }} data
 * @returns {{ id, key, name, user_id, active, created_at }}
 */
function create({ name, user_id }) {
  const db = getDb();
  const apiKey = {
    id: nextId(),
    key: generateKey(),
    name: name.trim(),
    user_id: Number(user_id),
    active: true,
    created_at: new Date().toISOString(),
  };
  db.apiKeys.push(apiKey);
  return apiKey;
}

/** Find an active API key by its key string. Returns null if not found or revoked. */
function findByKey(key) {
  const db = getDb();
  return db.apiKeys.find((k) => k.key === key && k.active) || null;
}

/** Return all API keys for a user. */
function findByUser(user_id) {
  const db = getDb();
  return db.apiKeys.filter((k) => k.user_id === Number(user_id));
}

/**
 * Revoke an API key by id (scoped to the owning user).
 * Returns the updated record, or null if not found / not owned by user.
 */
function revoke(id, user_id) {
  const db = getDb();
  const apiKey = db.apiKeys.find((k) => k.id === Number(id) && k.user_id === Number(user_id));
  if (!apiKey) return null;
  apiKey.active = false;
  return apiKey;
}

module.exports = { create, findByKey, findByUser, revoke };
