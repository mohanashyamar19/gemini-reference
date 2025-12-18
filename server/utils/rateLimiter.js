/**
 * Rate Limiter and Retry System
 * 
 * Adapted from CrewAI's retry patterns with exponential backoff.
 * Includes:
 * - Exponential backoff for retries
 * - Token bucket rate limiting
 * - Configurable retry limits
 * - Error classification (retryable vs non-retryable)
 * 
 * @module utils/rateLimiter
 */

const { createNamespaceLogger } = require('./logger');
const { agentEventBus } = require('./eventBus');

const logger = createNamespaceLogger('RateLimiter');

// Default configuration
const DEFAULT_CONFIG = {
    maxRetries: 3,
    baseDelayMs: 1000,
    maxDelayMs: 30000,
    timeoutMs: 60000,
    tokensPerMinute: 60,
    tokensPerRequest: 1
};

/**
 * Token Bucket for rate limiting
 * Controls request throughput
 */
class TokenBucket {
    constructor(tokensPerMinute = 60) {
        this.maxTokens = tokensPerMinute;
        this.tokens = tokensPerMinute;
        this.lastRefill = Date.now();
        this.refillRate = tokensPerMinute / 60000; // tokens per ms
    }

    /**
     * Refill tokens based on elapsed time
     */
    refill() {
        const now = Date.now();
        const elapsed = now - this.lastRefill;
        const newTokens = elapsed * this.refillRate;
        this.tokens = Math.min(this.maxTokens, this.tokens + newTokens);
        this.lastRefill = now;
    }

    /**
     * Try to acquire tokens for a request
     * @param {number} cost - Token cost for this request
     * @returns {Object} { allowed, waitMs }
     */
    tryAcquire(cost = 1) {
        this.refill();

        if (this.tokens >= cost) {
            this.tokens -= cost;
            return { allowed: true, waitMs: 0 };
        }

        // Calculate wait time
        const deficit = cost - this.tokens;
        const waitMs = Math.ceil(deficit / this.refillRate);
        return { allowed: false, waitMs };
    }

    /**
     * Acquire tokens, waiting if necessary
     * @param {number} cost - Token cost
     */
    async acquire(cost = 1) {
        const result = this.tryAcquire(cost);
        if (result.allowed) return;

        logger.debug(`Rate limited. Waiting ${result.waitMs}ms`);
        await sleep(result.waitMs);
        this.tokens -= cost;
    }
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Check if an error is retryable
 * @param {Error} error - The error to check
 * @returns {boolean}
 */
function isRetryableError(error) {
    const errorStr = (error.message || '').toLowerCase();

    // Non-retryable errors
    if (errorStr.includes('authentication') ||
        errorStr.includes('unauthorized') ||
        errorStr.includes('invalid api key') ||
        errorStr.includes('not found') ||
        errorStr.includes('validation') ||
        errorStr.includes('invalid request')) {
        return false;
    }

    // Retryable errors
    if (errorStr.includes('rate limit') ||
        errorStr.includes('throttl') ||
        errorStr.includes('timeout') ||
        errorStr.includes('server error') ||
        errorStr.includes('500') ||
        errorStr.includes('502') ||
        errorStr.includes('503') ||
        errorStr.includes('504') ||
        errorStr.includes('connection') ||
        errorStr.includes('network')) {
        return true;
    }

    // Default: retry for unknown errors
    return true;
}

/**
 * Calculate backoff delay with jitter
 * @param {number} attempt - Current attempt (0-indexed)
 * @param {number} baseDelay - Base delay in ms
 * @param {number} maxDelay - Maximum delay in ms
 * @returns {number} Delay in ms
 */
function calculateBackoff(attempt, baseDelay = 1000, maxDelay = 30000) {
    // Exponential backoff: 2^attempt * baseDelay
    const exponentialDelay = Math.pow(2, attempt) * baseDelay;

    // Add jitter (±25%) to prevent thundering herd
    const jitter = exponentialDelay * 0.25 * (Math.random() - 0.5);

    return Math.min(exponentialDelay + jitter, maxDelay);
}

/**
 * Retry an operation with exponential backoff
 * Following CrewAI's _retry_operation pattern
 * 
 * @param {Function} operation - Async operation to retry
 * @param {Object} options - Retry configuration
 * @returns {*} Operation result
 */
async function retryWithBackoff(operation, options = {}) {
    const config = { ...DEFAULT_CONFIG, ...options };
    const { maxRetries, baseDelayMs, maxDelayMs, timeoutMs } = config;

    let lastError = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
            // Apply timeout if specified
            if (timeoutMs) {
                return await Promise.race([
                    operation(),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Operation timeout')), timeoutMs)
                    )
                ]);
            }
            return await operation();

        } catch (error) {
            lastError = error;

            // Check if retryable
            if (!isRetryableError(error)) {
                logger.debug(`Non-retryable error: ${error.message}`);
                throw error;
            }

            // Log retry attempt
            logger.warn(`Attempt ${attempt + 1}/${maxRetries} failed: ${error.message}`);

            // Emit event
            agentEventBus.emit({ constructor: { name: 'RateLimiter' } }, {
                type: 'retry:attempt',
                attempt: attempt + 1,
                maxRetries,
                error: error.message
            });

            // Wait before retry (except on last attempt)
            if (attempt < maxRetries - 1) {
                const delay = calculateBackoff(attempt, baseDelayMs, maxDelayMs);
                logger.debug(`Waiting ${Math.round(delay)}ms before retry`);
                await sleep(delay);
            }
        }
    }

    // All retries exhausted
    const finalError = new Error(
        `Operation failed after ${maxRetries} attempts: ${lastError?.message}`
    );
    finalError.cause = lastError;
    throw finalError;
}

/**
 * Rate Limiter class combining token bucket + retry
 */
class RateLimiter {
    constructor(options = {}) {
        this.config = { ...DEFAULT_CONFIG, ...options };
        this.bucket = new TokenBucket(this.config.tokensPerMinute);
        this._requestCount = 0;
        this._errorCount = 0;
    }

    /**
     * Execute operation with rate limiting and retry
     * @param {Function} operation - Async operation to execute
     * @param {Object} options - Override options for this call
     * @returns {*} Operation result
     */
    async execute(operation, options = {}) {
        const config = { ...this.config, ...options };

        // Acquire tokens first (rate limiting)
        await this.bucket.acquire(config.tokensPerRequest);
        this._requestCount++;

        try {
            return await retryWithBackoff(operation, config);
        } catch (error) {
            this._errorCount++;
            throw error;
        }
    }

    /**
     * Get current stats
     */
    getStats() {
        return {
            requestCount: this._requestCount,
            errorCount: this._errorCount,
            availableTokens: Math.floor(this.bucket.tokens),
            errorRate: this._requestCount > 0
                ? (this._errorCount / this._requestCount * 100).toFixed(2) + '%'
                : '0%'
        };
    }

    /**
     * Reset stats
     */
    resetStats() {
        this._requestCount = 0;
        this._errorCount = 0;
    }
}

// Singleton for default rate limiter
let defaultRateLimiter = null;

function getRateLimiter(options = {}) {
    if (!defaultRateLimiter) {
        defaultRateLimiter = new RateLimiter(options);
    }
    return defaultRateLimiter;
}

module.exports = {
    RateLimiter,
    getRateLimiter,
    TokenBucket,
    retryWithBackoff,
    isRetryableError,
    calculateBackoff,
    sleep,
    DEFAULT_CONFIG
};
