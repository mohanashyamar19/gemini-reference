/**
 * Model Service - Simplified Task-Based Model Selection
 * 
 * Gets the right model for any task based on user's config.
 * Simple: task → (provider, model) → LangChain instance
 * 
 * @module services/modelService
 */

const { LLMFactory } = require('./llmFactory');
const { wrapWithRateLimiting } = require('./rateLimitedLLM');
const { getConfigForTask, getAllConfigs, saveUserConfig, resetCache } = require('../config/modelConfig');
const { getAllTasks, getTask } = require('../config/taskDefinitions');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('ModelService');

// Model instance cache
const modelCache = new Map();

/**
 * Get a model for a specific task
 * @param {string} taskId - Task ID (router, architect, developer, etc.)
 * @param {Object} options - Options
 * @param {boolean} options.withRateLimit - Apply rate limiting (default: true)
 * @param {boolean} options.useCache - Use cached instance (default: true)
 * @returns {Object} LangChain model instance
 */
function getModelForTask(taskId, options = {}) {
    const { withRateLimit = true, useCache = true } = options;

    // Get user's config for this task
    const config = getConfigForTask(taskId);
    const cacheKey = `${config.provider}:${config.model}:${withRateLimit}`;

    logger.debug(`Getting model for task: ${taskId}`, {
        provider: config.provider,
        model: config.model
    });

    // Check cache
    if (useCache && modelCache.has(cacheKey)) {
        return modelCache.get(cacheKey);
    }

    // Create model
    try {
        const baseModel = LLMFactory.createModel(config.provider, config.model);

        let model = baseModel;
        if (withRateLimit) {
            model = wrapWithRateLimiting(baseModel, {
                maxRetries: 3,
                tokensPerMinute: 30
            });
        }

        if (useCache) {
            modelCache.set(cacheKey, model);
        }

        logger.info(`Created model for ${taskId}: ${config.provider}/${config.model}`);
        return model;

    } catch (error) {
        logger.error(`Failed to create model for ${taskId}:`, error.message);
        throw error;
    }
}

/**
 * Get default model (developer task)
 */
function getDefaultModel(options = {}) {
    return getModelForTask('developer', options);
}

/**
 * Clear model cache
 */
function clearModelCache() {
    modelCache.clear();
    resetCache();
    logger.info('Model cache cleared');
}

/**
 * Get current configuration summary for UI
 * @returns {Object} Config summary with tasks and selections
 */
function getConfigSummary() {
    const tasks = getAllTasks();
    const configs = getAllConfigs();

    return {
        tasks: tasks.map(task => ({
            ...task,
            currentConfig: configs[task.id] || {
                provider: task.defaultProvider,
                model: task.defaultModel
            }
        })),
        cachedModels: Array.from(modelCache.keys())
    };
}

/**
 * Update model config for a task
 * @param {string} taskId - Task ID
 * @param {string} provider - Provider name
 * @param {string} model - Model name
 */
function updateTaskConfig(taskId, provider, model) {
    const configs = getAllConfigs();
    configs[taskId] = { provider, model };
    saveUserConfig(configs);
    clearModelCache();
    logger.info(`Updated ${taskId} config: ${provider}/${model}`);
}

/**
 * Update multiple task configs at once
 * @param {Object} updates - { taskId: { provider, model }, ... }
 */
function updateAllConfigs(updates) {
    const configs = getAllConfigs();
    Object.assign(configs, updates);
    saveUserConfig(configs);
    clearModelCache();
    logger.info('Updated all task configs');
}

module.exports = {
    getModelForTask,
    getDefaultModel,
    clearModelCache,
    getConfigSummary,
    updateTaskConfig,
    updateAllConfigs,
    // Re-export for convenience
    getAllTasks,
    getTask
};
