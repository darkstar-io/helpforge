/**
 * Multi-tenant in-memory store backed by JavaScript Maps.
 *
 * Each entity map uses a UUID string as its key.
 * All support-platform entities (except Team) carry a teamId
 * field so every query can be scoped to a single team.
 *
 * Store shape:
 *   teams          : Map<uuid, Team>
 *   users          : Map<uuid, User>
 *   tickets        : Map<uuid, Ticket>
 *   messages       : Map<uuid, Message>
 *   attachments    : Map<uuid, Attachment>
 *   articles       : Map<uuid, Article>
 *   notifications  : Map<uuid, Notification>
 *   cannedResponses: Map<uuid, CannedResponse>
 */

function makeStore() {
  return {
    teams: new Map(),
    users: new Map(),
    tickets: new Map(),
    messages: new Map(),
    attachments: new Map(),
    articles: new Map(),
    notifications: new Map(),
    cannedResponses: new Map(),
  };
}

let store = makeStore();

function getStore() {
  return store;
}

/** Reset the store. Called by tests in afterEach/afterAll. */
function resetStore() {
  store = makeStore();
}

module.exports = { getStore, resetStore };
