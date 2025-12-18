/**
 * Flow Persistence - Base Interface
 * 
 * Adapted from CrewAI's FlowPersistence pattern.
 * Defines the interface for persisting flow/graph states.
 * 
 * @module persistence/flowPersistence
 */

/**
 * @interface FlowPersistence
 * Abstract interface for flow state persistence implementations.
 */
class FlowPersistence {
    /**
     * Initialize the persistence backend.
     * Should handle table creation, connections, etc.
     */
    async initDb() {
        throw new Error('initDb() must be implemented');
    }

    /**
     * Save the flow state after a method/node completes.
     * @param {string} flowUuid - Unique identifier for the flow instance
     * @param {string} nodeName - Name of the node/method that just completed
     * @param {Object} stateData - Current state data
     */
    async saveState(flowUuid, nodeName, stateData) {
        throw new Error('saveState() must be implemented');
    }

    /**
     * Load the most recent state for a given flow UUID.
     * @param {string} flowUuid - Unique identifier for the flow instance
     * @returns {Object|null} The most recent state or null if not found
     */
    async loadState(flowUuid) {
        throw new Error('loadState() must be implemented');
    }

    /**
     * List all checkpoints for a flow
     * @param {string} flowUuid - Unique identifier for the flow instance
     * @returns {Array} List of checkpoint metadata
     */
    async listCheckpoints(flowUuid) {
        throw new Error('listCheckpoints() must be implemented');
    }

    /**
     * Delete checkpoints for a flow
     * @param {string} flowUuid - Unique identifier for the flow instance
     */
    async deleteCheckpoints(flowUuid) {
        throw new Error('deleteCheckpoints() must be implemented');
    }
}

module.exports = { FlowPersistence };
