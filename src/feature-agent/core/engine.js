/**
 * Excel Agent Engine - Core orchestration
 * Handles message processing, code execution, and self-correction loop.
 * [ARCHITECT] Context Fetcher provides Excel visibility. Server handles persona.
 */

import { sendChatRequest } from "../../shared/apiClient";
import { executeScript } from "../executor/runtime";
import { fetchExcelContext } from "./contextFetcher";
import Logger from "../../shared/Logger";

const NS = "Engine"; // Logger namespace

export class ExcelAgent {
    constructor() {
        this.history = [];
    }

    async processMessage(input) {
        // 1. Commit User Input to Memory Immediately
        this.history.push({ role: "user", content: input });
        Logger.info(NS, "User message added to history", { historyLength: this.history.length });

        try {
            // 2. [ARCHITECT] Fetch Excel Context (The "Eyes")
            const excelContext = await fetchExcelContext();
            Logger.debug(NS, "Excel context fetched", { contextLength: excelContext.length });

            // 3. Build request with Excel context only (server handles SYSTEM_PROMPT)
            const requestHistory = [
                { role: "system", content: excelContext },
                ...this.history
            ];

            // 4. Call the Server (LangChain + Tools)
            let response = await sendChatRequest(requestHistory);

            // 5. Validate response is a string before processing
            if (typeof response !== "string") {
                Logger.warn(NS, "Response is not a string, converting", { type: typeof response });
                response = String(response || "");
            }

            // 6. Commit Agent Response
            this.history.push({ role: "assistant", content: response });
            Logger.info(NS, "Agent response received", { responseLength: response?.length });

            // 7. Code Execution Loop (The "Self-Correction" Cycle)
            let attempts = 0;
            const MAX_RETRIES = 7; // Increased from 3 for better success rate

            while (attempts < MAX_RETRIES) {
                // Match code block - handle both \n and \r\n line endings
                const codeMatch = response.match(/```javascript\s*\r?\n([\s\S]*?)```/);

                Logger.debug(NS, "Code block detection", {
                    found: !!codeMatch,
                    responsePreview: response.substring(0, 200)
                });

                if (!codeMatch || !codeMatch[1]) {
                    Logger.debug(NS, "No code block found, returning response");
                    break; // No code? We are done.
                }

                const code = codeMatch[1].trim();
                Logger.info(NS, `Executing Code (Attempt ${attempts + 1})`, {
                    codeLength: code.length,
                    preview: code.substring(0, 80) + "..."
                });

                // Execute
                const result = await executeScript(code);

                // 8. Handle Execution Result
                if (result.success) {
                    // Success! Tell the Agent it worked so it remembers.
                    this.history.push({
                        role: "user",
                        content: `[System] Execution Successful. Output: ${result.output}`
                    });
                    Logger.info(NS, "Execution successful");
                    return response + "\n\n✅ Task Completed.";
                } else {
                    // Failure: Feed the error back to the Agent with targeted fix instructions
                    Logger.warn(NS, `Execution Failed (Attempt ${attempts + 1})`, {
                        error: result.error || result.output
                    });

                    // Parse error and provide targeted feedback
                    const errorAnalysis = this.parseRuntimeError(result.error || result.output, code);

                    this.history.push({
                        role: "user",
                        content: `[EXECUTION ERROR - Attempt ${attempts + 1}/${MAX_RETRIES}]
Type: ${errorAnalysis.type}
Problem: ${errorAnalysis.message}

FIX REQUIRED: ${errorAnalysis.suggestedFix}

⚠️ IMPORTANT: DO NOT regenerate the entire code from scratch.
ONLY fix the specific issue mentioned above. Keep all working parts of the code intact.`
                    });

                    // Re-fetch context and ask for the fix
                    const freshContext = await fetchExcelContext();
                    const retryHistory = [
                        { role: "system", content: freshContext },
                        ...this.history
                    ];
                    response = await sendChatRequest(retryHistory);

                    if (typeof response !== "string") {
                        response = String(response || "");
                    }

                    this.history.push({ role: "assistant", content: response });
                    attempts++;
                }
            }

            if (attempts >= MAX_RETRIES) {
                Logger.error(NS, "Max retries exhausted");
                this.history.push({
                    role: "user",
                    content: "[System] Maximum retry attempts reached. Please simplify the approach."
                });
            }

            return response;

        } catch (error) {
            Logger.error(NS, "Critical Agent Error", {
                error: error.message,
                stack: error.stack
            });

            // [CRITICAL FIX] Save the error to history so context isn't lost
            this.history.push({
                role: "user",
                content: `[System Error] The previous request crashed: ${error.message} \n\nPlease acknowledge this error and suggest a new plan or a simpler approach.`
            });

            return `I encountered a critical internal error, but I have saved the context.\nError: ${error.message}`;
        }
    }

    /**
     * Parse runtime errors and provide targeted fix suggestions
     */
    parseRuntimeError(errorMessage, code) {
        const patterns = [
            {
                match: /Cannot read properties of undefined \(reading '(\w+)'\)/,
                type: 'MISSING_PROPERTY_LOAD',
                extract: (match) => match[1],
                suggest: (prop) => `The property '${prop}' was accessed before loading. Add 'range.load("${prop}")' and 'await context.sync()' BEFORE trying to read ${prop}.`
            },
            {
                match: /\.clear is not a function/,
                type: 'WRONG_METHOD_NAME',
                extract: () => 'clear',
                suggest: () => 'The method should be clearAll(), not clear(). Change conditionalFormats.clear() to conditionalFormats.clearAll().'
            },
            {
                match: /property '(\w+)' is not available/i,
                type: 'PROPERTY_NOT_LOADED',
                extract: (match) => match[1],
                suggest: (prop) => `You must call .load("${prop}") and await context.sync() BEFORE reading the ${prop} property.`
            },
            {
                match: /context\.sync.*loop/i,
                type: 'SYNC_IN_LOOP',
                extract: () => null,
                suggest: () => 'NEVER call context.sync() inside a for/forEach/map loop. Move it outside the loop - accumulate operations inside, sync once after.'
            },
            {
                match: /Invalid argument.*values.*1D array/i,
                type: '1D_ARRAY_ERROR',
                extract: () => null,
                suggest: () => 'range.values requires a 2D array. Wrap your 1D array: Instead of [1,2,3] use [[1],[2],[3]] for vertical or [[1,2,3]] for horizontal.'
            },
            {
                match: /RichApi\.Error/,
                type: 'OFFICE_API_ERROR',
                extract: () => null,
                suggest: () => 'This is an Office.js API error. Check that all properties are loaded with .load() before accessing them, and ensure context.sync() is called appropriately.'
            }
        ];

        // Try to match error against known patterns
        for (const pattern of patterns) {
            const match = errorMessage.match(pattern.match);
            if (match) {
                const extracted = pattern.extract(match);
                return {
                    type: pattern.type,
                    message: errorMessage,
                    suggestedFix: pattern.suggest(extracted),
                    pattern: pattern.match.toString()
                };
            }
        }

        // Generic fallback
        return {
            type: 'UNKNOWN_ERROR',
            message: errorMessage,
            suggestedFix: 'Review the error message carefully and fix the specific issue. Common problems: missing .load() calls, sync() in loops, or wrong method names.',
            pattern: null
        };
    }

    getHistory() {
        return this.history;
    }

    clearHistory() {
        this.history = [];
        Logger.info(NS, "History cleared");
    }
}
