/**
 * Save Memory Node - Task Result Persistence + Training
 * 
 * Saves successful task completions to long-term memory for future reference
 * AND records to training service for learning patterns.
 * Runs AFTER critic approves the code.
 * 
 * Enables cross-session learning - agent can recall past similar tasks.
 */

const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");
const { getMemoryService } = require("../../services/memoryService");
const { getTrainingService } = require("../../services/trainingService");

const logger = createNamespaceLogger("Nodes");


/**
 * Extract the user's original request from messages
 */
function extractUserRequest(messages) {
    // Find the last user message that's not just an approval
    const userMessages = messages.filter(m => {
        const isUser = m.role === "user" || m.constructor?.name === "HumanMessage";
        const content = m.content || "";
        // Filter out HITL commands
        const isNotCommand = !["approve", "reject", "edit"].includes(content.toLowerCase().trim());
        return isUser && isNotCommand && content.length > 5;
    });

    if (userMessages.length === 0) {
        return "Unknown task";
    }

    // Get the original request (usually the first meaningful user message)
    const firstRequest = userMessages[0]?.content || "";

    // Truncate if too long
    return firstRequest.length > 500 ? firstRequest.substring(0, 500) + "..." : firstRequest;
}

/**
 * Extract code summary for storage
 */
function extractCodeSummary(code) {
    if (!code) return "";

    // Get first 500 chars of code for summary
    const cleanCode = code.replace(/```javascript|```/g, "").trim();
    return cleanCode.length > 500 ? cleanCode.substring(0, 500) + "..." : cleanCode;
}

async function saveMemoryNodeLogic(state) {
    const { messages, code, plan, correlationId, userId = "default", feedback } = state;

    // Only save if the code was approved
    if (feedback !== "APPROVED") {
        logger.debug("Skipping memory save - task not approved", { correlationId, feedback });
        return {
            correlationId,
            status: "active"
        };
    }

    try {
        const memoryService = getMemoryService();
        await memoryService.initialize();

        // Extract task description from user messages
        const taskDescription = extractUserRequest(messages);
        const codeSummary = extractCodeSummary(code);

        // Save to long-term memory
        await memoryService.saveTaskResult({
            taskDescription,
            output: codeSummary,
            score: 0.9, // Approved tasks get high score
            metadata: {
                plan: plan || [],
                codeLength: code?.length || 0,
                timestamp: new Date().toISOString()
            },
            userId,
            threadId: correlationId || "",
            agentRole: "developer"
        });

        logger.info("Saved task to long-term memory", {
            correlationId,
            taskDescription: taskDescription.substring(0, 50) + "...",
            codeLength: code?.length || 0
        });

        // Also record to training service for pattern learning
        try {
            const trainingService = getTrainingService();
            await trainingService.recordSuccess({
                taskDescription,
                output: codeSummary,
                userId,
                agentRole: "developer",
                metadata: {
                    plan: plan || [],
                    codeLength: code?.length || 0,
                    correlationId
                }
            });
            logger.debug("Recorded success to training service", { correlationId });
        } catch (trainingError) {
            // Training is non-critical
            logger.debug("Training record skipped", {
                correlationId,
                reason: trainingError.message
            });
        }

    } catch (error) {
        // Memory save is non-critical - log and continue
        logger.warn("Failed to save task to memory (non-critical)", {
            correlationId,
            error: error.message
        });
    }

    return {
        correlationId,
        status: "active"
    };
}

module.exports = safeNode(saveMemoryNodeLogic, "saveMemory");
