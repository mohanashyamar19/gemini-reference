/**
 * Guardrail Node - Off-Topic Refusal (Using Guardrails AI)
 * 
 * Validates input through Guardrails AI server and provides
 * contextual, polite refusals for irrelevant or harmful queries.
 */

const { SystemMessage, AIMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");
const guardrailsClient = require("../../services/guardrailsClient");

const logger = createNamespaceLogger("Nodes");

async function guardrailNodeLogic(state, model) {
    const correlationId = state.correlationId;
    const topic = state.rejectionReason || "that topic";
    const userInput = state.messages?.[state.messages.length - 1]?.content || "";

    logger.debug("Guardrail node checking", { correlationId, topic });

    // Validate input through Guardrails AI
    let validationResult = { valid: true };
    try {
        validationResult = await guardrailsClient.validateInput(userInput, 'excel-assistant');

        if (!validationResult.valid) {
            logger.info("Content flagged by Guardrails AI", {
                correlationId,
                errors: validationResult.errors,
                fallback: validationResult.fallback || false
            });
        }
    } catch (error) {
        logger.warn("Guardrails validation skipped", { correlationId, error: error.message });
    }

    // Generate refusal message
    const guardrailPrompt = new SystemMessage(`You are an Excel automation assistant's refusal handler.

CONTEXT: The user asked about "${topic}", which is outside your scope.
${!validationResult.valid ? `\nADDITIONAL ISSUE: ${validationResult.errors}` : ''}

TASK: Generate a polite, professional refusal that:
1. Acknowledges their question
2. Clarifies you're specialized in Excel automation
3. Optionally suggests they use a general AI assistant for their query

TONE: Friendly but firm. Keep it brief (2-3 sentences max).`);

    const response = await model.invoke([guardrailPrompt, ...state.messages]);
    const refusalMessage = response?.content || response?.text ||
        `I'm specialized in Excel automation and Office.js development. For questions about ${topic}, I'd recommend using a general-purpose AI assistant.`;

    logger.info("Guardrail refusal generated", {
        correlationId,
        topic,
        validatedByGuardrails: !validationResult.fallback
    });

    return {
        messages: [new AIMessage(refusalMessage)],
        correlationId,
        status: "success"
    };
}

module.exports = safeNode(guardrailNodeLogic, "guardrail");
