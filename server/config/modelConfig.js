/**
 * Model Configuration - Simplified Task-Based System
 * 
 * Reads user's model selections from userModelConfig.json.
 * No tiers - just direct task-to-model mappings.
 * 
 * @module config/modelConfig
 */

const fs = require('fs');
const path = require('path');
const { createNamespaceLogger } = require('../utils/logger');
const { TASK_DEFINITIONS, getDefaultConfig } = require('./taskDefinitions');

const logger = createNamespaceLogger('ModelConfig');

// Path to user config file
const USER_CONFIG_PATH = path.join(__dirname, '../data/userModelConfig.json');

/**
 * Load user's model configuration
 * Falls back to defaults if file doesn't exist
 * @returns {Object} User's model config
 */
function loadUserConfig() {
    try {
        if (fs.existsSync(USER_CONFIG_PATH)) {
            const data = fs.readFileSync(USER_CONFIG_PATH, 'utf-8');
            const config = JSON.parse(data);
            logger.debug('Loaded user model config');
            return config;
        }
    } catch (error) {
        logger.warn('Failed to load user config, using defaults:', error.message);
    }

    return getDefaultConfig();
}

/**
 * Save user's model configuration
 * @param {Object} config - Config to save
 */
function saveUserConfig(config) {
    try {
        const dir = path.dirname(USER_CONFIG_PATH);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
        fs.writeFileSync(USER_CONFIG_PATH, JSON.stringify(config, null, 2));
        logger.info('Saved user model config');

        // Clear cache to apply changes
        _configCache = null;
    } catch (error) {
        logger.error('Failed to save user config:', error.message);
        throw error;
    }
}

// Cache for config
let _configCache = null;

/**
 * Get model configuration for a specific task
 * @param {string} taskId - Task ID (router, architect, developer, etc.)
 * @returns {Object} { provider, model }
 */
function getConfigForTask(taskId) {
    if (!_configCache) {
        _configCache = loadUserConfig();
    }

    // Return user's config or task default
    if (_configCache[taskId]) {
        return _configCache[taskId];
    }

    // Fall back to task definition default
    const task = TASK_DEFINITIONS[taskId];
    if (task) {
        return {
            provider: task.defaultProvider,
            model: task.defaultModel
        };
    }

    // Ultimate fallback
    return {
        provider: 'gemini',
        model: 'gemini-2.5-flash'
    };
}

/**
 * Get all current configurations
 * @returns {Object} All task configs
 */
function getAllConfigs() {
    if (!_configCache) {
        _configCache = loadUserConfig();
    }
    return { ..._configCache };
}

/**
 * Reset config cache (call after config changes)
 */
function resetCache() {
    _configCache = null;
}

module.exports = {
    loadUserConfig,
    saveUserConfig,
    getConfigForTask,
    getAllConfigs,
    resetCache,
    USER_CONFIG_PATH
};
