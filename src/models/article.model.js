const { getDb } = require('../db');

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function findAll({ category, published } = {}) {
  let articles = [...getDb().kb_articles];

  if (category !== undefined) {
    articles = articles.filter(a => a.category === category);
  }
  if (published !== undefined) {
    articles = articles.filter(a => a.published === published);
  }

  return articles.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function findById(id) {
  return getDb().kb_articles.find(a => a.id === id) || null;
}

function create({ title, body, category, published = false, created_by_id }) {
  const db = getDb();
  const id = db._kbNextId++;
  const ts = nowIso();
  const article = { id, title, body, category, published, created_by_id, created_at: ts, updated_at: ts };
  db.kb_articles.push(article);
  return { ...article };
}

function update(id, { title, body, category, published }) {
  const db = getDb();
  const article = db.kb_articles.find(a => a.id === id);
  if (!article) return null;

  if (title !== undefined) article.title = title;
  if (body !== undefined) article.body = body;
  if (category !== undefined) article.category = category;
  if (published !== undefined) article.published = published;
  article.updated_at = nowIso();

  return { ...article };
}

function remove(id) {
  const db = getDb();
  const idx = db.kb_articles.findIndex(a => a.id === id);
  if (idx === -1) return false;
  db.kb_articles.splice(idx, 1);
  return true;
}

module.exports = { findAll, findById, create, update, remove };
