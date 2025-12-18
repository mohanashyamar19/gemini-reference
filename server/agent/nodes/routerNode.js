/**
 * Router Node - Intent Classification
 * 
 * Classifies user intent to route to appropriate handler:
 * - EXCEL_TASK → Full Plan-and-Execute workflow
 * - CONVERSATIONAL → Quick chat response
 * - IRRELEVANT → Polite refusal
 */

const { SystemMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function routerNodeLogic(state, model) {
    const correlationId = state.correlationId;
    logger.debug("Router node classifying intent", { correlationId });

    const routerPrompt = new SystemMessage(`You are an intent classifier for an Excel automation agent.

TASK: Classify the user's message into exactly ONE category:
1. EXCEL_TASK - Requests to manipulate Excel (format, analyze, create charts, etc.)
2. CONVERSATIONAL - Greetings, thanks, questions about capabilities
3. IRRELEVANT - Off-topic requests (weather, medical advice, general knowledge, etc.)

RULES:
- Be strict: Only EXCEL_TASK if it involves Excel work
- CONVERSATIONAL includes: "hi", "hello", "thanks", "what can you do?"
- IRRELEVANT includes: anything not related to Excel automation

Examples:
- "Bold the headers" → EXCEL_TASK
- "Hi there!" → CONVERSATIONAL
- "What's the weather?" → IRRELEVANT`);

    const response = await model.invoke([routerPrompt, ...state.messages]);

    // Safety check: response.content might be undefined
    const content = (response?.content || response?.text || "").toLowerCase().trim();

    // Simple keyword-based classification (fallback)
    let intent = "CONVERSATIONAL"; // Default to safe conversational mode
    let rejectionReason = null;

    if (content.includes("conversational")) {
        intent = "CONVERSATIONAL";
    } else if (content.includes("irrelevant")) {
        intent = "IRRELEVANT";
        // Extract rejection reason from response if available
        const match = content.match(/rejection.*?:\s*([^.]+)/);
        rejectionReason = match ? match[1].trim() : "off-topic query";
    } else if (content.includes("excel")) {
        intent = "EXCEL_TASK";
    } else {
        // Unable to classify - default to conversational for safety
        logger.warn("Router unable to classify intent, defaulting to conversational", {
            correlationId,
            rawResponse: content.substring(0, 100)
        });
    }

    logger.info("Router classification complete", {
        correlationId,
        intent,
        hasRejection: !!rejectionReason,
        rawResponse: content.substring(0, 100)
    });

    return {
        intent,
        rejectionReason,
        correlationId,
        status: "active"
    };
}

module.exports = safeNode(routerNodeLogic, "router");
