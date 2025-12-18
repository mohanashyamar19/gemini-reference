/**
 * External Memory - User-Provided Storage
 * 
 * Adapted from CrewAI's ExternalMemory pattern.
 * Allows users to provide custom storage backends.
 * 
 * Currently supports:
 * - In-memory storage (default)
 * - Future: Redis, custom adapters
 * 
 * @module memory/externalMemory
 */

const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus, MemoryEvents } = require('../utils/eventBus');

const logger = createNamespaceLogger('ExternalMemory');

/**
 * Storage interface for external memory backends
 */
class ExternalStorage {
    async save(key, value, metadata) {
        throw new Error('save() must be implemented');
    }

    async load(key) {
        throw new Error('load() must be implemented');
    }

    async search(query, limit) {
        throw new Error('search() must be implemented');
    }

    async delete(key) {
        throw new Error('delete() must be implemented');
    }

    async reset() {
        throw new Error('reset() must be implemented');
    }
}

/**
 * In-memory storage implementation (default)
 */
class InMemoryStorage extends ExternalStorage {
    constructor() {
        super();
        this.store = new Map();
    }

    async save(key, value, metadata = {}) {
        this.store.set(key, {
            value,
            metadata,
            timestamp: new Date().toISOString()
        });
    }

    async load(key) {
        return this.store.get(key) || null;
    }

    async search(query, limit = 5) {
        const results = [];
        const queryLower = query.toLowerCase();

        for (const [key, data] of this.store) {
            const valueStr = JSON.stringify(data.value).toLowerCase();
            if (valueStr.includes(queryLower) || key.toLowerCase().includes(queryLower)) {
                results.push({
                    key,
                    content: data.value,
                    metadata: data.metadata,
                    timestamp: data.timestamp
                });
            }
            if (results.length >= limit) break;
        }

        return results;
    }

    async delete(key) {
        this.store.delete(key);
    }

    async reset() {
        this.store.clear();
    }
}

/**
 * External Memory - User-provided storage backend
 */
class ExternalMemory {
    constructor(storage = null) {
        this.storage = storage || new InMemoryStorage();
        this._initialized = false;
    }

    /**
     * Initialize external memory
     */
    async initialize() {
        if (this._initialized) return;
        this._initialized = true;
        logger.info('External memory initialized');
    }

    /**
     * Save a value to external storage
     * @param {*} value - Value to save
     * @param {Object} metadata - Optional metadata
     * @param {string} key - Optional key (auto-generated if not provided)
     */
    async save(value, metadata = {}, key = null) {
        await this.initialize();

        const startTime = Date.now();
        const storageKey = key || `ext_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        agentEventBus.emit(this, MemoryEvents.saveStarted('external_memory', metadata));

        try {
            await this.storage.save(storageKey, value, metadata);

            agentEventBus.emit(this, MemoryEvents.saveCompleted(
                'external_memory',
                storageKey,
                Date.now() - startTime,
                metadata
            ));

            logger.debug(`Saved to external memory: ${storageKey}`);
            return storageKey;
        } catch (error) {
            agentEventBus.emit(this, MemoryEvents.saveFailed('external_memory', error, metadata));
            logger.error('Failed to save to external memory:', error);
            throw error;
        }
    }

    /**
     * Load a value by key
     * @param {string} key - Storage key
     * @returns {*} Stored value or null
     */
    async load(key) {
        await this.initialize();
        return await this.storage.load(key);
    }

    /**
     * Search external memory
     * @param {string} query - Search query
     * @param {number} limit - Max results
     * @param {number} scoreThreshold - Min score (not used for basic storage)
     * @returns {Array} Matching entries
     */
    async search(query, limit = 5, scoreThreshold = 0.6) {
        await this.initialize();

        const startTime = Date.now();
        agentEventBus.emit(this, MemoryEvents.queryStarted('external_memory', query, limit, scoreThreshold));

        try {
            const results = await this.storage.search(query, limit);

            agentEventBus.emit(this, MemoryEvents.queryCompleted(
                'external_memory',
                query,
                results,
                Date.now() - startTime
            ));

            return results;
        } catch (error) {
            agentEventBus.emit(this, MemoryEvents.queryFailed('external_memory', query, error));
            logger.error('External memory search failed:', error);
            throw error;
        }
    }

    /**
     * Delete an entry
     * @param {string} key - Storage key
     */
    async delete(key) {
        await this.initialize();
        await this.storage.delete(key);
        logger.debug(`Deleted from external memory: ${key}`);
    }

    /**
     * Reset/clear all external memory
     */
    async reset() {
        await this.initialize();
        await this.storage.reset();
        logger.info('External memory reset');
    }

    /**
     * Set custom storage backend
     * @param {ExternalStorage} storage - Storage implementation
     */
    setStorage(storage) {
        this.storage = storage;
        this._initialized = false;
    }
}

// Singleton
let instance = null;

function getExternalMemory(storage = null) {
    if (!instance) {
        instance = new ExternalMemory(storage);
    }
    return instance;
}

module.exports = {
    ExternalMemory,
    ExternalStorage,
    InMemoryStorage,
    getExternalMemory
};
