/**
 * Plan Reviser Node
 * 
 * Handles user-edited plans by validating and optionally asking LLM to review.
 */

const { SystemMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function planReviserNodeLogic(state, model) {
    const { correlationId, userEditedPlan } = state;

    logger.info("Revising plan with user edits", {
        correlationId,
        originalSteps: state.plan?.length || 0,
        editedSteps: userEditedPlan?.length || 0
    });

    // Clean and validate user-edited plan
    const revisedPlan = (userEditedPlan || [])
        .map(step => step.trim())
        .filter(step => step.length > 0);

    if (revisedPlan.length === 0) {
        logger.warn("User provided empty plan, using original", { correlationId });
        return {
            plan: state.plan,
            correlationId,
            status: "active"
        };
    }

    // Optional: Send to LLM for technical validation
    const validationPrompt = new SystemMessage(
        `Review this implementation plan for technical accuracy and Office.js feasibility:\n\n${JSON.stringify(revisedPlan, null, 2)}\n\nIf the plan is valid, return the same array. If you find technical issues, return a corrected version.\n\nReturn ONLY a JSON array.`
    );

    try {
        const response = await model.invoke([validationPrompt]);
        const content = response?.content || "[]";
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
        const jsonText = jsonMatch ? jsonMatch[1] : content;

        const validatedPlan = JSON.parse(jsonText.trim());

        logger.info("Plan validated by LLM", {
            correlationId,
            validatedSteps: validatedPlan.length
        });

        return {
            plan: validatedPlan,
            messages: [new SystemMessage(`[PLAN UPDATED] User revised the implementation plan with ${validatedPlan.length} steps.`)],
            correlationId,
            status: "active"
        };
    } catch (error) {
        logger.warn("LLM validation failed, using user edits as-is", {
            correlationId,
            error: error.message
        });

        return {
            plan: revisedPlan,
            messages: [new SystemMessage(`[PLAN UPDATED] User revised the implementation plan with ${revisedPlan.length} steps.`)],
            correlationId,
            status: "active"
        };
    }
}

module.exports = safeNode(planReviserNodeLogic, "reviser");
