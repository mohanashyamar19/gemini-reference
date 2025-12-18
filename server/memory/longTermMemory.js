/**
 * Long-Term Memory Storage
 * 
 * SQLite-based persistent memory following CrewAI's schema pattern.
 * Stores task results, quality scores, and metadata for cross-session recall.
 * 
 * @module memory/longTermMemory
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus, MemoryEvents } = require('../utils/eventBus');

const logger = createNamespaceLogger('LongTermMemory');


class LongTermMemory {
    constructor(dbPath = null) {
        this.dbPath = dbPath || path.join(__dirname, '../data/long_term_memory.db');
        this.db = null;
        this.SQL = null;
        this._initialized = false;
    }

    /**
     * Initialize the SQLite database
     */
    async initialize() {
        if (this._initialized) return;

        try {
            this.SQL = await initSqlJs();

            // Load existing database or create new one
            if (fs.existsSync(this.dbPath)) {
                const buffer = fs.readFileSync(this.dbPath);
                this.db = new this.SQL.Database(buffer);
                logger.info('Loaded existing long-term memory database');
            } else {
                this.db = new this.SQL.Database();
                logger.info('Created new long-term memory database');
            }

            // Create tables (CrewAI-compatible schema)
            this.db.run(`
                CREATE TABLE IF NOT EXISTS long_term_memories (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    task_description TEXT NOT NULL,
                    metadata TEXT,
                    datetime TEXT NOT NULL,
                    score REAL DEFAULT 0,
                    user_id TEXT,
                    thread_id TEXT,
                    agent_role TEXT,
                    output TEXT
                )
            `);

            this.db.run(`
                CREATE INDEX IF NOT EXISTS idx_task_desc 
                ON long_term_memories(task_description)
            `);

            this.db.run(`
                CREATE INDEX IF NOT EXISTS idx_user 
                ON long_term_memories(user_id)
            `);

            this._persist();
            this._initialized = true;
            logger.info('Long-term memory initialized successfully');
        } catch (error) {
            logger.error('Failed to initialize long-term memory:', error);
            throw error;
        }
    }

    /**
     * Save task result to long-term memory
     * @param {Object} item - Memory item to save
     * @param {string} item.taskDescription - Description of the task
     * @param {string} item.output - Task output/result
     * @param {Object} item.metadata - Additional metadata
     * @param {number} item.score - Quality score (0-1)
     * @param {string} item.userId - User identifier
     * @param {string} item.threadId - Thread/session identifier
     * @param {string} item.agentRole - Agent that performed the task
     */
    async save(item) {
        await this.initialize();

        const {
            taskDescription,
            output = '',
            metadata = {},
            score = 0,
            userId = 'default',
            threadId = '',
            agentRole = 'agent'
        } = item;

        const datetime = new Date().toISOString();

        try {
            this.db.run(`
                INSERT INTO long_term_memories 
                (task_description, metadata, datetime, score, user_id, thread_id, agent_role, output)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            `, [
                taskDescription,
                JSON.stringify(metadata),
                datetime,
                score,
                userId,
                threadId,
                agentRole,
                output
            ]);

            this._persist();

            // Emit memory saved event
            agentEventBus.emit(this, MemoryEvents.saved('long_term', taskDescription, { score, userId }));

            logger.debug(`Saved to long-term memory: "${taskDescription.substring(0, 50)}..."`);
        } catch (error) {
            logger.error('Failed to save to long-term memory:', error);
            throw error;
        }
    }

    /**
     * Search for similar past tasks
     * @param {string} taskDescription - Task description to search for
     * @param {number} limit - Maximum results to return
     * @param {string} userId - Filter by user ID (optional)
     * @returns {Array} Matching memory entries
     */
    async search(taskDescription, limit = 5, userId = null) {
        await this.initialize();

        try {
            let query = `
                SELECT id, task_description, metadata, datetime, score, 
                       user_id, thread_id, agent_role, output
                FROM long_term_memories
                WHERE task_description LIKE ?
            `;
            const params = [`%${taskDescription}%`];

            if (userId) {
                query += ` AND user_id = ?`;
                params.push(userId);
            }

            query += ` ORDER BY datetime DESC, score DESC LIMIT ?`;
            params.push(limit);

            const results = this.db.exec(query, params);

            if (!results.length || !results[0].values.length) {
                return [];
            }

            const columns = results[0].columns;
            return results[0].values.map(row => {
                const obj = {};
                columns.forEach((col, i) => {
                    if (col === 'metadata') {
                        try {
                            obj[col] = JSON.parse(row[i]);
                        } catch {
                            obj[col] = {};
                        }
                    } else {
                        obj[col] = row[i];
                    }
                });
                return obj;
            });
        } catch (error) {
            logger.error('Failed to search long-term memory:', error);
            return [];
        }
    }

    /**
     * Get recent memories for a user
     * @param {string} userId - User identifier
     * @param {number} limit - Maximum results
     * @returns {Array} Recent memory entries
     */
    async getRecent(userId = null, limit = 10) {
        await this.initialize();

        try {
            let query = `
                SELECT id, task_description, metadata, datetime, score, 
                       user_id, thread_id, agent_role, output
                FROM long_term_memories
            `;
            const params = [];

            if (userId) {
                query += ` WHERE user_id = ?`;
                params.push(userId);
            }

            query += ` ORDER BY datetime DESC LIMIT ?`;
            params.push(limit);

            const results = this.db.exec(query, params);

            if (!results.length || !results[0].values.length) {
                return [];
            }

            const columns = results[0].columns;
            return results[0].values.map(row => {
                const obj = {};
                columns.forEach((col, i) => {
                    if (col === 'metadata') {
                        try {
                            obj[col] = JSON.parse(row[i]);
                        } catch {
                            obj[col] = {};
                        }
                    } else {
                        obj[col] = row[i];
                    }
                });
                return obj;
            });
        } catch (error) {
            logger.error('Failed to get recent memories:', error);
            return [];
        }
    }

    /**
     * Reset/clear all memories
     */
    async reset() {
        await this.initialize();

        try {
            this.db.run('DELETE FROM long_term_memories');
            this._persist();
            logger.info('Long-term memory reset');
        } catch (error) {
            logger.error('Failed to reset long-term memory:', error);
            throw error;
        }
    }

    /**
     * Persist database to disk
     */
    _persist() {
        if (!this.db) return;

        try {
            const data = this.db.export();
            const buffer = Buffer.from(data);

            // Ensure directory exists
            const dir = path.dirname(this.dbPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(this.dbPath, buffer);
        } catch (error) {
            logger.error('Failed to persist database:', error);
        }
    }

    /**
     * Close the database connection
     */
    close() {
        if (this.db) {
            this._persist();
            this.db.close();
            this.db = null;
            this._initialized = false;
        }
    }
}

// Singleton instance
let instance = null;

function getLongTermMemory(dbPath = null) {
    if (!instance) {
        instance = new LongTermMemory(dbPath);
    }
    return instance;
}

module.exports = { LongTermMemory, getLongTermMemory };
