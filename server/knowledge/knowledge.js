/**
 * Knowledge - RAG Orchestrator
 * 
 * Adapted from CrewAI's Knowledge class.
 * Manages multiple knowledge sources and provides unified query interface.
 * 
 * @module knowledge/knowledge
 */

const { KnowledgeStorage } = require('./knowledgeStorage');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('Knowledge');

class Knowledge {
    /**
     * Create a Knowledge instance
     * @param {string} collectionName - Name for this knowledge collection
     * @param {BaseKnowledgeSource[]} sources - Array of knowledge sources
     * @param {Object} options - Optional configuration
     */
    constructor(collectionName, sources = [], options = {}) {
        this.collectionName = collectionName;
        this.sources = sources;
        this.storage = options.storage || new KnowledgeStorage({
            collectionName,
            embedder: options.embedder
        });
        this._initialized = false;
    }

    /**
     * Initialize storage and add all sources
     */
    async initialize() {
        if (this._initialized) return;
        await this.storage.initialize();
        this._initialized = true;
    }

    /**
     * Add all configured sources to storage
     */
    async addSources() {
        await this.initialize();

        for (const source of this.sources) {
            try {
                source.setStorage(this.storage);
                await source.add();
                logger.debug(`Added source to knowledge: ${source.constructor.name}`);
            } catch (error) {
                logger.error(`Failed to add source:`, error);
                throw error;
            }
        }

        logger.info(`Knowledge base loaded: ${this.sources.length} sources`);
    }

    /**
     * Query the knowledge base
     * @param {string|string[]} query - Search query
     * @param {number} resultsLimit - Max results (default 5)
     * @param {number} scoreThreshold - Min score (default 0.5)
     * @returns {Array} Matching results
     */
    async query(query, resultsLimit = 5, scoreThreshold = 0.5) {
        await this.initialize();

        const results = await this.storage.search(query, resultsLimit, scoreThreshold);

        logger.debug(`Knowledge query: "${Array.isArray(query) ? query[0] : query}" → ${results.length} results`);
        return results;
    }

    /**
     * Format knowledge results for prompt injection
     * @param {Array} results - Query results
     * @returns {string} Formatted context
     */
    formatForPrompt(results) {
        if (!results || results.length === 0) {
            return '';
        }

        const formatted = results.map((r, i) =>
            `[${i + 1}] ${r.content.substring(0, 500)}${r.content.length > 500 ? '...' : ''}`
        ).join('\n\n');

        return `## Relevant Knowledge\n${formatted}`;
    }

    /**
     * Reset the knowledge base
     */
    async reset() {
        await this.initialize();
        await this.storage.reset();
        logger.info(`Knowledge base reset: ${this.collectionName}`);
    }

    /**
     * Add a new source dynamically
     * @param {BaseKnowledgeSource} source 
     */
    async addSource(source) {
        await this.initialize();
        source.setStorage(this.storage);
        await source.add();
        this.sources.push(source);
        logger.info(`Dynamically added source: ${source.constructor.name}`);
    }
}

// Singleton for default knowledge base
let defaultInstance = null;

function getKnowledge(collectionName = 'excel-ai') {
    if (!defaultInstance) {
        defaultInstance = new Knowledge(collectionName);
    }
    return defaultInstance;
}

module.exports = { Knowledge, getKnowledge };
