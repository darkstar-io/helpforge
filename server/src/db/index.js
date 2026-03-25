/**
 * Pure in-memory store — no native bindings required.
 *
 * Store shape:
 *   users    : Array<{ id, email, password_hash, role, created_at, updated_at }>
 *   tickets  : Array<{ id, subject, description, status, priority, tags, assigned_agent_id, created_by_id, created_at, updated_at }>
 *   messages : Array<{ id, ticket_id, author_id, body, is_internal, created_at }>
 */

function makeStore() {
  return { users: [], tickets: [], messages: [] };
}

let store = makeStore();

function getDb() {
  return store;
}

/** Reset the store. Called by tests in afterEach/afterAll so each run starts clean. */
function resetDb() {
  store = makeStore();
}

module.exports = { getDb, resetDb };
