/**
 * Pure in-memory store — no native bindings required.
 *
 * Store shape:
 *   todos          : Array<{ id, title, completed (0|1), created_at, updated_at }>
 *   users          : Array<{ id, email, password_hash, role, created_at, updated_at }>
 *   teams          : Array<{ id, name, created_at }>
 *   team_members   : Array<{ id, team_id, user_id, role, created_at }>
 *   tickets        : Array<{ id, subject, description, status, priority, tags, assigned_agent_id, created_by_id, created_at, updated_at }>
 *   messages       : Array<{ id, ticket_id, author_id, body, is_internal, created_at }>
 *   api_keys       : Array<{ id, team_id, created_by_user_id, name, key_hash, key_prefix, created_at, revoked_at }>
 *   token_blocklist: Set<string> — JWTs invalidated by logout
 *   _todoNextId    : number — auto-increment counter for todo IDs
 */

function makeStore() {
  return {
    todos: [],
    users: [],
    teams: [],
    team_members: [],
    tickets: [],
    messages: [],
    api_keys: [],
    token_blocklist: new Set(),
    _todoNextId: 1,
  };
}

let store = makeStore();

function getDb() {
  return store;
}

/** Reset the store. Called by tests in afterEach/afterAll so each run starts clean. */
function closeDb() {
  store = makeStore();
}

module.exports = { getDb, closeDb };
