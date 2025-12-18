const { Annotation } = require("@langchain/langgraph");

/**
 * Agent State Definition for Level 5 Plan-and-Execute Architecture
 * 
 * This state object stores:
 * - messages: Full conversation history
 * - plan: The Architect's implementation plan
 * - code: Generated Office.js code
 * - feedback: QA/Critic feedback
 * - iterations: Safety counter to prevent infinite loops
 */
const AgentState = Annotation.Root({
    // Chat history (system prompts, user requests, AI responses)
    messages: Annotation({
        reducer: (x, y) => x.concat(y),
        default: () => []
    }),

    // The Architect's numbered implementation plan (array of steps)
    plan: Annotation({
        reducer: (x, y) => y,
        default: () => []
    }),

    // The Developer's generated code
    code: Annotation({
        reducer: (x, y) => y,
        default: () => ""
    }),

    // The Critic's feedback on the code
    feedback: Annotation({
        reducer: (x, y) => y,
        default: () => ""
    }),

    // Iteration counter (safety limit)
    iterations: Annotation({
        reducer: (x, y) => y,
        default: () => 0
    }),

    // Optional: Correlation ID for logging
    correlationId: Annotation({
        reducer: (x, y) => y || x,
        default: () => null
    }),

    // Intent classification for router (EXCEL_TASK, CONVERSATIONAL, IRRELEVANT)
    intent: Annotation({
        reducer: (x, y) => y,
        default: () => null
    }),

    // Reason for rejection (used by guardrail node)
    rejectionReason: Annotation({
        reducer: (x, y) => y,
        default: () => null
    }),

    // HITL: User command after plan review (approve, edit, reject)
    userCommand: Annotation({
        reducer: (x, y) => y,
        default: () => null
    }),

    // HITL: User-edited plan (when userCommand is "edit")
    userEditedPlan: Annotation({
        reducer: (x, y) => y,
        default: () => []
    }),

    // DeepSeek Reasoning: Chain-of-thought content from deepseek-reasoner
    thinking: Annotation({
        reducer: (x, y) => y || x,  // Keep most recent thinking
        default: () => null
    }),

    // ERROR TRACKING: Enable graceful error handling and recovery
    error: Annotation({
        reducer: (x, y) => y,  // Replace with latest error
        default: () => null
    }),

    // STATUS TRACKING: Track execution state for error routing
    status: Annotation({
        reducer: (x, y) => y,  // Replace with latest status
        default: () => "idle"  // idle, active, error, success
    }),

    // ===== MEMORY SYSTEM FIELDS =====

    // Relevant memories retrieved from long-term storage
    relevantMemories: Annotation({
        reducer: (x, y) => y,
        default: () => []
    }),

    // User identifier for multi-user memory isolation
    userId: Annotation({
        reducer: (x, y) => y || x,
        default: () => "default"
    }),

    // Formatted memory context for prompt injection
    memoryContext: Annotation({
        reducer: (x, y) => y,
        default: () => ""
    })
});

module.exports = { AgentState };

