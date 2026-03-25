const { randomUUID } = require('crypto');
const { getStore } = require('../db/store');

function nowIso() {
  return new Date().toISOString();
}

/**
 * Knowledge-base article.
 *
 * Shape: { id, teamId, title, body, slug, status, authorId, createdAt, updatedAt }
 *
 * status: 'draft' | 'published' | 'archived'
 */

function create({ teamId, title, body, slug, status, authorId }) {
  const store = getStore();
  const id = randomUUID();
  const ts = nowIso();
  const article = {
    id,
    teamId,
    title,
    body: body || '',
    slug: slug || '',
    status: status || 'draft',
    authorId: authorId || null,
    createdAt: ts,
    updatedAt: ts,
  };
  store.articles.set(id, article);
  return { ...article };
}

function findById(id, teamId) {
  const record = getStore().articles.get(id);
  if (!record || record.teamId !== teamId) return null;
  return { ...record };
}

function findAll(teamId) {
  return Array.from(getStore().articles.values())
    .filter(a => a.teamId === teamId)
    .map(a => ({ ...a }));
}

function update(id, teamId, updates) {
  const store = getStore();
  const article = store.articles.get(id);
  if (!article || article.teamId !== teamId) return null;

  const allowed = ['title', 'body', 'slug', 'status', 'authorId'];
  allowed.forEach(key => {
    if (updates[key] !== undefined) article[key] = updates[key];
  });
  article.updatedAt = nowIso();

  store.articles.set(id, article);
  return { ...article };
}

function remove(id, teamId) {
  const store = getStore();
  const article = store.articles.get(id);
  if (!article || article.teamId !== teamId) return false;
  return store.articles.delete(id);
}

module.exports = { create, findById, findAll, update, remove };
