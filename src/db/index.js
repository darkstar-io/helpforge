/**
 * Pure in-memory store — no native bindings required.
 *
 * Replaces better-sqlite3 (which requires a compiled .node binary that is
 * unavailable on linux/arm64 in this container environment).
 *
 * Store shape:
 *   todos       : Array<{ id, title, completed (0|1), created_at, updated_at }>
 *   users       : Array<{ id, email, password_hash, created_at, updated_at }>
 *   _todoNextId : number  — auto-increment counter for todo IDs
 */

function makeStore() {
  return { todos: [], users: [], _todoNextId: 1 };
}

let store = makeStore();

function getDb() {
  return store;
}

/** Reset the store. Called by tests in afterAll so each run starts clean. */
function closeDb() {
  store = makeStore();
}

module.exports = { getDb, closeDb };
