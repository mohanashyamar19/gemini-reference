/* global Excel, Office */
import Logger from "../../shared/Logger";

const NS = "Runtime"; // Logger namespace

/**
 * Executes a dynamically generated Office.js script.
 * @param {string} script - The javascript code to execute. MUST use 'context' variable.
 * @returns {Promise<string>} - Success message or error details.
 */
export async function executeScript(script) {
    try {
        // 1. Basic validation
        // Enhanced guard: catch null, undefined, non-string, AND empty strings
        if (!script || typeof script !== "string" || script.trim().length === 0) {
            Logger.warn(NS, "Guard triggered - invalid script", {
                scriptValue: JSON.stringify(script),
                type: typeof script
            });
            return {
                success: false,
                error: "EXECUTION_ERROR: Invalid or empty script content. Expected a non-empty string."
            };
        }

        // 2. Basic cleaning: Remove markdown code blocks if present
        let cleanScript = script.replace(/```javascript/g, "").replace(/```/g, "").trim();

        Logger.debug(NS, "Executing sanitized script", {
            originalLength: script.length,
            cleanedLength: cleanScript.length,
            preview: cleanScript.substring(0, 80) + "..."
        });

        // 3. Wrap in Excel.run to ensure context availability
        await Excel.run(async (context) => {
            // Create a dynamic function with 'context', 'Excel' scope.
            const func = new Function("context", "Excel", `
        return (async () => {
          ${cleanScript}
        })();
      `);

            await func(context, Excel);
            await context.sync();
        });

        Logger.info(NS, "Script execution successful");
        return { success: true, output: "Execution Successful" };
    } catch (error) {
        Logger.error(NS, "Script execution failed", {
            name: error.name,
            message: error.message,
            stack: error.stack,
            scriptSnippet: script?.substring(0, 100)
        });
        return {
            success: false,
            error: `EXECUTION_ERROR: [${error.name}] Details: ${error.message}\nStack: ${error.stack}`
        };
    }
}
