const { randomUUID, randomBytes, createHash } = require('crypto');
const { getDb } = require('../db');

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function hashKey(rawKey) {
  return createHash('sha256').update(rawKey).digest('hex');
}

/**
 * Generate a new API key, store its hash, and return the plaintext key.
 * The plaintext key is only returned once at creation time.
 */
function createApiKey({ teamId, createdByUserId, name }) {
  const db = getDb();
  const raw = 'sk_' + randomBytes(32).toString('hex');
  const keyPrefix = raw.slice(0, 10);
  const keyHash = hashKey(raw);
  const id = randomUUID();
  const record = {
    id,
    team_id: teamId,
    created_by_user_id: createdByUserId,
    name,
    key_hash: keyHash,
    key_prefix: keyPrefix,
    created_at: nowIso(),
    revoked_at: null,
  };
  db.api_keys.push(record);
  return { key: raw, record: { ...record } };
}

function findApiKeyByRaw(rawKey) {
  const keyHash = hashKey(rawKey);
  return getDb().api_keys.find(k => k.key_hash === keyHash && !k.revoked_at) || null;
}

function revokeApiKey(id, teamId) {
  const db = getDb();
  const key = db.api_keys.find(k => k.id === id && k.team_id === teamId && !k.revoked_at);
  if (!key) return null;
  key.revoked_at = nowIso();
  return { ...key };
}

function listApiKeys(teamId) {
  return getDb().api_keys.filter(k => k.team_id === teamId);
}

module.exports = { createApiKey, findApiKeyByRaw, revokeApiKey, listApiKeys };
