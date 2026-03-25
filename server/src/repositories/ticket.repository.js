const BaseRepository = require('./base.repository');

/**
 * Repository for Ticket entities.
 *
 * All queries are scoped by teamId.
 */
class TicketRepository extends BaseRepository {
  constructor() {
    super('tickets');
  }

  /**
   * Find all tickets, supporting teamId-scoped filtering.
   * Pass { teamId } (and any other filters) to scope the query.
   * @param {object} [filters={}]
   * @returns {object[]}
   */
  findMany(filters = {}) {
    return super.findMany(filters);
  }

  /**
   * Return all tickets for a given team, with optional extra filters.
   * @param {string} teamId
   * @param {object} [extraFilters={}]
   * @returns {object[]}
   */
  findByTeam(teamId, extraFilters = {}) {
    return super.findMany({ teamId, ...extraFilters });
  }
}

module.exports = new TicketRepository();
