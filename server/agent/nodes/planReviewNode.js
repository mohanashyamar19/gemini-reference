/**
 * Plan Review Node - HITL Interruption Point
 * 
 * Pauses execution after plan generation and waits for user approval.
 * Uses LangGraph interruption to enable resume on user command.
 */

const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function planReviewNodeLogic(state) {
    const { correlationId, plan } = state;

    logger.info("Plan review: awaiting user decision", {
        correlationId,
        planSteps: plan?.length || 0
    });

    // Return state unchanged - LangGraph will handle the interruption
    // The graph will pause here if configured with interruptBefore
    return {
        correlationId,
        plan: plan,
        status: "active"  // Waiting for user input
    };
}

module.exports = safeNode(planReviewNodeLogic, "planReview");
