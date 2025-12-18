/**
 * Entity Memory Storage
 * 
 * Tracks Excel-specific entities (sheets, ranges, formulas) for context awareness.
 * 
 * @module memory/entityMemory
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus, MemoryEvents } = require('../utils/eventBus');

const logger = createNamespaceLogger('EntityMemory');


class EntityMemory {
    constructor(dbPath = null) {
        this.dbPath = dbPath || path.join(__dirname, '../data/entity_memory.db');
        this.db = null;
        this.SQL = null;
        this._initialized = false;
    }

    async initialize() {
        if (this._initialized) return;

        try {
            this.SQL = await initSqlJs();

            if (fs.existsSync(this.dbPath)) {
                const buffer = fs.readFileSync(this.dbPath);
                this.db = new this.SQL.Database(buffer);
            } else {
                this.db = new this.SQL.Database();
            }

            // Create entity table
            this.db.run(`
                CREATE TABLE IF NOT EXISTS entity_memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    entity_type TEXT NOT NULL,
                    entity_name TEXT NOT NULL,
                    entity_value TEXT,
                    metadata TEXT,
                    datetime TEXT NOT NULL,
                    user_id TEXT,
                    thread_id TEXT
                )
            `);

            this.db.run(`
                CREATE INDEX IF NOT EXISTS idx_entity_type 
                ON entity_memories(entity_type)
            `);

            this.db.run(`
                CREATE INDEX IF NOT EXISTS idx_entity_name 
                ON entity_memories(entity_name)
            `);

            this._persist();
            this._initialized = true;
            logger.info('Entity memory initialized');
        } catch (error) {
            logger.error('Failed to initialize entity memory:', error);
            throw error;
        }
    }

    /**
     * Save an Excel entity to memory
     * @param {Object} entity - Entity to save
     * @param {string} entity.type - Entity type (sheet, range, cell, formula, chart)
     * @param {string} entity.name - Entity name/identifier
     * @param {string} entity.value - Entity value
     * @param {Object} entity.metadata - Additional metadata
     * @param {string} entity.userId - User identifier
     * @param {string} entity.threadId - Thread identifier
     */
    async save(entity) {
        await this.initialize();

        const {
            type,
            name,
            value = '',
            metadata = {},
            userId = 'default',
            threadId = ''
        } = entity;

        const datetime = new Date().toISOString();

        try {
            // Update existing or insert new
            this.db.run(`
                INSERT INTO entity_memories 
                (entity_type, entity_name, entity_value, metadata, datetime, user_id, thread_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            `, [type, name, value, JSON.stringify(metadata), datetime, userId, threadId]);

            this._persist();

            // Emit entity saved event
            agentEventBus.emit(this, MemoryEvents.saved('entity', `${type}/${name}`));

            logger.debug(`Saved entity: ${type}/${name}`);
        } catch (error) {
            logger.error('Failed to save entity:', error);
            throw error;
        }
    }

    /**
     * Get entities by type
     * @param {string} type - Entity type
     * @param {number} limit - Maximum results
     * @returns {Array} Matching entities
     */
    async getByType(type, limit = 20) {
        await this.initialize();

        try {
            const results = this.db.exec(`
                SELECT id, entity_type, entity_name, entity_value, metadata, datetime
                FROM entity_memories
                WHERE entity_type = ?
                ORDER BY datetime DESC
                LIMIT ?
            `, [type, limit]);

            if (!results.length || !results[0].values.length) {
                return [];
            }

            const columns = results[0].columns;
            return results[0].values.map(row => {
                const obj = {};
                columns.forEach((col, i) => {
                    if (col === 'metadata') {
                        try { obj[col] = JSON.parse(row[i]); } catch { obj[col] = {}; }
                    } else {
                        obj[col] = row[i];
                    }
                });
                return obj;
            });
        } catch (error) {
            logger.error('Failed to get entities:', error);
            return [];
        }
    }

    /**
     * Search entities by name
     * @param {string} name - Name pattern to search
     * @param {number} limit - Maximum results
     * @returns {Array} Matching entities
     */
    async searchByName(name, limit = 10) {
        await this.initialize();

        try {
            const results = this.db.exec(`
                SELECT id, entity_type, entity_name, entity_value, metadata, datetime
                FROM entity_memories
                WHERE entity_name LIKE ?
                ORDER BY datetime DESC
                LIMIT ?
            `, [`%${name}%`, limit]);

            if (!results.length || !results[0].values.length) {
                return [];
            }

            const columns = results[0].columns;
            return results[0].values.map(row => {
                const obj = {};
                columns.forEach((col, i) => {
                    if (col === 'metadata') {
                        try { obj[col] = JSON.parse(row[i]); } catch { obj[col] = {}; }
                    } else {
                        obj[col] = row[i];
                    }
                });
                return obj;
            });
        } catch (error) {
            logger.error('Failed to search entities:', error);
            return [];
        }
    }

    /**
     * Get all relevant entities for context
     * @param {string} userId - User identifier
     * @param {number} limit - Maximum per type
     * @returns {Object} Entities grouped by type
     */
    async getContext(userId = null, limit = 5) {
        await this.initialize();

        const types = ['sheet', 'range', 'formula', 'chart'];
        const context = {};

        for (const type of types) {
            context[type] = await this.getByType(type, limit);
        }

        return context;
    }

    async reset() {
        await this.initialize();
        this.db.run('DELETE FROM entity_memories');
        this._persist();
        logger.info('Entity memory reset');
    }

    _persist() {
        if (!this.db) return;

        try {
            const data = this.db.export();
            const buffer = Buffer.from(data);
            const dir = path.dirname(this.dbPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(this.dbPath, buffer);
        } catch (error) {
            logger.error('Failed to persist entity database:', error);
        }
    }

    close() {
        if (this.db) {
            this._persist();
            this.db.close();
            this.db = null;
            this._initialized = false;
        }
    }
}

let instance = null;

function getEntityMemory(dbPath = null) {
    if (!instance) {
        instance = new EntityMemory(dbPath);
    }
    return instance;
}

module.exports = { EntityMemory, getEntityMemory };
