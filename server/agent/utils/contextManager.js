/**
 * Context Window Management Utility
 * 
 * Implements the "Snapshot Strategy" to prevent context window overflow
 * in data-heavy agent conversations. Aggressively prunes Excel context
 * payloads to keep only the most recent snapshot.
 * 
 * @module contextManager
 */

const { createNamespaceLogger } = require("../../utils/logger");
const logger = createNamespaceLogger("ContextManager");

/**
 * Detects if a message is an Excel context payload
 * @param {Object} message - Message object with role and content
 * @returns {boolean}
 */
function isExcelContext(message) {
    if (!message || message.role !== "system") return false;

    const content = message.content || "";

    // Excel context markers from contextFetcher.js
    const hasContextMarker = content.includes("[CURRENT EXCEL CONTEXT]") ||
        content.includes("[Excel Context Begin]");

    // Large payload threshold (10k+ chars ≈ 2.5k tokens)
    const isLargePayload = content.length > 10000;

    return hasContextMarker && isLargePayload;
}

/**
 * Rough token estimation (4 chars ≈ 1 token)
 * @param {Array} messages - Array of message objects
 * @returns {number} Estimated token count
 */
function estimateTokens(messages) {
    const totalChars = messages.reduce((sum, msg) =>
        sum + (msg.content?.length || 0), 0
    );
    return Math.ceil(totalChars / 4);
}

/**
 * Identifies system prompt messages (non-context)
 * @param {Object} message - Message object
 * @returns {boolean}
 */
function isSystemPrompt(message) {
    if (message.role !== "system") return false;

    // System prompts are usually shorter and don't contain Excel data
    const content = message.content || "";
    return content.length < 5000 && !isExcelContext(message);
}

/**
 * Main context management function - implements snapshot strategy
 * 
 * @param {Array} messages - Original message history
 * @param {Object} options - Configuration options
 * @returns {Array} Pruned message history
 */
function manageContext(messages, options = {}) {
    const {
        maxMessages = 20,           // Maximum total messages
        maxContextAge = 1,          // Keep only N most recent contexts
        maxConversationTurns = 10,  // Keep last N user/assistant pairs
        correlationId = "unknown"
    } = options;

    if (!Array.isArray(messages) || messages.length === 0) {
        return messages;
    }

    logger.debug("Starting context management", {
        correlationId,
        messageCount: messages.length,
        estimatedTokens: estimateTokens(messages)
    });

    // Step 1: Find all Excel context messages
    const excelContextIndices = [];
    messages.forEach((msg, idx) => {
        if (isExcelContext(msg)) {
            excelContextIndices.push(idx);
        }
    });

    logger.debug("Detected Excel contexts", {
        correlationId,
        contextCount: excelContextIndices.length
    });

    // Step 2: Keep only the LAST Excel context (snapshot strategy)
    let cleanedMessages = [...messages];

    if (excelContextIndices.length > maxContextAge) {
        const latestIndex = excelContextIndices[excelContextIndices.length - 1];
        const toRemove = excelContextIndices.slice(0, -maxContextAge);

        // Remove from end to start to preserve indices
        for (let i = toRemove.length - 1; i >= 0; i--) {
            logger.debug("Removing stale Excel context", {
                correlationId,
                index: toRemove[i],
                size: cleanedMessages[toRemove[i]].content.length
            });
            cleanedMessages.splice(toRemove[i], 1);
        }
    }

    // Step 3: Trim conversation history if exceeds max
    if (cleanedMessages.length > maxMessages) {
        logger.debug("Trimming conversation history", {
            correlationId,
            currentCount: cleanedMessages.length,
            maxAllowed: maxMessages
        });

        // Separate message types
        const systemPrompts = [];
        const excelContexts = [];
        const conversationMessages = [];

        cleanedMessages.forEach(msg => {
            if (isExcelContext(msg)) {
                excelContexts.push(msg);
            } else if (isSystemPrompt(msg)) {
                systemPrompts.push(msg);
            } else {
                conversationMessages.push(msg);
            }
        });

        // Keep: System prompts + Latest Excel context + Recent conversation
        const recentConversation = conversationMessages.slice(-maxConversationTurns);

        cleanedMessages = [
            ...systemPrompts,
            ...excelContexts,  // Already pruned to latest in Step 2
            ...recentConversation
        ];
    }

    // Calculate savings
    const tokensBefore = estimateTokens(messages);
    const tokensAfter = estimateTokens(cleanedMessages);
    const tokensSaved = tokensBefore - tokensAfter;
    const savingsPercent = messages.length > 0
        ? Math.round((tokensSaved / tokensBefore) * 100)
        : 0;

    logger.info("Context management complete", {
        correlationId,
        messagesBefore: messages.length,
        messagesAfter: cleanedMessages.length,
        tokensBefore,
        tokensAfter,
        tokensSaved,
        savingsPercent: `${savingsPercent}%`
    });

    return cleanedMessages;
}

/**
 * Get statistics about current context
 * @param {Array} messages - Message history
 * @returns {Object} Context statistics
 */
function getContextStats(messages) {
    const excelContextCount = messages.filter(isExcelContext).length;
    const conversationCount = messages.filter(m =>
        m.role === "user" || m.role === "assistant"
    ).length;
    const systemPromptCount = messages.filter(isSystemPrompt).length;

    return {
        total: messages.length,
        excelContexts: excelContextCount,
        conversation: conversationCount,
        systemPrompts: systemPromptCount,
        estimatedTokens: estimateTokens(messages)
    };
}

module.exports = {
    manageContext,
    isExcelContext,
    estimateTokens,
    getContextStats
};
