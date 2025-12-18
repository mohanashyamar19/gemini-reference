/**
 * Rate-Limited LLM Wrapper
 * 
 * Wraps any LangChain model with rate limiting and retry logic.
 * Follows CrewAI's exponential backoff pattern.
 * 
 * @module services/rateLimitedLLM
 */

const { getRateLimiter } = require('../utils/rateLimiter');
const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus } = require('../utils/eventBus');

const logger = createNamespaceLogger('RateLimitedLLM');

/**
 * Wrap an LLM model with rate limiting
 * @param {Object} model - LangChain chat model
 * @param {Object} options - Rate limiter options
 * @returns {Object} Wrapped model with same interface
 */
function wrapWithRateLimiting(model, options = {}) {
    const rateLimiter = getRateLimiter({
        maxRetries: options.maxRetries || 3,
        baseDelayMs: options.baseDelayMs || 1000,
        tokensPerMinute: options.tokensPerMinute || 30, // Conservative for API limits
        ...options
    });

    // Create a proxy that wraps invoke/stream with rate limiting
    return new Proxy(model, {
        get(target, prop) {
            if (prop === 'invoke') {
                return async function rateLimitedInvoke(...args) {
                    const startTime = Date.now();

                    agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                        type: 'llm:invoke:started',
                        model: target.model || target.modelName
                    });

                    try {
                        const result = await rateLimiter.execute(
                            () => target.invoke(...args)
                        );

                        const durationMs = Date.now() - startTime;
                        logger.debug('LLM invoke completed', { durationMs });

                        agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                            type: 'llm:invoke:completed',
                            durationMs
                        });

                        return result;
                    } catch (error) {
                        logger.error('LLM invoke failed after retries', { error: error.message });

                        agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                            type: 'llm:invoke:failed',
                            error: error.message
                        });

                        throw error;
                    }
                };
            }

            if (prop === 'stream') {
                return async function* rateLimitedStream(...args) {
                    // Acquire token before streaming
                    await rateLimiter.bucket.acquire(1);

                    agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                        type: 'llm:stream:started',
                        model: target.model || target.modelName
                    });

                    try {
                        const stream = await target.stream(...args);
                        for await (const chunk of stream) {
                            yield chunk;
                        }

                        agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                            type: 'llm:stream:completed'
                        });
                    } catch (error) {
                        logger.error('LLM stream failed', { error: error.message });

                        agentEventBus.emit({ constructor: { name: 'RateLimitedLLM' } }, {
                            type: 'llm:stream:failed',
                            error: error.message
                        });

                        throw error;
                    }
                };
            }

            // Pass through all other properties
            return target[prop];
        }
    });
}

/**
 * Get rate limiter stats
 */
function getLLMStats() {
    return getRateLimiter().getStats();
}

module.exports = {
    wrapWithRateLimiting,
    getLLMStats
};
