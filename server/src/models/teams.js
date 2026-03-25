const { getDb } = require('../db');

function nextId() {
  const db = getDb();
  const ids = db.teams.map((t) => t.id);
  return ids.length === 0 ? 1 : Math.max(...ids) + 1;
}

/**
 * Create a new team.
 * @param {{ name: string }} data
 * @returns {{ id, name, created_at }}
 */
function create({ name }) {
  const db = getDb();
  const team = {
    id: nextId(),
    name: name.trim(),
    created_at: new Date().toISOString(),
  };
  db.teams.push(team);
  return team;
}

/** Find a team by id. Returns null if not found. */
function findById(id) {
  const db = getDb();
  return db.teams.find((t) => t.id === Number(id)) || null;
}

module.exports = { create, findById };
