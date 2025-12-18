/**
 * Knowledge Storage - Vector Store for RAG
 * 
 * Adapted from CrewAI's KnowledgeStorage pattern.
 * Uses existing MemoryVectorStore infrastructure for semantic search.
 * 
 * @module knowledge/knowledgeStorage
 */

const { MemoryVectorStore } = require('langchain/vectorstores/memory');
const { OpenAIEmbeddings } = require('@langchain/openai');
const { Document } = require('@langchain/core/documents');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('KnowledgeStorage');

class KnowledgeStorage {
    constructor(options = {}) {
        this.collectionName = options.collectionName || 'default';
        this.embedder = options.embedder || null;
        this.vectorStore = null;
        this._initialized = false;
        this._documents = [];
    }

    /**
     * Initialize the vector store with embeddings
     */
    async initialize() {
        if (this._initialized) return;

        try {
            // Use OpenAI embeddings if API key available, otherwise use simple approach
            if (process.env.OPENAI_API_KEY && !this.embedder) {
                this.embedder = new OpenAIEmbeddings({
                    openAIApiKey: process.env.OPENAI_API_KEY,
                    modelName: 'text-embedding-3-small'
                });
                logger.info('Using OpenAI embeddings for knowledge storage');
            }

            if (this.embedder) {
                this.vectorStore = await MemoryVectorStore.fromDocuments([], this.embedder);
            } else {
                // Fallback: simple in-memory storage without embeddings
                this._useSimpleStorage = true;
                logger.info('Using simple storage (no embeddings) for knowledge');
            }

            this._initialized = true;
            logger.info(`Knowledge storage initialized: ${this.collectionName}`);
        } catch (error) {
            logger.error('Failed to initialize knowledge storage:', error);
            this._useSimpleStorage = true;
            this._initialized = true;
        }
    }

    /**
     * Save chunks to the vector store
     * @param {string[]} chunks - Text chunks to save
     * @param {Object} metadata - Optional metadata for all chunks
     */
    async save(chunks, metadata = {}) {
        await this.initialize();

        const documents = chunks.map((chunk, index) => new Document({
            pageContent: chunk,
            metadata: {
                ...metadata,
                collectionName: this.collectionName,
                chunkIndex: index,
                timestamp: new Date().toISOString()
            }
        }));

        if (this._useSimpleStorage) {
            this._documents.push(...documents);
            logger.debug(`Saved ${chunks.length} chunks (simple storage)`);
        } else {
            await this.vectorStore.addDocuments(documents);
            logger.debug(`Saved ${chunks.length} chunks to vector store`);
        }
    }

    /**
     * Search for relevant chunks
     * @param {string|string[]} query - Search query
     * @param {number} limit - Max results
     * @param {number} scoreThreshold - Min similarity score
     * @returns {Array} Matching documents
     */
    async search(query, limit = 5, scoreThreshold = 0.5) {
        await this.initialize();

        const queryStr = Array.isArray(query) ? query.join(' ') : query;

        if (this._useSimpleStorage) {
            // Simple text matching fallback
            const queryLower = queryStr.toLowerCase();
            const results = this._documents
                .filter(doc => doc.pageContent.toLowerCase().includes(queryLower))
                .slice(0, limit)
                .map(doc => ({
                    content: doc.pageContent,
                    metadata: doc.metadata,
                    score: 1.0
                }));
            return results;
        }

        try {
            const results = await this.vectorStore.similaritySearchWithScore(queryStr, limit);

            return results
                .filter(([_, score]) => score >= scoreThreshold)
                .map(([doc, score]) => ({
                    content: doc.pageContent,
                    metadata: doc.metadata,
                    score
                }));
        } catch (error) {
            logger.error('Knowledge search failed:', error);
            return [];
        }
    }

    /**
     * Reset the knowledge store
     */
    async reset() {
        this._documents = [];
        if (this.embedder) {
            this.vectorStore = await MemoryVectorStore.fromDocuments([], this.embedder);
        }
        logger.info(`Knowledge storage reset: ${this.collectionName}`);
    }
}

module.exports = { KnowledgeStorage };
