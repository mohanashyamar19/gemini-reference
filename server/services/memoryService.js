/**
 * Memory Service
 * 
 * Orchestrates all memory types (short-term, long-term, entity) following CrewAI patterns.
 * Provides unified interface for memory operations across the agent system.
 * 
 * @module services/memoryService
 */

const { getLongTermMemory } = require('../memory/longTermMemory');
const { getShortTermMemory } = require('../memory/shortTermMemory');
const { getEntityMemory } = require('../memory/entityMemory');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('MemoryService');

class MemoryService {
    constructor() {
        this.longTerm = getLongTermMemory();
        this.shortTerm = getShortTermMemory();
        this.entity = getEntityMemory();
    }

    /**
     * Initialize all memory stores
     */
    async initialize() {
        try {
            await Promise.all([
                this.longTerm.initialize(),
                this.shortTerm.initialize(),
                this.entity.initialize()
            ]);
            logger.info('All memory stores initialized');
        } catch (error) {
            logger.error('Failed to initialize memory stores:', error);
            throw error;
        }
    }

    // ========================================
    // SHORT-TERM MEMORY (Current Session)
    // ========================================

    /**
     * Save to short-term memory (current session context)
     * @param {string} content - Content to save
     * @param {Object} metadata - Associated metadata
     */
    async saveShortTerm(content, metadata = {}) {
        return this.shortTerm.save(content, metadata);
    }

    /**
     * Search short-term memory semantically
     * @param {string} query - Search query
     * @param {number} limit - Maximum results
     * @returns {Array} Matching memories
     */
    async searchShortTerm(query, limit = 5) {
        return this.shortTerm.search(query, limit);
    }

    // ========================================
    // LONG-TERM MEMORY (Cross-Session)
    // ========================================

    /**
     * Save task result to long-term memory
     * @param {Object} taskResult - Task completion data
     */
    async saveTaskResult(taskResult) {
        const {
            taskDescription,
            output,
            score = 0.8,
            metadata = {},
            userId = 'default',
            threadId = '',
            agentRole = 'agent'
        } = taskResult;

        // Save to long-term memory
        await this.longTerm.save({
            taskDescription,
            output,
            score,
            metadata,
            userId,
            threadId,
            agentRole
        });

        // Also save to short-term for current session context
        await this.shortTerm.save(
            `Task: ${taskDescription}\nResult: ${output}`,
            { type: 'task_result', ...metadata }
        );

        logger.info(`Saved task result: "${taskDescription.substring(0, 50)}..."`);
    }

    /**
     * Get relevant past tasks for current query
     * @param {string} query - Current user query
     * @param {string} userId - User identifier
     * @param {number} limit - Maximum results
     * @returns {Array} Relevant past tasks
     */
    async getRelevantTasks(query, userId = null, limit = 3) {
        return this.longTerm.search(query, limit, userId);
    }

    /**
     * Get recent task history
     * @param {string} userId - User identifier
     * @param {number} limit - Maximum results
     * @returns {Array} Recent tasks
     */
    async getRecentTasks(userId = null, limit = 5) {
        return this.longTerm.getRecent(userId, limit);
    }

    // ========================================
    // ENTITY MEMORY (Excel-Specific)
    // ========================================

    /**
     * Save Excel entity to memory
     * @param {Object} entity - Entity data
     */
    async saveEntity(entity) {
        return this.entity.save(entity);
    }

    /**
     * Save multiple entities from Excel context
     * @param {Object} excelContext - Excel context data
     * @param {string} userId - User identifier
     * @param {string} threadId - Thread identifier
     */
    async saveExcelContext(excelContext, userId = 'default', threadId = '') {
        const { sheets, selectedRange, activeCell, formulas } = excelContext || {};

        const saves = [];

        // Save active sheet info
        if (sheets && Array.isArray(sheets)) {
            for (const sheet of sheets) {
                saves.push(this.entity.save({
                    type: 'sheet',
                    name: sheet.name,
                    value: JSON.stringify(sheet),
                    userId,
                    threadId
                }));
            }
        }

        // Save selected range
        if (selectedRange) {
            saves.push(this.entity.save({
                type: 'range',
                name: selectedRange.address || 'selection',
                value: JSON.stringify(selectedRange),
                userId,
                threadId
            }));
        }

        // Save formulas
        if (formulas && Array.isArray(formulas)) {
            for (const formula of formulas) {
                saves.push(this.entity.save({
                    type: 'formula',
                    name: formula.address || 'formula',
                    value: formula.formula,
                    userId,
                    threadId,
                    metadata: { result: formula.result }
                }));
            }
        }

        await Promise.all(saves);
    }

    /**
     * Get entity context for agent
     * @param {string} userId - User identifier
     * @returns {Object} Grouped entities
     */
    async getEntityContext(userId = null) {
        return this.entity.getContext(userId);
    }

    // ========================================
    // UNIFIED CONTEXT RETRIEVAL
    // ========================================

    /**
     * Get all relevant context for a query
     * Combines short-term, long-term, and entity memories
     * 
     * @param {string} query - Current user query
     * @param {string} userId - User identifier
     * @returns {Object} Combined context
     */
    async getRelevantContext(query, userId = null) {
        try {
            const [shortTermResults, longTermResults, entityContext] = await Promise.all([
                this.searchShortTerm(query, 3),
                this.getRelevantTasks(query, userId, 3),
                this.getEntityContext(userId)
            ]);

            return {
                shortTerm: shortTermResults,
                longTerm: longTermResults,
                entities: entityContext,
                hasMemories: shortTermResults.length > 0 || longTermResults.length > 0
            };
        } catch (error) {
            logger.error('Failed to get relevant context:', error);
            return {
                shortTerm: [],
                longTerm: [],
                entities: {},
                hasMemories: false
            };
        }
    }

    /**
     * Format memories for injection into agent context
     * @param {Object} context - Context from getRelevantContext
     * @returns {string} Formatted memory string for prompt
     */
    formatForPrompt(context) {
        const parts = [];

        // Long-term memories (past similar tasks)
        if (context.longTerm && context.longTerm.length > 0) {
            parts.push('## Relevant Past Tasks');
            for (const memory of context.longTerm) {
                parts.push(`- **Task**: ${memory.task_description}`);
                if (memory.output) {
                    parts.push(`  **Result**: ${memory.output.substring(0, 200)}...`);
                }
                parts.push(`  (Score: ${memory.score}, ${memory.datetime})`);
            }
        }

        // Short-term memories (current session)
        if (context.shortTerm && context.shortTerm.length > 0) {
            parts.push('\n## Recent Context');
            for (const memory of context.shortTerm) {
                parts.push(`- ${memory.content.substring(0, 150)}...`);
            }
        }

        // Entity context (Excel-specific)
        if (context.entities) {
            const { sheet, range, formula } = context.entities;
            if (sheet && sheet.length > 0) {
                parts.push('\n## Known Sheets');
                parts.push(sheet.map(s => `- ${s.entity_name}`).join('\n'));
            }
            if (formula && formula.length > 0) {
                parts.push('\n## Recent Formulas');
                parts.push(formula.slice(0, 3).map(f => `- ${f.entity_name}: ${f.entity_value}`).join('\n'));
            }
        }

        return parts.length > 0 ? parts.join('\n') : '';
    }

    // ========================================
    // MANAGEMENT
    // ========================================

    /**
     * Reset all memories
     */
    async resetAll() {
        await Promise.all([
            this.shortTerm.reset(),
            this.longTerm.reset(),
            this.entity.reset()
        ]);
        logger.info('All memories reset');
    }

    /**
     * Reset only short-term memory (new session)
     */
    async resetSession() {
        await this.shortTerm.reset();
        logger.info('Session memory reset');
    }

    /**
     * Close all connections
     */
    close() {
        this.longTerm.close();
        this.entity.close();
    }
}

// Singleton
let instance = null;

function getMemoryService() {
    if (!instance) {
        instance = new MemoryService();
    }
    return instance;
}

module.exports = { MemoryService, getMemoryService };
