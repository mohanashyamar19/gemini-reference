/**
 * NLP Custom Functions for Excel
 * Layer 2: Fast AI-powered text processing functions.
 * Usage: =AI.EXTRACT(A1, "email"), =AI.CLASSIFY(B1, "Positive,Negative"), =AI.ASK("question")
 */

/* global CustomFunctions */
import { generateText } from "../shared/apiClient";

/**
 * EXTRACTS specific entities (Email, Name, Date, Phone) from text.
 * @customfunction AI.EXTRACT
 * @param {string} text The text to search.
 * @param {string} entity The item to find (e.g., "email", "phone", "date", "name").
 * @returns {Promise<string>} The extracted value.
 */
export async function extract(text, entity) {
    if (!text || !entity) return "";

    const prompt = `Extract the first ${entity} from this text. Return ONLY the value, nothing else. If not found, return empty string.\n\nText: "${text}"`;

    try {
        return await generateText(prompt);
    } catch (error) {
        console.error("AI.EXTRACT error:", error);
        return "#ERROR!";
    }
}

/**
 * CLASSIFIES text into a specific category.
 * @customfunction AI.CLASSIFY
 * @param {string} text The text to classify.
 * @param {string} categories Comma-separated categories (e.g., "Positive, Negative, Neutral").
 * @returns {Promise<string>} The matching category.
 */
export async function classify(text, categories) {
    if (!text || !categories) return "";

    const prompt = `Classify this text into one of these categories: [${categories}]\n\nText: "${text}"\n\nReturn ONLY the category name, nothing else.`;

    try {
        return await generateText(prompt);
    } catch (error) {
        console.error("AI.CLASSIFY error:", error);
        return "#ERROR!";
    }
}

/**
 * GENERATES content based on a prompt.
 * @customfunction AI.ASK
 * @param {string} question The question or instruction.
 * @returns {Promise<string>} The AI response.
 */
export async function ask(question) {
    if (!question) return "";

    try {
        return await generateText(question);
    } catch (error) {
        console.error("AI.ASK error:", error);
        return "#ERROR!";
    }
}

/**
 * SUMMARIZES text into a brief summary.
 * @customfunction AI.SUMMARIZE
 * @param {string} text The text to summarize.
 * @param {number} [maxWords] Optional maximum words (default: 50).
 * @returns {Promise<string>} The summary.
 */
export async function summarize(text, maxWords = 50) {
    if (!text) return "";

    const prompt = `Summarize this text in ${maxWords} words or less:\n\n"${text}"`;

    try {
        return await generateText(prompt);
    } catch (error) {
        console.error("AI.SUMMARIZE error:", error);
        return "#ERROR!";
    }
}

/**
 * TRANSLATES text to another language.
 * @customfunction AI.TRANSLATE
 * @param {string} text The text to translate.
 * @param {string} targetLanguage The target language (e.g., "Spanish", "French").
 * @returns {Promise<string>} The translated text.
 */
export async function translate(text, targetLanguage) {
    if (!text || !targetLanguage) return "";

    const prompt = `Translate this text to ${targetLanguage}. Return ONLY the translation:\n\n"${text}"`;

    try {
        return await generateText(prompt);
    } catch (error) {
        console.error("AI.TRANSLATE error:", error);
        return "#ERROR!";
    }
}

// Associate functions for Excel Runtime
if (typeof CustomFunctions !== "undefined") {
    CustomFunctions.associate("AI.EXTRACT", extract);
    CustomFunctions.associate("AI.CLASSIFY", classify);
    CustomFunctions.associate("AI.ASK", ask);
    CustomFunctions.associate("AI.SUMMARIZE", summarize);
    CustomFunctions.associate("AI.TRANSLATE", translate);
}
