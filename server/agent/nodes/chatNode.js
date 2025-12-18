/**
 * Chat Node - Conversational Fast-Path
 * 
 * Handles simple greetings and questions without going through full workflow.
 */

const { SystemMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function chatNodeLogic(state, model) {
    const correlationId = state.correlationId;
    logger.debug("Chat node responding", { correlationId });

    const chatPrompt = new SystemMessage(`You are a helpful Excel automation assistant.

TASK: Provide a brief, friendly response to the user's message.

RULES:
- Keep responses concise (1-2 sentences)
- For greetings: Be warm and offer help
- For thanks: Acknowledge and offer further assistance
- For capability questions: Briefly mention Excel automation features

Style: Professional but friendly.`);

    const response = await model.invoke([chatPrompt, ...state.messages]);

    // Validate response
    const content = response?.content || response?.text;
    if (!content) {
        return {
            error: "LLM returned empty response for chat",
            status: "error",
            correlationId
        };
    }

    logger.info("Chat response generated", {
        correlationId,
        responseLength: content.length
    });

    return {
        messages: [response],
        correlationId,
        status: "success"
    };
}

module.exports = safeNode(chatNodeLogic, "chat");
