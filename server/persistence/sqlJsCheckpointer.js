/**
 * SqlJs Checkpointer - LangGraph Compatible
 * 
 * Wraps SQLiteFlowPersistence to implement LangGraph's checkpointer interface.
 * Enables durable HITL persistence across server restarts.
 * 
 * @module persistence/sqlJsCheckpointer
 */

const { getSQLiteFlowPersistence } = require('./sqliteFlowPersistence');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('Checkpointer');

/**
 * SqlJsCheckpointer implements LangGraph's BaseCheckpointSaver interface
 * using sql.js for pure JavaScript SQLite support.
 */
class SqlJsCheckpointer {
    constructor(dbPath = null) {
        this.persistence = getSQLiteFlowPersistence(dbPath);
        this._initialized = false;
    }

    /**
     * Initialize the checkpointer
     */
    async initialize() {
        if (this._initialized) return;
        await this.persistence.initDb();
        this._initialized = true;
    }

    /**
     * Get a checkpoint tuple for a config
     * LangGraph interface method
     */
    async getTuple(config) {
        await this.initialize();

        const threadId = config?.configurable?.thread_id;
        if (!threadId) {
            return undefined;
        }

        const result = await this.persistence.loadState(threadId);
        if (!result) {
            return undefined;
        }

        return {
            config: {
                configurable: {
                    thread_id: threadId,
                    checkpoint_id: result.timestamp
                }
            },
            checkpoint: {
                v: 1,
                ts: result.timestamp,
                channel_values: result.state,
                channel_versions: {},
                versions_seen: {}
            },
            metadata: {
                source: "loop",
                step: result.state?.iterations || 0,
                writes: null
            },
            parentConfig: undefined
        };
    }

    /**
     * List checkpoints for a config
     * LangGraph interface method
     */
    async *list(config, options) {
        await this.initialize();

        const threadId = config?.configurable?.thread_id;
        if (!threadId) {
            return;
        }

        const checkpoints = await this.persistence.listCheckpoints(threadId);

        for (const cp of checkpoints) {
            const full = await this.persistence.getCheckpoint(cp.id);
            if (full) {
                yield {
                    config: {
                        configurable: {
                            thread_id: threadId,
                            checkpoint_id: cp.timestamp
                        }
                    },
                    checkpoint: {
                        v: 1,
                        ts: cp.timestamp,
                        channel_values: full.state,
                        channel_versions: {},
                        versions_seen: {}
                    },
                    metadata: {
                        source: "loop",
                        step: full.state?.iterations || 0,
                        writes: null
                    },
                    parentConfig: undefined
                };
            }
        }
    }

    /**
     * Put a checkpoint
     * LangGraph interface method
     */
    async put(config, checkpoint, metadata) {
        await this.initialize();

        const threadId = config?.configurable?.thread_id;
        if (!threadId) {
            throw new Error('thread_id is required in config.configurable');
        }

        // Extract state from checkpoint
        const state = checkpoint?.channel_values || {};
        const nodeName = metadata?.source || 'unknown';

        await this.persistence.saveState(threadId, nodeName, state);

        logger.debug(`Checkpoint saved: ${threadId}`);

        return {
            configurable: {
                thread_id: threadId,
                checkpoint_id: checkpoint?.ts || new Date().toISOString()
            }
        };
    }

    /**
     * Put writes for pending sends
     * LangGraph interface method
     */
    async putWrites(config, writes, taskId) {
        // Not implemented for basic persistence
        // This is used for pending sends in more advanced scenarios
        logger.debug('putWrites called (no-op for basic persistence)');
    }

    /**
     * Delete checkpoints for a thread
     */
    async delete(threadId) {
        await this.initialize();
        await this.persistence.deleteCheckpoints(threadId);
    }
}

// Factory function matching LangGraph patterns
function createSqlJsCheckpointer(dbPath = null) {
    return new SqlJsCheckpointer(dbPath);
}

// Singleton getter
let instance = null;
function getSqlJsCheckpointer(dbPath = null) {
    if (!instance) {
        instance = new SqlJsCheckpointer(dbPath);
    }
    return instance;
}

module.exports = {
    SqlJsCheckpointer,
    createSqlJsCheckpointer,
    getSqlJsCheckpointer
};
