/**
 * LLM Factory - Universal Brain Traffic Controller
 * Decides which AI brain to load based on environment variables.
 * 
 * Supported providers:
 * - gemini: Google Gemini (Direct API)
 * - deepseek: DeepSeek (Native SDK with reasoning support)
 * - openrouter: OpenRouter (Unified API for multiple models)
 */

const { ChatGoogleGenerativeAI } = require("@langchain/google-genai");
const { ChatOpenAI } = require("@langchain/openai");
const { ChatDeepSeek } = require("@langchain/deepseek");
const { createNamespaceLogger } = require("../utils/logger");

const logger = createNamespaceLogger("LLMFactory");

class LLMFactory {
    /**
     * Create an LLM model instance based on provider configuration
     * @param {string} provider - The LLM provider ('gemini', 'deepseek', 'openrouter')
     * @param {string} modelName - The model name to use
     * @returns {ChatGoogleGenerativeAI|ChatOpenAI} - LangChain chat model instance
     */
    static createModel(provider, modelName) {
        logger.info("Creating LLM model", { provider, modelName });

        switch (provider) {
            case 'gemini':
                return LLMFactory._createGeminiModel(modelName);

            case 'deepseek':
                return LLMFactory._createDeepSeekModel(modelName);

            case 'openrouter':
                return LLMFactory._createOpenRouterModel(modelName);

            default:
                logger.error("Unknown LLM provider", { provider });
                throw new Error(`Unknown LLM provider: ${provider}. Valid options: gemini, deepseek, openrouter`);
        }
    }

    /**
     * Create Gemini model
     */
    static _createGeminiModel(modelName) {
        if (!process.env.GEMINI_API_KEY) {
            throw new Error("GEMINI_API_KEY is not set in environment variables");
        }

        if (!modelName) {
            throw new Error("LLM_MODEL is not set. Please configure it in Settings.");
        }

        const model = new ChatGoogleGenerativeAI({
            model: modelName,
            maxOutputTokens: 8192,
            apiKey: process.env.GEMINI_API_KEY,
            temperature: 0.1,
        });

        logger.info("Gemini model created", { modelName });
        return model;
    }

    /**
     * Create DeepSeek model (Native SDK with reasoning support)
     */
    static _createDeepSeekModel(modelName) {
        if (!process.env.DEEPSEEK_API_KEY) {
            throw new Error("DEEPSEEK_API_KEY is not set in environment variables");
        }

        if (!modelName) {
            throw new Error("LLM_MODEL is not set. Please configure it in Settings.");
        }

        // Use ChatDeepSeek for native reasoning_content support
        const model = new ChatDeepSeek({
            model: modelName,
            apiKey: process.env.DEEPSEEK_API_KEY,
            temperature: 0.1,
        });

        logger.info("DeepSeek model created", { modelName, supportsReasoning: true });
        return model;
    }

    /**
     * Create OpenRouter model (Unified API)
     */
    static _createOpenRouterModel(modelName) {
        if (!process.env.OPENROUTER_API_KEY) {
            throw new Error("OPENROUTER_API_KEY is not set in environment variables");
        }

        if (!modelName) {
            throw new Error("LLM_MODEL is not set. Please configure it in Settings.");
        }

        const model = new ChatOpenAI({
            modelName: modelName,
            apiKey: process.env.OPENROUTER_API_KEY,
            configuration: {
                baseURL: "https://openrouter.ai/api/v1",
                defaultHeaders: {
                    "HTTP-Referer": process.env.OPENROUTER_REFERER || "https://excel-agent.local",
                    "X-Title": "Excel Agent",
                },
            },
            temperature: 0.1,
            maxTokens: 8192,
        });

        logger.info("OpenRouter model created", { modelName });
        return model;
    }
}

module.exports = { LLMFactory };
