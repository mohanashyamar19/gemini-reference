import { sendGenerateRequest } from "./apiClient";

/**
 * Simple wrapper for one-off LLM tasks (Formula Functions).
 * Now uses the backend API instead of direct Gemini calls.
 */
export class AiService {
    /**
     * Run a prompt and get text back.
     * @param {string} prompt 
     */
    async generateText(prompt) {
        try {
            return await sendGenerateRequest(prompt);
        } catch (e) {
            console.error("AI Generation Error", e);
            return "Error: " + e.message;
        }
    }
}

export const aiService = new AiService();
