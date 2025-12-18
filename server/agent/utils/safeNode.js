/**
 * Safe Node Execution Wrapper
 * 
 * Higher-order function that wraps LangGraph node functions with
 * standardized error handling to prevent graph crashes and enable
 * graceful error recovery.
 * 
 * @module safeNode
 */

const { createNamespaceLogger } = require("../../utils/logger");
const logger = createNamespaceLogger("SafeNode");

/**
 * Wraps a node function with standardized error handling.
 * 
 * @param {Function} nodeFn - The original node function: (state, model) => PartialState
 * @param {string} nodeName - Name of the node for logging purposes
 * @returns {Function} - The wrapped function ready for LangGraph
 * 
 * @example
 * async function architectNodeLogic(state, model) { ... }
 * export const architectNode = safeNode(architectNodeLogic, "architect");
 */
function safeNode(nodeFn, nodeName = "unknown") {
    return async (state, model) => {
        const correlationId = state.correlationId || "unknown";

        try {
            logger.debug(`Executing node: ${nodeName}`, { correlationId });

            // Execute the actual node logic
            const result = await nodeFn(state, model);

            logger.debug(`Node ${nodeName} completed successfully`, {
                correlationId,
                hasError: !!result.error
            });

            // If the node itself returned an error state, propagate it
            if (result.error) {
                return {
                    ...result,
                    status: "error"
                };
            }

            return result;

        } catch (err) {
            // Catch any uncaught errors from the node execution
            logger.error(`Node ${nodeName} threw an error`, {
                correlationId,
                error: err.message,
                stack: err.stack
            });

            // Return standardized error state
            return {
                error: err.message || "Unknown error occurred in node execution",
                status: "error",
                correlationId,
                // Optionally append a system message explaining the failure
                messages: [{
                    role: "system",
                    content: `[ERROR] Node '${nodeName}' failed: ${err.message}`
                }]
            };
        }
    };
}

module.exports = { safeNode };
