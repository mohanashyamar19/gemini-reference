/**
 * Architect Node - Strategic Planner
 * 
 * Analyzes the user request and Excel context, then produces a structured JSON plan.
 * Does NOT write code - only creates the blueprint for HITL approval.
 */

const { SystemMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function architectNodeLogic(state, model) {
    const correlationId = state.correlationId;
    const memoryContext = state.memoryContext || "";

    logger.debug("Architect node planning", { correlationId, hasMemoryContext: !!memoryContext });

    const plannerPrompt = new SystemMessage(`You are a Senior Solutions Architect specializing in Excel Office.js development.

TASK: Analyze the user's request and create a precise implementation plan.
${memoryContext ? `
## RELEVANT PAST TASKS
The following are similar tasks completed previously. Use these as reference:
${memoryContext}
` : ''}
**CRITICAL OUTPUT FORMAT - JSON ARRAY ONLY:**
Return ONLY a JSON array where each element is a single implementation step.

Example:
\`\`\`json
[
    "Load the selected range and retrieve current cell values",
    "Identify cells where value exceeds 50",
    "Apply conditional formatting with red font color to matching cells",
    "Execute context.sync() to apply changes to Excel"
]
\`\`\`

RULES:
- Do NOT write any code in the plan
- Each step should be clear and actionable
- Consider Office.js constraints (sync() placement, 2D arrays, property loading)
- Keep steps concise but complete
- Return ONLY the JSON array, no markdown formatting, no explanation
${memoryContext ? '- Reference patterns from past tasks if applicable' : ''}

Your response should be ONLY the JSON array itself.`);

    const response = await model.invoke([plannerPrompt, ...state.messages]);

    // Extract reasoning content from DeepSeek reasoner (if available)
    const reasoningContent = response?.additional_kwargs?.reasoning_content || null;
    if (reasoningContent) {
        logger.debug("Architect reasoning captured", {
            correlationId,
            reasoningLength: reasoningContent.length
        });
    }

    let plan = [];
    try {
        // Safety check: response content might be undefined
        const content = response?.content || response?.text || "[]";

        // Extract JSON from markdown code blocks if present
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : content;

        plan = JSON.parse(jsonText.trim());

        // Validate it's an array
        if (!Array.isArray(plan)) {
            throw new Error("Plan is not an array");
        }
    } catch (error) {
        logger.error("Failed to parse plan as JSON", { correlationId, error: error.message });
        // Fallback: split by newlines and filter numbered items
        const content = response?.content || "";
        plan = content
            .split('\n')
            .map(line => line.replace(/^\d+\.\s*/, '').trim())
            .filter(line => line.length > 0 && !line.startsWith('#'));
    }

    logger.info("Architect created plan", {
        correlationId,
        stepCount: plan.length,
        plan,
        hasReasoning: !!reasoningContent
    });

    return {
        plan: plan,  // Array of strings
        thinking: reasoningContent,  // DeepSeek reasoning (if available)
        correlationId,
        status: "active"
    };
}

module.exports = safeNode(architectNodeLogic, "architect");
