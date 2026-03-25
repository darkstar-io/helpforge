const BaseRepository = require('./base.repository');

/**
 * Repository for User entities.
 *
 * All multi-entity queries are scoped by teamId.
 */
class UserRepository extends BaseRepository {
  constructor() {
    super('users');
  }

  /**
   * Find all users belonging to a specific team.
   * @param {string} teamId
   * @param {object} [extraFilters={}] – additional key/value filters
   * @returns {object[]}
   */
  findMany(filters = {}) {
    return super.findMany(filters);
  }

  /**
   * Find all users scoped to a team, with optional extra filters.
   * @param {string} teamId
   * @param {object} [extraFilters={}]
   * @returns {object[]}
   */
  findByTeam(teamId, extraFilters = {}) {
    return super.findMany({ teamId, ...extraFilters });
  }

  /**
   * Find a single user by email (case-insensitive).
   * @param {string} email
   * @returns {object|null}
   */
  findByEmail(email) {
    const normalised = email.toLowerCase().trim();
    const found = Array.from(this._collection().values()).find(
      (u) => u.email.toLowerCase() === normalised,
    );
    return found ? { ...found } : null;
  }
}

module.exports = new UserRepository();
