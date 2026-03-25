const BaseRepository = require('./base.repository');

/**
 * Repository for Team entities.
 *
 * Teams are the root multi-tenant entity; they are not scoped by teamId.
 */
class TeamRepository extends BaseRepository {
  constructor() {
    super('teams');
  }

  /**
   * Find a team by its slug.
   * @param {string} slug
   * @returns {object|null}
   */
  findBySlug(slug) {
    return this.findMany({ slug })[0] || null;
  }
}

module.exports = new TeamRepository();
