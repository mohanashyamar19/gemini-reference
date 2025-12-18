/**
 * Task Definitions - Excel AI Agent Tasks
 * 
 * Defines all agent tasks with descriptions, help texts, and recommendations.
 * Used by Settings UI to help users choose appropriate models.
 * 
 * @module config/taskDefinitions
 */

/**
 * Task definitions with Excel-specific context
 */
const TASK_DEFINITIONS = {
    router: {
        id: 'router',
        name: 'Router',
        icon: '🧭',
        description: 'Analyzes your request to determine if you need Excel code or just a conversation.',
        helpText: 'Handles the first step - understanding what you want. Uses simple pattern matching, so a fast/cheap model works great here.',
        recommendation: 'fast',
        recommendationText: 'Use a fast model (quick decisions, low cost)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.0-flash-exp'
    },

    architect: {
        id: 'architect',
        name: 'Architect',
        icon: '🏗️',
        description: 'Creates step-by-step plans for complex Excel operations before writing code.',
        helpText: 'Plans how to format cells, apply formulas, create charts, etc. Complex tasks like "highlight sales above average with conditional formatting" need strong reasoning.',
        recommendation: 'strong',
        recommendationText: 'Use a strong model (better planning, complex reasoning)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.5-pro'
    },

    developer: {
        id: 'developer',
        name: 'Developer',
        icon: '💻',
        description: 'Writes the actual Office.js code that runs in Excel.',
        helpText: 'Generates JavaScript code using Excel\'s Office.js API. Needs to understand context.sync(), range operations, and 2D arrays. Good coding ability required.',
        recommendation: 'capable',
        recommendationText: 'Use a capable model (good at coding)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.5-flash'
    },

    critic: {
        id: 'critic',
        name: 'Critic',
        icon: '🔍',
        description: 'Reviews the generated code for bugs before execution.',
        helpText: 'Checks for common Office.js mistakes: missing sync(), accessing undefined ranges, incorrect property loading. Catches bugs before they hit Excel.',
        recommendation: 'capable',
        recommendationText: 'Use a capable model (analytical review)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.5-flash'
    },

    chat: {
        id: 'chat',
        name: 'Chat',
        icon: '💬',
        description: 'Handles general conversation and questions.',
        helpText: 'Responds to non-code questions like "what can you do?" or "explain this formula". Quick, conversational responses.',
        recommendation: 'fast',
        recommendationText: 'Use a fast model (quick responses)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.0-flash-exp'
    },

    guardrail: {
        id: 'guardrail',
        name: 'Guardrail',
        icon: '🛡️',
        description: 'Politely redirects off-topic requests.',
        helpText: 'When someone asks about non-Excel topics, this creates a helpful redirect. Simple task, fast model is fine.',
        recommendation: 'fast',
        recommendationText: 'Use a fast model (simple checks)',
        defaultProvider: 'gemini',
        defaultModel: 'gemini-2.0-flash-exp'
    }
};

/**
 * Get all task definitions
 * @returns {Object[]} Array of task definitions
 */
function getAllTasks() {
    return Object.values(TASK_DEFINITIONS);
}

/**
 * Get a specific task definition
 * @param {string} taskId - Task ID
 * @returns {Object|null} Task definition or null
 */
function getTask(taskId) {
    return TASK_DEFINITIONS[taskId] || null;
}

/**
 * Get default model configuration for all tasks
 * @returns {Object} Default config object
 */
function getDefaultConfig() {
    const config = {};
    Object.values(TASK_DEFINITIONS).forEach(task => {
        config[task.id] = {
            provider: task.defaultProvider,
            model: task.defaultModel
        };
    });
    return config;
}

module.exports = {
    TASK_DEFINITIONS,
    getAllTasks,
    getTask,
    getDefaultConfig
};
