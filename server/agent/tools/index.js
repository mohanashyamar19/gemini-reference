/**
 * Agent Tools Index
 * 
 * Exports all available tools for agent nodes.
 */

const { createDelegateTool, getSubAgentTypes, SUB_AGENT_TYPES } = require('./delegateTool');
const { executeParallel, createParallelTaskTool, mergeResults } = require('./parallelExecutor');

/**
 * Create all available tools for agent nodes
 * @param {Object} model - LLM model for tools that need it
 * @returns {Object} Map of tool names to tool instances
 */
function createAgentTools(model) {
    return {
        task: createDelegateTool(model),
        // Add more tools here as they're created
    };
}

module.exports = {
    // Tool factory
    createAgentTools,

    // Individual tool exports
    createDelegateTool,
    getSubAgentTypes,
    SUB_AGENT_TYPES,

    // Parallel execution
    executeParallel,
    createParallelTaskTool,
    mergeResults
};
