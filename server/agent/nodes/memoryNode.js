/**
 * Memory Node - Context Window Management + Memory & Knowledge Retrieval
 * 
 * Manages context window by pruning stale Excel contexts AND
 * retrieves relevant memories and knowledge for context injection.
 * 
 * Implements CrewAI-inspired memory pattern with:
 * - Short-term: Current session context (vector search)
 * - Long-term: Cross-session task history (SQLite)
 * - Entity: Excel-specific entities (sheets, ranges, formulas)
 * - Knowledge: RAG-based document retrieval (NEW)
 * 
 * RUNS FIRST - before any LLM processing.
 */

const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");
const { manageContext, getContextStats } = require("../utils/contextManager");
const { getMemoryService } = require("../../services/memoryService");
const { getKnowledge } = require("../../knowledge");

const logger = createNamespaceLogger("Nodes");


async function memoryNodeLogic(state) {
    const { messages, correlationId, userId = "default" } = state;

    // Validate input
    if (!messages || messages.length === 0) {
        logger.debug("Memory node: no messages to manage", { correlationId });
        return {
            messages: [],
            correlationId,
            status: "active"
        };
    }

    // Get current stats
    const statsBefore = getContextStats(messages);

    logger.debug("Memory node: managing context", {
        correlationId,
        ...statsBefore
    });

    // Apply snapshot strategy for context pruning
    const cleanedMessages = manageContext(messages, {
        maxMessages: 20,          // Safety limit
        maxContextAge: 1,         // Keep only latest Excel context
        maxConversationTurns: 10, // Keep recent conversation
        correlationId
    });

    const statsAfter = getContextStats(cleanedMessages);

    // Only log if we actually pruned something
    if (statsBefore.total !== statsAfter.total) {
        logger.info("Context pruned", {
            correlationId,
            reduction: `${statsBefore.total} → ${statsAfter.total} messages`,
            tokenSavings: `${statsBefore.estimatedTokens - statsAfter.estimatedTokens} tokens`
        });
    }

    // ===== MEMORY RETRIEVAL (NEW) =====
    let relevantMemories = [];
    let memoryContext = "";

    try {
        // Extract user query from messages
        const userMessages = cleanedMessages.filter(m =>
            m.role === "user" || (m.constructor?.name === "HumanMessage")
        );
        const lastUserMessage = userMessages[userMessages.length - 1];
        const query = lastUserMessage?.content || "";

        if (query && query.length > 10) {
            const memoryService = getMemoryService();

            // Initialize memory service on first use
            await memoryService.initialize();

            // Retrieve relevant context from all memory stores
            const context = await memoryService.getRelevantContext(query, userId);

            if (context.hasMemories) {
                relevantMemories = [
                    ...context.longTerm.map(m => ({ type: 'long_term', ...m })),
                    ...context.shortTerm.map(m => ({ type: 'short_term', ...m }))
                ];

                // Format for prompt injection
                memoryContext = memoryService.formatForPrompt(context);

                logger.info("Retrieved relevant memories", {
                    correlationId,
                    longTermCount: context.longTerm.length,
                    shortTermCount: context.shortTerm.length,
                    entityTypes: Object.keys(context.entities).filter(k => context.entities[k]?.length > 0)
                });
            }

            // ===== KNOWLEDGE RETRIEVAL (RAG) =====
            try {
                const knowledge = getKnowledge();
                const knowledgeResults = await knowledge.query(query, 3, 0.5);

                if (knowledgeResults && knowledgeResults.length > 0) {
                    const knowledgeContext = knowledge.formatForPrompt(knowledgeResults);
                    memoryContext = memoryContext
                        ? `${memoryContext}\n\n${knowledgeContext}`
                        : knowledgeContext;

                    logger.info("Retrieved knowledge context", {
                        correlationId,
                        knowledgeCount: knowledgeResults.length
                    });
                }
            } catch (knowledgeError) {
                // Knowledge retrieval is non-critical
                logger.debug("Knowledge retrieval skipped", {
                    correlationId,
                    reason: knowledgeError.message
                });
            }

            // Save current query to short-term memory for session continuity
            await memoryService.saveShortTerm(
                `User asked: ${query}`,
                { correlationId, timestamp: new Date().toISOString() }
            );
        }
    } catch (error) {
        // Memory retrieval is non-critical - log and continue
        logger.warn("Memory retrieval failed (non-critical)", {
            correlationId,
            error: error.message
        });
    }

    return {
        messages: cleanedMessages,
        correlationId,
        status: "active",
        relevantMemories,
        memoryContext,
        userId
    };
}

module.exports = safeNode(memoryNodeLogic, "memory");

