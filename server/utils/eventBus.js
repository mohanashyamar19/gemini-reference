/**
 * Event Bus - CrewAI-style Event System
 * 
 * Provides observability for memory and agent operations.
 * Follows CrewAI's event emitter pattern.
 * 
 * @module utils/eventBus
 */

const EventEmitter = require('events');
const { createNamespaceLogger } = require('./logger');

const logger = createNamespaceLogger('EventBus');

/**
 * Event types matching CrewAI's pattern
 */
const EventTypes = {
    // Memory Events
    MEMORY_SAVE_STARTED: 'memory:save:started',
    MEMORY_SAVE_COMPLETED: 'memory:save:completed',
    MEMORY_SAVE_FAILED: 'memory:save:failed',
    MEMORY_QUERY_STARTED: 'memory:query:started',
    MEMORY_QUERY_COMPLETED: 'memory:query:completed',
    MEMORY_QUERY_FAILED: 'memory:query:failed',

    // Flow/Checkpoint Events
    CHECKPOINT_SAVED: 'checkpoint:saved',
    CHECKPOINT_LOADED: 'checkpoint:loaded',
    CHECKPOINT_DELETED: 'checkpoint:deleted',

    // Agent Events
    AGENT_NODE_STARTED: 'agent:node:started',
    AGENT_NODE_COMPLETED: 'agent:node:completed',
    AGENT_NODE_FAILED: 'agent:node:failed',

    // Task Events
    TASK_STARTED: 'task:started',
    TASK_COMPLETED: 'task:completed',
    TASK_FAILED: 'task:failed'
};

/**
 * CrewAI-style Event Bus
 * Singleton event emitter for system-wide observability
 */
class AgentEventBus extends EventEmitter {
    constructor() {
        super();
        this.setMaxListeners(50); // Allow more listeners
        this._history = [];
        this._historyLimit = 100;
    }

    /**
     * Emit an event with metadata
     * @param {Object} source - The object emitting the event
     * @param {Object} event - Event data with type and payload
     */
    emit(source, event) {
        const enrichedEvent = {
            ...event,
            timestamp: new Date().toISOString(),
            source: source?.constructor?.name || 'Unknown'
        };

        // Store in history
        this._history.push(enrichedEvent);
        if (this._history.length > this._historyLimit) {
            this._history.shift();
        }

        // Log important events
        if (event.type?.includes('failed')) {
            logger.warn(`Event: ${event.type}`, { error: event.error });
        } else {
            logger.debug(`Event: ${event.type}`, {
                source: enrichedEvent.source
            });
        }

        // Emit to listeners
        super.emit(event.type, enrichedEvent);
        super.emit('*', enrichedEvent); // Wildcard for all events
    }

    /**
     * Get recent event history
     * @param {number} limit - Max events to return
     * @returns {Array} Recent events
     */
    getHistory(limit = 20) {
        return this._history.slice(-limit);
    }

    /**
     * Clear event history
     */
    clearHistory() {
        this._history = [];
    }

    /**
     * Subscribe to all events (for tracing)
     * @param {Function} callback - Handler function
     */
    onAll(callback) {
        this.on('*', callback);
    }
}

// Singleton instance
const agentEventBus = new AgentEventBus();

/**
 * Helper functions to create standardized events
 */
const MemoryEvents = {
    saveStarted: (sourceType, metadata = {}) => ({
        type: EventTypes.MEMORY_SAVE_STARTED,
        sourceType,
        metadata
    }),

    saveCompleted: (sourceType, value, saveTimeMs, metadata = {}) => ({
        type: EventTypes.MEMORY_SAVE_COMPLETED,
        sourceType,
        value,
        saveTimeMs,
        metadata
    }),

    saveFailed: (sourceType, error, metadata = {}) => ({
        type: EventTypes.MEMORY_SAVE_FAILED,
        sourceType,
        error: error.message || error,
        metadata
    }),

    queryStarted: (sourceType, query, limit, scoreThreshold) => ({
        type: EventTypes.MEMORY_QUERY_STARTED,
        sourceType,
        query,
        limit,
        scoreThreshold
    }),

    queryCompleted: (sourceType, query, results, queryTimeMs) => ({
        type: EventTypes.MEMORY_QUERY_COMPLETED,
        sourceType,
        query,
        resultCount: results?.length || 0,
        queryTimeMs
    }),

    queryFailed: (sourceType, query, error) => ({
        type: EventTypes.MEMORY_QUERY_FAILED,
        sourceType,
        query,
        error: error.message || error
    })
};

const AgentEvents = {
    nodeStarted: (nodeName, correlationId) => ({
        type: EventTypes.AGENT_NODE_STARTED,
        nodeName,
        correlationId
    }),

    nodeCompleted: (nodeName, correlationId, durationMs) => ({
        type: EventTypes.AGENT_NODE_COMPLETED,
        nodeName,
        correlationId,
        durationMs
    }),

    nodeFailed: (nodeName, correlationId, error) => ({
        type: EventTypes.AGENT_NODE_FAILED,
        nodeName,
        correlationId,
        error: error.message || error
    })
};

module.exports = {
    agentEventBus,
    EventTypes,
    MemoryEvents,
    AgentEvents
};
