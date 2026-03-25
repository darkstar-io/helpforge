/**
 * In-memory store singleton.
 *
 * Each collection is a plain Map keyed by entity ID (UUID string).
 * revokedTokens is a Set of JWT strings that have been invalidated.
 *
 * Use getStore() to access the singleton. Use resetStore() in tests.
 */

let store = createStore();

function createStore() {
  return {
    teams: new Map(),
    users: new Map(),
    tickets: new Map(),
    messages: new Map(),
    apiKeys: new Map(),
    revokedTokens: new Set(),
  };
}

/** Return the singleton store. */
function getStore() {
  return store;
}

/** Replace the store with a fresh empty instance. Used in tests. */
function resetStore() {
  store = createStore();
}

module.exports = { getStore, resetStore };
