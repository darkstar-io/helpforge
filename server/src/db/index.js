/**
 * Public database interface.
 *
 * Exposes the singleton store through two helpers:
 *   getDb()   – returns the store (Map-based collections + revokedTokens Set)
 *   resetDb() – clears all collections; call in beforeEach inside tests
 */

const { getStore, resetStore } = require('./store');

/** Return the singleton in-memory store. */
function getDb() {
  return getStore();
}

/** Reset all collections. Useful for test isolation. */
function resetDb() {
  resetStore();
}

module.exports = { getDb, resetDb };
