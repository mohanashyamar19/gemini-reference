/**
 * Guardrails AI Client - HTTP client for Guardrails server
 * 
 * Communicates with the Guardrails AI server for input/output validation.
 * Falls back to local validation if server unavailable.
 * 
 * @module services/guardrailsClient
 */

const { createNamespaceLogger } = require('../utils/logger');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const logger = createNamespaceLogger('GuardrailsClient');

// Configuration
const GUARDRAILS_PORT = process.env.GUARDRAILS_PORT || 8000;
const GUARDRAILS_HOST = process.env.GUARDRAILS_HOST || 'localhost';
const GUARDRAILS_BASE_URL = `http://${GUARDRAILS_HOST}:${GUARDRAILS_PORT}`;
const GUARDRAILS_CONFIG_PATH = path.join(__dirname, '../data/guardrailsConfig.json');

// Server process reference
let serverProcess = null;

/**
 * Load guardrails configuration
 */
function loadConfig() {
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
 * Check if guardrails is enabled
 */
function isGuardrailsEnabled() {
    const config = loadConfig();
    return config.enabled !== false;
}

/**
 * Check if Guardrails server is running
 * @returns {Promise<boolean>}
 */
async function isServerRunning() {
    try {
        // Official health check endpoint from guardrails_api OpenAPI spec
        const response = await fetch(`${GUARDRAILS_BASE_URL}/health-check`, {
            method: 'GET',
            signal: AbortSignal.timeout(2000)
        });
        return response.ok;
    } catch (error) {
        return false;
    }
}

/**
 * Start the Guardrails server if not running
 * @returns {Promise<boolean>} Whether server started successfully
 */
async function startServer() {
    // Check if already running
    if (await isServerRunning()) {
        logger.info('Guardrails server already running');
        return true;
    }

    logger.info('Starting Guardrails server...');

    const guardrailsDir = path.join(__dirname, '../guardrails');
    const isWindows = process.platform === 'win32';

    return new Promise((resolve) => {
        try {
            if (isWindows) {
                serverProcess = spawn('cmd', ['/c', 'start.bat'], {
                    cwd: guardrailsDir,
                    detached: true,
                    stdio: 'ignore'
                });
            } else {
                serverProcess = spawn('bash', ['start.sh'], {
                    cwd: guardrailsDir,
                    detached: true,
                    stdio: 'ignore'
                });
            }

            serverProcess.unref();

            // Wait for server to be ready
            let attempts = 0;
            const checkInterval = setInterval(async () => {
                attempts++;
                if (await isServerRunning()) {
                    clearInterval(checkInterval);
                    logger.info('Guardrails server started successfully');
                    resolve(true);
                } else if (attempts > 30) { // 30 seconds timeout
                    clearInterval(checkInterval);
                    logger.warn('Guardrails server startup timeout - using fallback');
                    resolve(false);
                }
            }, 1000);

        } catch (error) {
            logger.error('Failed to start Guardrails server:', error.message);
            resolve(false);
        }
    });
}

/**
 * Validate input through Guardrails API
 * @param {string} input - User input to validate
 * @param {string} guardName - Guard to use (default: 'excel-assistant')
 * @returns {Promise<Object>} Validation result
 */
async function validateInput(input, guardName = 'excel-assistant') {
    // Skip if guardrails disabled
    if (!isGuardrailsEnabled()) {
        logger.debug('Guardrails disabled, skipping validation');
        return { valid: true, output: input, errors: null, skipped: true };
    }

    try {
        // Payload format from guardrails_api/api/guards.py line 171
        const response = await fetch(`${GUARDRAILS_BASE_URL}/guards/${guardName}/validate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                llmOutput: input  // Correct key from source code
            }),
            signal: AbortSignal.timeout(5000)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();

        // Response format from ValidationOutcome schema
        return {
            valid: result.validationPassed ?? true,  // camelCase from API
            output: result.validatedOutput ?? input,
            errors: result.error ?? null,
            callId: result.callId
        };

    } catch (error) {
        logger.warn('Guardrails API error, using fallback:', error.message);
        return fallbackValidation(input);
    }
}

/**
 * Check if request is Excel-relevant
 * @param {string} input - User request
 * @returns {Promise<Object>} { isRelevant, reason }
 */
async function checkTopicRelevance(input) {
    // Skip if guardrails disabled
    if (!isGuardrailsEnabled()) {
        return { isRelevant: true, reason: null, skipped: true };
    }

    try {
        const response = await fetch(`${GUARDRAILS_BASE_URL}/guards/excel-topic/validate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ llmOutput: input }),  // Correct key
            signal: AbortSignal.timeout(5000)
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const result = await response.json();

        return {
            isRelevant: result.validationPassed ?? true,  // Default to true if unsure
            reason: result.error ?? null
        };

    } catch (error) {
        logger.warn('Topic check failed, using fallback:', error.message);
        return fallbackTopicCheck(input);
    }
}

/**
 * Fallback validation when Guardrails server unavailable
 * @param {string} input 
 * @returns {Object}
 */
function fallbackValidation(input) {
    // Basic local validation
    const toxicPatterns = /\b(hate|kill|attack|destroy)\b/i;
    const hasToxic = toxicPatterns.test(input);

    return {
        valid: !hasToxic,
        output: input,
        errors: hasToxic ? 'Content flagged by local filter' : null,
        fallback: true
    };
}

/**
 * Fallback topic check when Guardrails server unavailable
 * @param {string} input 
 * @returns {Object}
 */
function fallbackTopicCheck(input) {
    // Excel-related keywords
    const excelKeywords = /excel|spreadsheet|cell|row|column|formula|chart|range|worksheet|workbook|office|vba|macro/i;
    const isRelevant = excelKeywords.test(input);

    return {
        isRelevant,
        reason: isRelevant ? null : 'Request does not appear to be Excel-related',
        fallback: true
    };
}

/**
 * Stop the Guardrails server
 */
function stopServer() {
    if (serverProcess) {
        serverProcess.kill();
        serverProcess = null;
        logger.info('Guardrails server stopped');
    }
}

module.exports = {
    isServerRunning,
    startServer,
    stopServer,
    validateInput,
    checkTopicRelevance,
    GUARDRAILS_BASE_URL
};
