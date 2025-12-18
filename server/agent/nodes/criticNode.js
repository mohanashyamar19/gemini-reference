/**
 * Critic Node - QA Engineer
 * 
 * Reviews the generated code for fatal Office.js errors.
 * Returns approval status and feedback.
 */

const { SystemMessage, HumanMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function criticNodeLogic(state, model) {
    const { code, iterations, correlationId } = state;

    logger.debug("Critic node reviewing", { correlationId, iteration: iterations });

    const criticPrompt = new SystemMessage(`You are a QA Engineer specializing in Office.js code review.

FATAL ERROR CHECKLIST:
1. [SYNC-LOOP]: Is 'await context.sync()' called inside a 'for', 'forEach', or 'map' loop? (FATAL)
2. [1D-ARRAY]: Is a 1D array assigned to 'range.values'? (FATAL - Must be 2D '[[val]]')
3. [WRAPPER]: Does the code start with 'Excel.run'? (SHOULD NOT - we inject that wrapper)
4. [MISSING-LOAD]: Are properties accessed without calling .load() first?

Respond with strictly valid JSON:
{
  "approved": true/false,
  "feedback": "Concise description of the error, or 'LGTM' if approved."
}`);

    const message = new HumanMessage(`CODE TO REVIEW:\n${code}`);
    const response = await model.invoke([criticPrompt, message]);

    let result;
    try {
        // Safety check: response.content might be undefined
        const content = response?.content || response?.text || "";
        const cleanJson = content.replace(/```json|```/g, "").trim();
        result = JSON.parse(cleanJson);

        logger.info("Critic assessment", {
            correlationId,
            iteration: iterations,
            approved: result.approved,
            feedback: result.feedback
        });
    } catch (e) {
        logger.warn("Critic JSON parse failed, defaulting to rejection for safety", {
            correlationId,
            iteration: iterations,
            error: e.message
        });
        result = {
            approved: false,
            feedback: "Unable to review code due to parsing error. Please retry or manually review the code."
        };
    }

    return {
        feedback: result.approved ? "APPROVED" : result.feedback,
        correlationId,
        status: result.approved ? "success" : "active"
    };
}

module.exports = safeNode(criticNodeLogic, "critic");
