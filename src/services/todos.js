const { getDb } = require('../db');

function nowIso() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function findAll({ completed } = {}) {
  const { todos } = getDb();
  const sorted = [...todos].sort((a, b) => b.created_at.localeCompare(a.created_at));
  if (completed === undefined) return sorted;
  return sorted.filter(t => t.completed === (completed ? 1 : 0));
}

function findById(id) {
  return getDb().todos.find(t => t.id === id) || null;
}

function create({ title }) {
  const db = getDb();
  const id = db._todoNextId++;
  const ts = nowIso();
  const todo = { id, title, completed: 0, created_at: ts, updated_at: ts };
  db.todos.push(todo);
  return { ...todo };
}

function update(id, { title, completed }) {
  const db = getDb();
  const todo = db.todos.find(t => t.id === id);
  if (!todo) return null;

  if (title !== undefined) todo.title = title;
  if (completed !== undefined) todo.completed = completed ? 1 : 0;
  todo.updated_at = nowIso();

  return { ...todo };
}

function remove(id) {
  const db = getDb();
  const idx = db.todos.findIndex(t => t.id === id);
  if (idx === -1) return false;
  db.todos.splice(idx, 1);
  return true;
}

module.exports = { findAll, findById, create, update, remove };
