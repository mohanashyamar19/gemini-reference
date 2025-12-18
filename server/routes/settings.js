/**
 * Settings API - Dynamic model fetching and task-based configuration
 */

const express = require('express');
const fs = require('fs');
const path = require('path');
const { createNamespaceLogger } = require('../utils/logger');
const modelService = require('../services/modelService');

const router = express.Router();
const logger = createNamespaceLogger('Settings');

const ENV_PATH = path.join(__dirname, '../.env');


/**
 * Fetch available Gemini models from Google API
 */
async function fetchGeminiModels() {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        logger.warn('GEMINI_API_KEY not set, using fallback models');
        return ['gemini-2.0-flash-exp', 'gemini-1.5-flash', 'gemini-1.5-pro'];
    }

    try {
        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
        );

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        // Filter for generative models and extract model IDs
        const models = data.models
            .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
            .map(m => m.name.replace('models/', ''))
            .sort();

        logger.info('Fetched Gemini models', { count: models.length });
        return models;
    } catch (error) {
        logger.error('Failed to fetch Gemini models', { error: error.message });
        return ['gemini-2.0-flash-exp', 'gemini-1.5-flash', 'gemini-1.5-pro'];
    }
}

/**
 * Fetch available DeepSeek models from DeepSeek API
 */
async function fetchDeepSeekModels() {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
        logger.warn('DEEPSEEK_API_KEY not set, using fallback models');
        return ['deepseek-reasoner', 'deepseek-chat'];
    }

    try {
        const response = await fetch('https://api.deepseek.com/models', {
            headers: { 'Authorization': `Bearer ${apiKey}` }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const models = data.data.map(m => m.id).sort();

        logger.info('Fetched DeepSeek models', { count: models.length });
        return models;
    } catch (error) {
        logger.error('Failed to fetch DeepSeek models', { error: error.message });
        return ['deepseek-reasoner', 'deepseek-chat'];
    }
}

/**
 * Fetch available OpenRouter models from OpenRouter API
 */
async function fetchOpenRouterModels() {
    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
        logger.warn('OPENROUTER_API_KEY not set, using fallback models');
        return ['anthropic/claude-3.5-sonnet', 'google/gemini-2.0-flash-exp'];
    }

    try {
        const response = await fetch('https://openrouter.ai/api/v1/models', {
            headers: { 'Authorization': `Bearer ${apiKey}` }
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        const models = data.data.map(m => m.id).sort();

        logger.info('Fetched OpenRouter models', { count: models.length });
        return models;
    } catch (error) {
        logger.error('Failed to fetch OpenRouter models', { error: error.message });
        return ['anthropic/claude-3.5-sonnet', 'google/gemini-2.0-flash-exp'];
    }
}

/**
 * GET /api/settings/models/:provider - Dynamically fetch models for a specific provider
 */
router.get('/models/:provider', async (req, res) => {
    const { provider } = req.params;

    logger.info('Refreshing models for provider', { provider });

    try {
        let models = [];

        switch (provider) {
            case 'gemini':
                models = await fetchGeminiModels();
                break;
            case 'deepseek':
                models = await fetchDeepSeekModels();
                break;
            case 'openrouter':
                models = await fetchOpenRouterModels();
                break;
            default:
                return res.status(400).json({ error: 'Invalid provider' });
        }

        res.json({ provider, models });
    } catch (error) {
        logger.error('Failed to fetch models', { provider, error: error.message });
        res.status(500).json({ error: 'Failed to fetch models: ' + error.message });
    }
});

/**
 * POST /api/settings/keys - Update API keys in .env
 */
router.post('/keys', (req, res) => {
    try {
        const { geminiKey, deepseekKey, openrouterKey } = req.body;
        logger.info('Updating API keys');

        let envContent = '';
        if (fs.existsSync(ENV_PATH)) {
            envContent = fs.readFileSync(ENV_PATH, 'utf-8');
        }

        const updateEnvVar = (content, key, value) => {
            if (!value) return content; // Don't update if empty
            const regex = new RegExp(`^${key}=.*$`, 'm');
            if (regex.test(content)) {
                return content.replace(regex, `${key}=${value}`);
            } else {
                return content + `\n${key}=${value}`;
            }
        };

        if (geminiKey) {
            envContent = updateEnvVar(envContent, 'GEMINI_API_KEY', geminiKey);
            process.env.GEMINI_API_KEY = geminiKey;
        }
        if (deepseekKey) {
            envContent = updateEnvVar(envContent, 'DEEPSEEK_API_KEY', deepseekKey);
            process.env.DEEPSEEK_API_KEY = deepseekKey;
        }
        if (openrouterKey) {
            envContent = updateEnvVar(envContent, 'OPENROUTER_API_KEY', openrouterKey);
            process.env.OPENROUTER_API_KEY = openrouterKey;
        }

        fs.writeFileSync(ENV_PATH, envContent);
        logger.info('API keys updated successfully');

        res.json({ success: true, message: 'API keys saved successfully' });
    } catch (error) {
        logger.error('Failed to update API keys', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/restart - Restart the server (nodemon will auto-restart)
 */
router.post('/restart', (req, res) => {
    logger.info('Server restart requested');

    res.json({ success: true, message: 'Server restarting...' });

    // Exit process - nodemon will auto-restart
    setTimeout(() => {
        process.exit(0);
    }, 500);
});

// ==============================================================================
// NEW: Task-Based Model Configuration Endpoints
// ==============================================================================

/**
 * GET /api/settings/tasks - Get all tasks with descriptions and current config
 * Returns task definitions with help texts for the Settings UI
 */
router.get('/tasks', async (req, res) => {
    try {
        logger.info('Fetching task configurations');

        const summary = modelService.getConfigSummary();

        // Fetch available models for all providers
        const [geminiModels, deepseekModels, openrouterModels] = await Promise.all([
            fetchGeminiModels(),
            fetchDeepSeekModels(),
            fetchOpenRouterModels()
        ]);

        const availableModels = {
            gemini: geminiModels,
            deepseek: deepseekModels,
            openrouter: openrouterModels
        };

        const providers = [
            { id: 'gemini', name: 'Google Gemini', hasKey: !!process.env.GEMINI_API_KEY },
            { id: 'deepseek', name: 'DeepSeek', hasKey: !!process.env.DEEPSEEK_API_KEY },
            { id: 'openrouter', name: 'OpenRouter', hasKey: !!process.env.OPENROUTER_API_KEY }
        ];

        res.json({
            tasks: summary.tasks,
            availableModels,
            providers
        });
    } catch (error) {
        logger.error('Failed to get tasks', { error: error.message });
        res.status(500).json({ error: 'Failed to retrieve task configurations' });
    }
});

/**
 * POST /api/settings/tasks - Update task model configurations
 * Saves user's model selections to userModelConfig.json
 */
router.post('/tasks', async (req, res) => {
    try {
        const { configs } = req.body;

        if (!configs || typeof configs !== 'object') {
            return res.status(400).json({
                success: false,
                error: 'configs object is required'
            });
        }

        logger.info('Updating task configurations', {
            tasks: Object.keys(configs).join(', ')
        });

        // Update all configs
        modelService.updateAllConfigs(configs);

        res.json({
            success: true,
            message: 'Task configurations saved successfully'
        });
    } catch (error) {
        logger.error('Failed to update tasks', { error: error.message });
        res.status(500).json({
            success: false,
            error: 'Failed to update task configurations: ' + error.message
        });
    }
});

/**
 * POST /api/settings/tasks/:taskId - Update a single task's model
 */
router.post('/tasks/:taskId', async (req, res) => {
    try {
        const { taskId } = req.params;
        const { provider, model } = req.body;

        if (!provider || !model) {
            return res.status(400).json({
                success: false,
                error: 'provider and model are required'
            });
        }

        logger.info('Updating single task config', { taskId, provider, model });

        modelService.updateTaskConfig(taskId, provider, model);

        res.json({
            success: true,
            taskId,
            provider,
            model
        });
    } catch (error) {
        logger.error('Failed to update task', { error: error.message });
        res.status(500).json({
            success: false,
            error: 'Failed to update task: ' + error.message
        });
    }
});

// ==============================================================================
// GUARDRAILS CONFIGURATION ENDPOINTS
// ==============================================================================

const GUARDRAILS_CONFIG_PATH = path.join(__dirname, '../data/guardrailsConfig.json');

/**
 * Load guardrails configuration
 */
function loadGuardrailsConfig() {
    try {
        if (fs.existsSync(GUARDRAILS_CONFIG_PATH)) {
            return JSON.parse(fs.readFileSync(GUARDRAILS_CONFIG_PATH, 'utf-8'));
        }
    } catch (error) {
        logger.error('Failed to load guardrails config:', error.message);
    }
    return { enabled: true, validators: {}, guards: {} };
}

/**
 * Save guardrails configuration
 */
function saveGuardrailsConfig(config) {
    try {
        fs.writeFileSync(GUARDRAILS_CONFIG_PATH, JSON.stringify(config, null, 2));
        return true;
    } catch (error) {
        logger.error('Failed to save guardrails config:', error.message);
        return false;
    }
}

/**
 * GET /api/settings/guardrails - Get guardrails configuration
 */
router.get('/guardrails', async (req, res) => {
    try {
        const config = loadGuardrailsConfig();
        res.json({
            success: true,
            ...config
        });
    } catch (error) {
        logger.error('Failed to get guardrails config', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/guardrails/toggle - Toggle guardrails enabled/disabled
 */
router.post('/guardrails/toggle', async (req, res) => {
    try {
        const { enabled } = req.body;
        const config = loadGuardrailsConfig();
        config.enabled = enabled;
        saveGuardrailsConfig(config);

        logger.info('Guardrails toggled', { enabled });
        res.json({ success: true, enabled });
    } catch (error) {
        logger.error('Failed to toggle guardrails', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/guardrails/validator/:validatorId/toggle - Toggle a validator
 */
router.post('/guardrails/validator/:validatorId/toggle', async (req, res) => {
    try {
        const { validatorId } = req.params;
        const { enabled } = req.body;

        const config = loadGuardrailsConfig();
        if (config.validators[validatorId]) {
            config.validators[validatorId].enabled = enabled;
            saveGuardrailsConfig(config);

            logger.info('Validator toggled', { validatorId, enabled });
            res.json({ success: true, validatorId, enabled });
        } else {
            res.status(404).json({ success: false, error: 'Validator not found' });
        }
    } catch (error) {
        logger.error('Failed to toggle validator', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/guardrails/validator/:validatorId/install - Install a validator from Hub
 */
router.post('/guardrails/validator/:validatorId/install', async (req, res) => {
    try {
        const { validatorId } = req.params;
        const config = loadGuardrailsConfig();

        if (!config.validators[validatorId]) {
            return res.status(404).json({ success: false, error: 'Validator not found' });
        }

        const hubUri = config.validators[validatorId].hubUri;
        logger.info('Installing validator', { validatorId, hubUri });

        // Execute pip install via guardrails hub install command
        const { spawn } = require('child_process');
        const guardrailsDir = path.join(__dirname, '../guardrails');

        const installProcess = spawn('cmd', ['/c', `venv\\Scripts\\guardrails hub install ${hubUri} --quiet`], {
            cwd: guardrailsDir,
            shell: true
        });

        let output = '';
        installProcess.stdout.on('data', (data) => { output += data.toString(); });
        installProcess.stderr.on('data', (data) => { output += data.toString(); });

        installProcess.on('close', (code) => {
            if (code === 0) {
                config.validators[validatorId].installed = true;
                saveGuardrailsConfig(config);
                logger.info('Validator installed', { validatorId });
                res.json({ success: true, validatorId, installed: true });
            } else {
                logger.error('Validator install failed', { validatorId, output });
                res.status(500).json({ success: false, error: output || 'Installation failed' });
            }
        });
    } catch (error) {
        logger.error('Failed to install validator', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/guardrails/guard/:guardName/validators - Update guard validators
 */
router.post('/guardrails/guard/:guardName/validators', async (req, res) => {
    try {
        const { guardName } = req.params;
        const { validators } = req.body; // Array of validator IDs

        const config = loadGuardrailsConfig();
        if (config.guards[guardName]) {
            config.guards[guardName].validators = validators || [];
            saveGuardrailsConfig(config);

            logger.info('Guard validators updated', { guardName, validators });
            res.json({ success: true, guardName, validators });
        } else {
            res.status(404).json({ success: false, error: 'Guard not found' });
        }
    } catch (error) {
        logger.error('Failed to update guard validators', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/settings/guardrails/hub/validators - Fetch available validators from Hub
 */
router.get('/guardrails/hub/validators', async (req, res) => {
    try {
        const hubValidatorsPath = path.join(__dirname, '../data/hubValidators.json');
        let hubValidators = [];

        if (fs.existsSync(hubValidatorsPath)) {
            hubValidators = JSON.parse(fs.readFileSync(hubValidatorsPath, 'utf8'));
        } else {
            // Fallback if file missing
            hubValidators = [
                { id: 'toxic_language', name: 'Toxic Language', hubUri: 'hub://guardrails/toxic_language', description: 'Detects toxic or harmful language' },
                { id: 'profanity_free', name: 'Profanity Free', hubUri: 'hub://guardrails/profanity_free', description: 'Ensures output is free of profanity' }
            ];
        }

        res.json({ success: true, validators: hubValidators });
    } catch (error) {
        logger.error('Failed to fetch hub validators', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

// ==============================================================================
// ADVANCED SETTINGS ENDPOINTS
// ==============================================================================

/**
 * POST /api/settings/test-key - Test an API key
 */
router.post('/test-key', async (req, res) => {
    try {
        const { provider, key } = req.body;

        if (!provider || !key) {
            return res.status(400).json({ success: false, error: 'Provider and key required' });
        }

        let testUrl, testOptions;

        switch (provider) {
            case 'gemini':
                testUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`;
                testOptions = { method: 'GET' };
                break;
            case 'deepseek':
                testUrl = 'https://api.deepseek.com/models';
                testOptions = {
                    method: 'GET',
                    headers: { 'Authorization': `Bearer ${key}` }
                };
                break;
            case 'openrouter':
                testUrl = 'https://openrouter.ai/api/v1/models';
                testOptions = {
                    method: 'GET',
                    headers: { 'Authorization': `Bearer ${key}` }
                };
                break;
            default:
                return res.status(400).json({ success: false, error: 'Unknown provider' });
        }

        const response = await fetch(testUrl, testOptions);

        if (response.ok) {
            res.json({ success: true, message: 'Key is valid' });
        } else {
            const errorText = await response.text();
            res.json({ success: false, error: `Invalid key (${response.status})` });
        }
    } catch (error) {
        logger.error('Key test failed', { error: error.message });
        res.json({ success: false, error: error.message });
    }
});

/**
 * GET /api/settings/ports - Get current port configuration
 */
router.get('/ports', (req, res) => {
    res.json({
        expressPort: process.env.PORT || 4000,
        frontendPort: process.env.FRONTEND_PORT || 3000
    });
});

/**
 * POST /api/settings/ports - Save port configuration
 */
router.post('/ports', (req, res) => {
    try {
        const { expressPort, frontendPort } = req.body;

        let envContent = '';
        if (fs.existsSync(ENV_PATH)) {
            envContent = fs.readFileSync(ENV_PATH, 'utf-8');
        }

        const updateEnvVar = (content, key, value) => {
            const regex = new RegExp(`^${key}=.*$`, 'm');
            if (regex.test(content)) {
                return content.replace(regex, `${key}=${value}`);
            } else {
                return content + `\n${key}=${value}`;
            }
        };

        if (expressPort) envContent = updateEnvVar(envContent, 'PORT', expressPort);
        if (frontendPort) envContent = updateEnvVar(envContent, 'FRONTEND_PORT', frontendPort);

        fs.writeFileSync(ENV_PATH, envContent);
        logger.info('Ports saved', { expressPort, frontendPort });

        res.json({ success: true });
    } catch (error) {
        logger.error('Failed to save ports', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/settings/env - Get environment variables from .env file
 * Returns actual values for editing (not masked)
 */
router.get('/env', (req, res) => {
    try {
        const env = {};

        // Read from .env file directly to get user-configured vars
        if (fs.existsSync(ENV_PATH)) {
            const content = fs.readFileSync(ENV_PATH, 'utf-8');
            const lines = content.split('\n');

            lines.forEach(line => {
                const trimmed = line.trim();
                if (trimmed && !trimmed.startsWith('#')) {
                    const eqIndex = trimmed.indexOf('=');
                    if (eqIndex > 0) {
                        const key = trimmed.substring(0, eqIndex).trim();
                        const value = trimmed.substring(eqIndex + 1).trim();
                        env[key] = value;
                    }
                }
            });
        }

        res.json({ env });
    } catch (error) {
        logger.error('Failed to read env', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/env - Save all environment variables to .env file
 */
router.post('/env', (req, res) => {
    try {
        const { env } = req.body;

        if (!env || typeof env !== 'object') {
            return res.status(400).json({ success: false, error: 'env object required' });
        }

        // Build .env content
        let content = '# Excel Agent Environment Configuration\n';
        content += `# Last updated: ${new Date().toISOString()}\n\n`;

        Object.entries(env).forEach(([key, value]) => {
            if (key && value !== undefined) {
                content += `${key}=${value}\n`;
            }
        });

        fs.writeFileSync(ENV_PATH, content);

        // Update process.env for immediate effect
        Object.entries(env).forEach(([key, value]) => {
            if (value) {
                process.env[key] = value;
            }
        });

        logger.info('Environment saved', { keys: Object.keys(env).join(', ') });
        res.json({ success: true });
    } catch (error) {
        logger.error('Failed to save env', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/settings/export - Export all settings
 */
router.get('/export', (req, res) => {
    try {
        const exportData = {
            version: '1.0',
            exportedAt: new Date().toISOString(),
            guardrails: loadGuardrailsConfig(),
            tasks: modelService.getConfigSummary().tasks.map(t => ({
                id: t.id,
                provider: t.currentConfig?.provider,
                model: t.currentConfig?.model
            }))
        };

        res.json(exportData);
    } catch (error) {
        logger.error('Export failed', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /api/settings/import - Import settings
 */
router.post('/import', (req, res) => {
    try {
        const settings = req.body;

        if (!settings.version) {
            return res.status(400).json({ success: false, error: 'Invalid settings format' });
        }

        // Import Guardrails settings
        if (settings.guardrails) {
            saveGuardrailsConfig(settings.guardrails);
        }

        // Import Task settings
        if (settings.tasks && Array.isArray(settings.tasks)) {
            const configs = {};
            settings.tasks.forEach(t => {
                if (t.id && t.provider && t.model) {
                    configs[t.id] = { provider: t.provider, model: t.model };
                }
            });
            if (Object.keys(configs).length > 0) {
                modelService.updateAllConfigs(configs);
            }
        }

        logger.info('Settings imported successfully');
        res.json({ success: true });
    } catch (error) {
        logger.error('Import failed', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/settings/guardrails/token-status - Check if Hub token is set
 */
router.get('/guardrails/token-status', (req, res) => {
    res.json({ hasToken: !!process.env.GUARDRAILS_TOKEN });
});

/**
 * POST /api/settings/guardrails/token - Save Hub token
 */
router.post('/guardrails/token', (req, res) => {
    try {
        const { token } = req.body;

        let envContent = '';
        if (fs.existsSync(ENV_PATH)) {
            envContent = fs.readFileSync(ENV_PATH, 'utf-8');
        }

        const regex = /^GUARDRAILS_TOKEN=.*$/m;
        if (regex.test(envContent)) {
            envContent = envContent.replace(regex, `GUARDRAILS_TOKEN=${token}`);
        } else {
            envContent += `\nGUARDRAILS_TOKEN=${token}`;
        }

        fs.writeFileSync(ENV_PATH, envContent);
        process.env.GUARDRAILS_TOKEN = token;

        logger.info('Guardrails token saved');
        res.json({ success: true });
    } catch (error) {
        logger.error('Failed to save guardrails token', { error: error.message });
        res.status(500).json({ success: false, error: error.message });
    }
});

module.exports = router;
