const BaseRepository = require('./base.repository');

/**
 * Repository for Message entities.
 *
 * All queries are scoped by teamId.
 */
class MessageRepository extends BaseRepository {
  constructor() {
    super('messages');
  }

  /**
   * Find all messages, supporting teamId-scoped filtering.
   * Pass { teamId } (and any other filters) to scope the query.
   * @param {object} [filters={}]
   * @returns {object[]}
   */
  findMany(filters = {}) {
    return super.findMany(filters);
  }

  /**
   * Return all messages for a given team, with optional extra filters.
   * @param {string} teamId
   * @param {object} [extraFilters={}]
   * @returns {object[]}
   */
  findByTeam(teamId, extraFilters = {}) {
    return super.findMany({ teamId, ...extraFilters });
  }

  /**
   * Return all messages belonging to a specific ticket within a team.
   * @param {string} teamId
   * @param {string} ticketId
   * @returns {object[]}
   */
  findByTicket(teamId, ticketId) {
    return super.findMany({ teamId, ticketId });
  }
}

module.exports = new MessageRepository();
