/**
 * Short-Term Memory Storage
 * 
 * Vector-based memory for current session context using LangChain.
 * Enables semantic search for relevant context retrieval.
 * 
 * @module memory/shortTermMemory
 */

const { MemoryVectorStore } = require('langchain/vectorstores/memory');
const { OpenAIEmbeddings } = require('@langchain/openai');
const { Document } = require('@langchain/core/documents');
const { createNamespaceLogger } = require('../utils/logger');
const { agentEventBus, MemoryEvents } = require('../utils/eventBus');

const logger = createNamespaceLogger('ShortTermMemory');


class ShortTermMemory {
    constructor(embedderConfig = null) {
        this.embedderConfig = embedderConfig;
        this.vectorStore = null;
        this.embeddings = null;
        this._initialized = false;
        this._documents = []; // Keep track of documents for reset
    }

    /**
     * Initialize the vector store with embeddings
     */
    async initialize() {
        if (this._initialized) return;

        try {
            // Use OpenAI embeddings if API key is available, otherwise use simple matching
            if (process.env.OPENAI_API_KEY) {
                this.embeddings = new OpenAIEmbeddings({
                    modelName: 'text-embedding-3-small',
                    ...(this.embedderConfig || {})
                });
                logger.info('Short-term memory initialized with OpenAI embeddings');
            } else {
                // Fallback: Simple in-memory storage without embeddings
                logger.warn('OPENAI_API_KEY not set - using simple memory (no semantic search)');
                this.embeddings = null;
            }

            // Initialize vector store
            if (this.embeddings) {
                this.vectorStore = await MemoryVectorStore.fromDocuments([], this.embeddings);
            }

            this._initialized = true;
        } catch (error) {
            logger.error('Failed to initialize short-term memory:', error);
            // Fallback to simple storage
            this._initialized = true;
            this.embeddings = null;
        }
    }

    /**
     * Save content to short-term memory
     * @param {string} content - Content to save
     * @param {Object} metadata - Associated metadata
     */
    async save(content, metadata = {}) {
        await this.initialize();

        const doc = new Document({
            pageContent: content,
            metadata: {
                ...metadata,
                timestamp: new Date().toISOString(),
                type: 'short_term'
            }
        });

        this._documents.push(doc);

        if (this.vectorStore && this.embeddings) {
            try {
                await this.vectorStore.addDocuments([doc]);
                agentEventBus.emit(this, MemoryEvents.saved('short_term', content.substring(0, 50)));
                logger.debug(`Saved to short-term memory: "${content.substring(0, 50)}..."`);
            } catch (error) {
                logger.error('Failed to save to vector store:', error);
            }
        } else {
            // Still emit event for simple storage
            agentEventBus.emit(this, MemoryEvents.saved('short_term', content.substring(0, 50)));
        }
    }

    /**
     * Search for relevant memories
     * @param {string} query - Search query
     * @param {number} limit - Maximum results
     * @param {number} scoreThreshold - Minimum similarity score (0-1)
     * @returns {Array} Matching memory entries
     */
    async search(query, limit = 5, scoreThreshold = 0.6) {
        await this.initialize();

        if (this.vectorStore && this.embeddings) {
            try {
                const results = await this.vectorStore.similaritySearchWithScore(query, limit);

                // Filter by score threshold and format results
                return results
                    .filter(([_, score]) => score >= scoreThreshold)
                    .map(([doc, score]) => ({
                        content: doc.pageContent,
                        metadata: doc.metadata,
                        score: score
                    }));
            } catch (error) {
                logger.error('Vector search failed:', error);
                return this._fallbackSearch(query, limit);
            }
        } else {
            // Fallback: Simple text matching
            return this._fallbackSearch(query, limit);
        }
    }

    /**
     * Fallback search using simple text matching
     */
    _fallbackSearch(query, limit) {
        const queryLower = query.toLowerCase();
        const words = queryLower.split(/\s+/);

        return this._documents
            .map(doc => {
                const contentLower = doc.pageContent.toLowerCase();
                // Count matching words
                const matchCount = words.filter(word => contentLower.includes(word)).length;
                const score = matchCount / words.length;
                return { doc, score };
            })
            .filter(item => item.score > 0.3)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit)
            .map(item => ({
                content: item.doc.pageContent,
                metadata: item.doc.metadata,
                score: item.score
            }));
    }

    /**
     * Get all memories from current session
     * @returns {Array} All memory entries
     */
    getAll() {
        return this._documents.map(doc => ({
            content: doc.pageContent,
            metadata: doc.metadata
        }));
    }

    /**
     * Reset/clear all short-term memories
     */
    async reset() {
        this._documents = [];

        if (this.embeddings) {
            this.vectorStore = await MemoryVectorStore.fromDocuments([], this.embeddings);
        }

        logger.info('Short-term memory reset');
    }

    /**
     * Get memory count
     */
    get count() {
        return this._documents.length;
    }
}

// Singleton instance
let instance = null;

function getShortTermMemory(embedderConfig = null) {
    if (!instance) {
        instance = new ShortTermMemory(embedderConfig);
    }
    return instance;
}

module.exports = { ShortTermMemory, getShortTermMemory };
