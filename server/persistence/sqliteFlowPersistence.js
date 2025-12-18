/**
 * SQLite Flow Persistence
 * 
 * Adapted from CrewAI's SQLiteFlowPersistence.
 * Provides file-based persistence using sql.js (pure JavaScript SQLite).
 * 
 * @module persistence/sqliteFlowPersistence
 */

const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const { FlowPersistence } = require('./flowPersistence');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('FlowPersistence');

class SQLiteFlowPersistence extends FlowPersistence {
    constructor(dbPath = null) {
        super();
        this.dbPath = dbPath || path.join(__dirname, '../data/flow_states.db');
        this.db = null;
        this.SQL = null;
        this._initialized = false;
    }

    /**
     * Initialize the SQLite database and create tables
     * Follows CrewAI's exact schema
     */
    async initDb() {
        if (this._initialized) return;

        try {
            this.SQL = await initSqlJs();

            // Load existing database or create new one
            if (fs.existsSync(this.dbPath)) {
                const buffer = fs.readFileSync(this.dbPath);
                this.db = new this.SQL.Database(buffer);
                logger.info('Loaded existing flow persistence database');
            } else {
                this.db = new this.SQL.Database();
                logger.info('Created new flow persistence database');
            }

            // Create table - matches CrewAI schema exactly
            this.db.run(`
                CREATE TABLE IF NOT EXISTS flow_states (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    flow_uuid TEXT NOT NULL,
                    method_name TEXT NOT NULL,
                    timestamp DATETIME NOT NULL,
                    state_json TEXT NOT NULL
                )
            `);

            // Index for faster UUID lookups
            this.db.run(`
                CREATE INDEX IF NOT EXISTS idx_flow_states_uuid
                ON flow_states(flow_uuid)
            `);

            this._persist();
            this._initialized = true;
            logger.info('Flow persistence initialized');
        } catch (error) {
            logger.error('Failed to initialize flow persistence:', error);
            throw error;
        }
    }

    /**
     * Save the current flow state to SQLite
     * @param {string} flowUuid - Unique identifier for the flow
     * @param {string} nodeName - Name of the completed node
     * @param {Object} stateData - State data to persist
     */
    async saveState(flowUuid, nodeName, stateData) {
        await this.initDb();

        const timestamp = new Date().toISOString();

        // Serialize state - handle circular references
        let stateJson;
        try {
            stateJson = JSON.stringify(stateData, (key, value) => {
                // Skip functions and circular refs
                if (typeof value === 'function') return undefined;
                if (key === 'model' || key === 'llm') return '[LLM Model]';
                return value;
            });
        } catch (error) {
            logger.warn('State serialization issue, using minimal state', { error: error.message });
            stateJson = JSON.stringify({
                plan: stateData.plan,
                code: stateData.code,
                feedback: stateData.feedback,
                iterations: stateData.iterations,
                intent: stateData.intent,
                userCommand: stateData.userCommand,
                status: stateData.status
            });
        }

        try {
            this.db.run(`
                INSERT INTO flow_states (flow_uuid, method_name, timestamp, state_json)
                VALUES (?, ?, ?, ?)
            `, [flowUuid, nodeName, timestamp, stateJson]);

            this._persist();
            logger.debug(`Saved flow state: ${flowUuid} @ ${nodeName}`);
        } catch (error) {
            logger.error('Failed to save flow state:', error);
            throw error;
        }
    }

    /**
     * Load the most recent state for a flow
     * @param {string} flowUuid - Flow identifier
     * @returns {Object|null} State data or null
     */
    async loadState(flowUuid) {
        await this.initDb();

        try {
            const results = this.db.exec(`
                SELECT state_json, method_name, timestamp
                FROM flow_states
                WHERE flow_uuid = ?
                ORDER BY id DESC
                LIMIT 1
            `, [flowUuid]);

            if (!results.length || !results[0].values.length) {
                return null;
            }

            const [stateJson, methodName, timestamp] = results[0].values[0];
            const state = JSON.parse(stateJson);

            logger.debug(`Loaded flow state: ${flowUuid} @ ${methodName}`);
            return {
                state,
                methodName,
                timestamp
            };
        } catch (error) {
            logger.error('Failed to load flow state:', error);
            return null;
        }
    }

    /**
     * List all checkpoints for a flow
     * @param {string} flowUuid - Flow identifier
     * @returns {Array} List of checkpoint metadata
     */
    async listCheckpoints(flowUuid) {
        await this.initDb();

        try {
            const results = this.db.exec(`
                SELECT id, method_name, timestamp
                FROM flow_states
                WHERE flow_uuid = ?
                ORDER BY id DESC
            `, [flowUuid]);

            if (!results.length || !results[0].values.length) {
                return [];
            }

            return results[0].values.map(([id, methodName, timestamp]) => ({
                id,
                methodName,
                timestamp
            }));
        } catch (error) {
            logger.error('Failed to list checkpoints:', error);
            return [];
        }
    }

    /**
     * Delete all checkpoints for a flow
     * @param {string} flowUuid - Flow identifier
     */
    async deleteCheckpoints(flowUuid) {
        await this.initDb();

        try {
            this.db.run(`DELETE FROM flow_states WHERE flow_uuid = ?`, [flowUuid]);
            this._persist();
            logger.info(`Deleted checkpoints for flow: ${flowUuid}`);
        } catch (error) {
            logger.error('Failed to delete checkpoints:', error);
            throw error;
        }
    }

    /**
     * Get a specific checkpoint by ID
     * @param {number} checkpointId - Checkpoint ID
     * @returns {Object|null} State data or null
     */
    async getCheckpoint(checkpointId) {
        await this.initDb();

        try {
            const results = this.db.exec(`
                SELECT flow_uuid, state_json, method_name, timestamp
                FROM flow_states
                WHERE id = ?
            `, [checkpointId]);

            if (!results.length || !results[0].values.length) {
                return null;
            }

            const [flowUuid, stateJson, methodName, timestamp] = results[0].values[0];
            return {
                flowUuid,
                state: JSON.parse(stateJson),
                methodName,
                timestamp
            };
        } catch (error) {
            logger.error('Failed to get checkpoint:', error);
            return null;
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

            const dir = path.dirname(this.dbPath);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }

            fs.writeFileSync(this.dbPath, buffer);
        } catch (error) {
            logger.error('Failed to persist flow database:', error);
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

// Singleton
let instance = null;

function getSQLiteFlowPersistence(dbPath = null) {
    if (!instance) {
        instance = new SQLiteFlowPersistence(dbPath);
    }
    return instance;
}

module.exports = { SQLiteFlowPersistence, getSQLiteFlowPersistence };
