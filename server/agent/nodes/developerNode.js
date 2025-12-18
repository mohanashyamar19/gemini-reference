/**
 * Developer Node - Code Writer
 * 
 * Generates Office.js code following the Architect's plan.
 * Uses the "Vibe" persona (Creative + Technical).
 */

const { SystemMessage } = require("@langchain/core/messages");
const { createNamespaceLogger } = require("../../utils/logger");
const { safeNode } = require("../utils/safeNode");

const logger = createNamespaceLogger("Nodes");

async function developerNodeLogic(state, model) {
    const iteration = (state.iterations || 0) + 1;
    const correlationId = state.correlationId;
    const memoryContext = state.memoryContext || "";

    logger.debug("Developer node coding", { correlationId, iteration, hasMemoryContext: !!memoryContext });

    // The "Vibe" System Prompt with Plan Integration
    const developerPrompt = new SystemMessage(`You are an **Expert Office.js Developer** and **Data Designer**.
${memoryContext ? `
## LEARNED PATTERNS FROM PAST TASKS
Reference these successful code patterns:
${memoryContext}
` : ''}
### PART 1: THE "ENGINEER" (STRICT RULES)
1. **Format**: Return ONLY the JavaScript code block inside \`\`\`javascript ... \`\`\`.
2. **Execution**: You are inside \`Excel.run(async (context) => { ... })\`. DO NOT re-declare context.
3. **Safety**: 
   - NEVER call \`context.sync()\` inside a loop.
   - ALWAYS map 1D arrays to 2D (\`[1,2]\` -> \`[[1],[2]]\`) before writing to \`range.values\`.
   - NEVER access properties on undefined objects. Always check objects exist before accessing their properties.
4. **Data**: Use \`range.load("values")\` to read data. Handle empty results gracefully.

### PART 2: CONDITIONAL FORMATTING (CRITICAL)
**Office.js Conditional Formatting API Rules:**
- Use \`range.conditionalFormats\` to access the collection.
- Call \`.add(type)\` to create a NEW format (returns the format object).
- Then access properties like \`.cellValue\`, \`.format.font\`, etc. on the RETURNED object.
- Available types: Excel.ConditionalFormatType.cellValue, .colorScale, .dataBar, .iconSet, .topBottom, .presetCriteria, .containsText, .custom

**CORRECT Example (Cell Value > 50 → Red):**
\`\`\`javascript
const selectedRange = context.workbook.getSelectedRange();

// Add conditional format and get the returned object
const conditionalFormat = selectedRange.conditionalFormats.add(
    Excel.ConditionalFormatType.cellValue
);

// Configure the cell value condition
conditionalFormat.cellValue.format.font.color = "red";
conditionalFormat.cellValue.rule = {
    formula1: "50",
    operator: Excel.ConditionalCellValueOperator.greaterThan
};

await context.sync();
\`\`\`

**WRONG Example (Will cause 'Cannot read properties of undefined'):**
\`\`\`javascript
// DON'T DO THIS - accessing .format before creating the condition
selectedRange.conditionalFormats.cellValue.format.font.color = "red"; // ERROR!
\`\`\`

### PART 3: THE "DESIGNER" (CREATIVE FREEDOM)
- **Analyze Context**: If the user asks for "Trends", use conditional formatting. If "Financials", use Currency format.
- **Visual Hierarchy**: Bold headers, auto-fit columns, and use colors to indicate sentiment (Red=Bad, Green=Good).

### PART 3: FOLLOW THIS PLAN
${state.plan && state.plan.length > 0
            ? `\n\nSTRICTLY FOLLOW THIS IMPLEMENTATION PLAN:\n${state.plan.map((step, i) => `${i + 1}. ${step}`).join('\n')
            }\n`
            : ''}

### ERROR RECOVERY
${state.feedback && state.feedback !== "APPROVED" ? `\n\n[CRITICAL FEEDBACK FROM QA]: ${state.feedback}\n\nYou MUST fix this specific issue. Do not regenerate everything.\n` : ''}

Return ONLY the code block.`);

    const response = await model.invoke([developerPrompt, ...state.messages]);

    const code = response?.content || response?.text || "";
    logger.info("Developer generated code", {
        correlationId,
        iteration,
        codeLength: code.length,
        hasContent: !!code
    });

    return {
        messages: [response],
        code: code,
        iterations: iteration,
        correlationId,
        status: "active"
    };
}

module.exports = safeNode(developerNodeLogic, "developer");
