const { randomBytes } = require('crypto');
const BaseRepository = require('./base.repository');

/**
 * Repository for ApiKey entities.
 *
 * Each key has a unique `key` string prefixed with `hf_` plus 48 hex chars.
 * ApiKeys are owned by a user and scoped to a team.
 */
class ApiKeyRepository extends BaseRepository {
  constructor() {
    super('apiKeys');
  }

  /**
   * Create a new API key. Generates the `key` string automatically.
   * @param {{ name: string, userId: string, teamId: string }} data
   * @returns {object}
   */
  create(data) {
    return super.create({
      ...data,
      key: 'hf_' + randomBytes(24).toString('hex'),
      active: true,
    });
  }

  /**
   * Find an active API key by its key string.
   * @param {string} key
   * @returns {object|null}
   */
  findByKey(key) {
    const found = Array.from(this._collection().values()).find(
      (k) => k.key === key && k.active,
    );
    return found ? { ...found } : null;
  }

  /**
   * Return all API keys owned by a user.
   * @param {string} userId
   * @returns {object[]}
   */
  findByUser(userId) {
    return this.findMany({ userId });
  }

  /**
   * Revoke (deactivate) an API key.
   * @param {string} id
   * @returns {object|null} Updated record or null if not found.
   */
  revoke(id) {
    return this.update(id, { active: false });
  }
}

module.exports = new ApiKeyRepository();
