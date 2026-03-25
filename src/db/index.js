/**
 * Pure in-memory store — no native bindings required.
 *
 * Replaces better-sqlite3 (which requires a compiled .node binary that is
 * unavailable on linux/arm64 in this container environment).
 *
 * Store shape:
 *   todos       : Array<{ id, title, completed (0|1), created_at, updated_at }>
 *   users       : Array<{ id, email, password_hash, role, created_at, updated_at }>
 *   tickets     : Array<{ id, subject, description, status, priority, tags, assigned_agent_id, created_by_id, created_at, updated_at }>
 *   messages    : Array<{ id, ticket_id, author_id, body, is_internal, created_at }>
 *   _todoNextId : number  — auto-increment counter for todo IDs
 */

function makeStore() {
  return { todos: [], users: [], tickets: [], messages: [], _todoNextId: 1 };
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
