/**
 * Training/Feedback System
 * 
 * Enables learning from user corrections and feedback.
 * Stores successful patterns and user preferences.
 * 
 * @module services/trainingService
 */

const { getLongTermMemory } = require('../memory');
const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus } = require('../utils/eventBus');

const logger = createNamespaceLogger('TrainingService');

class TrainingService {
    constructor() {
        this.longTermMemory = getLongTermMemory();
        this._initialized = false;
    }

    async initialize() {
        if (this._initialized) return;
        await this.longTermMemory.initialize();
        this._initialized = true;
        logger.info('Training service initialized');
    }

    /**
     * Record positive feedback - task was accepted
     * @param {Object} data - Feedback data
     */
    async recordSuccess(data) {
        await this.initialize();

        const {
            taskDescription,
            output,
            userId = 'default',
            agentRole = 'agent',
            metadata = {}
        } = data;

        await this.longTermMemory.save({
            taskDescription,
            output,
            score: 1.0, // High score for success
            userId,
            agentRole,
            metadata: {
                ...metadata,
                feedbackType: 'success',
                timestamp: new Date().toISOString()
            }
        });

        logger.info(`Recorded success: "${taskDescription.substring(0, 50)}..."`);

        agentEventBus.emit({ constructor: { name: 'TrainingService' } }, {
            type: 'training:success',
            taskDescription,
            userId
        });
    }

    /**
     * Record negative feedback - user rejected/corrected
     * @param {Object} data - Feedback data
     */
    async recordCorrection(data) {
        await this.initialize();

        const {
            taskDescription,
            originalOutput,
            correctedOutput,
            userId = 'default',
            agentRole = 'agent',
            reason = ''
        } = data;

        // Store the corrected version with high score
        await this.longTermMemory.save({
            taskDescription,
            output: correctedOutput,
            score: 1.0,
            userId,
            agentRole,
            metadata: {
                feedbackType: 'correction',
                originalOutput: originalOutput?.substring(0, 500),
                reason,
                timestamp: new Date().toISOString()
            }
        });

        // Optionally store the original with low score to learn what NOT to do
        if (originalOutput) {
            await this.longTermMemory.save({
                taskDescription,
                output: originalOutput,
                score: 0.2, // Low score - avoid this pattern
                userId,
                agentRole,
                metadata: {
                    feedbackType: 'rejected',
                    reason,
                    timestamp: new Date().toISOString()
                }
            });
        }

        logger.info(`Recorded correction: "${taskDescription.substring(0, 50)}..."`);

        agentEventBus.emit({ constructor: { name: 'TrainingService' } }, {
            type: 'training:correction',
            taskDescription,
            userId,
            reason
        });
    }

    /**
     * Get learned patterns for a task type
     * @param {string} taskDescription - Task to find patterns for
     * @param {string} userId - User ID for personalization
     * @returns {Array} High-scoring past examples
     */
    async getLearnedPatterns(taskDescription, userId = null) {
        await this.initialize();

        const results = await this.longTermMemory.search(taskDescription, 5, userId);

        // Filter to high-scoring (successful) patterns
        const patterns = results
            .filter(r => r.score >= 0.8)
            .map(r => ({
                output: r.output,
                score: r.score,
                agentRole: r.agent_role,
                metadata: r.metadata
            }));

        logger.debug(`Found ${patterns.length} learned patterns for task`);
        return patterns;
    }

    /**
     * Get user preferences from past interactions
     * @param {string} userId - User ID
     * @returns {Object} Aggregated preferences
     */
    async getUserPreferences(userId) {
        await this.initialize();

        const recent = await this.longTermMemory.getRecent(userId, 50);

        // Analyze patterns in successful tasks
        const preferences = {
            preferredAgents: {},
            commonTaskTypes: {},
            correctionReasons: []
        };

        for (const item of recent) {
            // Track preferred agents
            if (item.agent_role && item.score >= 0.8) {
                preferences.preferredAgents[item.agent_role] =
                    (preferences.preferredAgents[item.agent_role] || 0) + 1;
            }

            // Track correction reasons
            if (item.metadata?.feedbackType === 'correction' && item.metadata?.reason) {
                preferences.correctionReasons.push(item.metadata.reason);
            }
        }

        return preferences;
    }

    /**
     * Format learned patterns for prompt injection
     * @param {Array} patterns - From getLearnedPatterns
     * @returns {string} Formatted context
     */
    formatForPrompt(patterns) {
        if (!patterns || patterns.length === 0) {
            return '';
        }

        const formatted = patterns.slice(0, 3).map((p, i) =>
            `Example ${i + 1} (score: ${p.score}):\n${p.output.substring(0, 300)}...`
        ).join('\n\n');

        return `## Learned Patterns\nThese approaches worked well before:\n\n${formatted}`;
    }
}

// Singleton
let instance = null;

function getTrainingService() {
    if (!instance) {
        instance = new TrainingService();
    }
    return instance;
}

module.exports = { TrainingService, getTrainingService };
