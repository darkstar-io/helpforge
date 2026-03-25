const { randomUUID } = require('crypto');
const { getDb } = require('../db');

/**
 * Base repository providing generic CRUD over a named Map collection.
 *
 * Subclasses pass the collection name in their constructor and can add
 * entity-specific query helpers on top.
 */
class BaseRepository {
  /**
   * @param {string} collectionName – key on the db object (e.g. 'teams')
   */
  constructor(collectionName) {
    this._name = collectionName;
  }

  /** @returns {Map} The underlying Map for this collection. */
  _collection() {
    return getDb()[this._name];
  }

  /**
   * Persist a new entity.  id, createdAt, and updatedAt are added automatically.
   * @param {object} data – fields for the entity (must NOT include id/timestamps)
   * @returns {object} The created entity (frozen copy).
   */
  create(data) {
    const now = new Date().toISOString();
    const entity = {
      ...data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    };
    this._collection().set(entity.id, entity);
    return { ...entity };
  }

  /**
   * Find an entity by its ID.
   * @param {string} id
   * @returns {object|null}
   */
  findById(id) {
    const entity = this._collection().get(id);
    return entity ? { ...entity } : null;
  }

  /**
   * Return all entities that match every key/value pair in filters.
   * Passing no filters (or an empty object) returns all entities.
   * @param {object} [filters={}]
   * @returns {object[]}
   */
  findMany(filters = {}) {
    const entries = Array.from(this._collection().values());
    const keys = Object.keys(filters);
    if (keys.length === 0) return entries.map((e) => ({ ...e }));
    return entries
      .filter((e) => keys.every((k) => e[k] === filters[k]))
      .map((e) => ({ ...e }));
  }

  /**
   * Merge patch into the entity identified by id.
   * updatedAt is refreshed automatically.  id and createdAt are immutable.
   * @param {string} id
   * @param {object} patch
   * @returns {object|null} Updated entity, or null if not found.
   */
  update(id, patch) {
    const existing = this._collection().get(id);
    if (!existing) return null;
    const updated = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    this._collection().set(id, updated);
    return { ...updated };
  }

  /**
   * Remove an entity by id.
   * @param {string} id
   * @returns {boolean} true if deleted, false if not found.
   */
  delete(id) {
    return this._collection().delete(id);
  }
}

module.exports = BaseRepository;
