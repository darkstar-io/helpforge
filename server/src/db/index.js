/**
 * Pure in-memory store — singleton, no native bindings required.
 *
 * Collections:
 *   teams         : Array<Team>
 *   users         : Array<User>
 *   apiKeys       : Array<ApiKey>
 *   revokedTokens : Set<string>
 *   tickets       : Array<Ticket>
 *   messages      : Array<Message>
 */

function makeStore() {
  return {
    teams: [],
    users: [],
    apiKeys: [],
    revokedTokens: new Set(),
    tickets: [],
    messages: [],
  };
}

let store = makeStore();

function getDb() {
  return store;
}

/** Reset the store. Called by tests in beforeEach so each run starts clean. */
function resetDb() {
  store = makeStore();
}

module.exports = { getDb, resetDb };
