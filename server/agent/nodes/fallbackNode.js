/**
 * Fallback Node - Error Recovery
 * 
 * Handles errors that occur during graph execution.
 * Provides user-friendly error messages and resets state for recovery.
 */

const { SystemMessage, AIMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function fallbackNodeLogic(state, model) {
    const { correlationId, error } = state;

    logger.info("Fallback node handling error", {
        correlationId,
        error: error?.substring(0, 100)
    });

    // Generate a polite, context-aware apology
    const fallbackPrompt = new SystemMessage(`You are an error recovery assistant.

CONTEXT: A technical error occurred during task execution: "${error}"

TASK: Generate a brief, professional apology and suggest next steps.

RULES:
- Acknowledge the issue without technical jargon
- Suggest the user try rephrasing or simplifying their request
- Keep it concise (2-3 sentences max)
- Be reassuring and helpful

TONE: Professional, empathetic, solution-oriented.`);

    try {
        const response = await model.invoke([fallbackPrompt]);
        const apologyMessage = response?.content || response?.text || `I encountered a technical issue: ${error}. Please try asking again or rephrase your request.`;

        logger.info("Fallback message generated", {
            correlationId,
            messageLength: apologyMessage.length
        });

        return {
            messages: [new AIMessage(apologyMessage)],
            status: "idle",  // Reset status for next request
            error: null,     // Clear error
            correlationId
        };
    } catch (fallbackError) {
        // If even the fallback fails, use a hardcoded message
        logger.error("Fallback node itself failed", {
            correlationId,
            fallbackError: fallbackError.message
        });

        const hardcodedMessage = `I encountered a technical difficulty. I've reset my system. Please try your request again, or try simplifying it if it was complex.`;

        return {
            messages: [new AIMessage(hardcodedMessage)],
            status: "idle",
            error: null,
            correlationId
        };
    }
}

module.exports = safeNode(fallbackNodeLogic, "fallback");
