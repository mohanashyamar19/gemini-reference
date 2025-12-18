/**
 * Base Knowledge Source - Abstract Class
 * 
 * Adapted from CrewAI's BaseKnowledgeSource pattern.
 * Provides chunking and document processing for all sources.
 * 
 * @module knowledge/baseKnowledgeSource
 */

const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('KnowledgeSource');

class BaseKnowledgeSource {
    constructor(options = {}) {
        this.chunkSize = options.chunkSize || 4000;
        this.chunkOverlap = options.chunkOverlap || 200;
        this.chunks = [];
        this.metadata = options.metadata || {};
        this.storage = null;
    }

    /**
     * Validate the content source (must be implemented by subclasses)
     * @returns {string} Validated content
     */
    async validate() {
        throw new Error('validate() must be implemented by subclass');
    }

    /**
     * Add content to storage (must be implemented by subclasses)
     */
    async add() {
        throw new Error('add() must be implemented by subclass');
    }

    /**
     * Chunk text into overlapping segments
     * @param {string} text - Text to chunk
     * @returns {string[]} Array of text chunks
     */
    chunkText(text) {
        if (!text || text.length === 0) {
            return [];
        }

        const chunks = [];
        let start = 0;

        while (start < text.length) {
            const end = Math.min(start + this.chunkSize, text.length);
            chunks.push(text.slice(start, end));

            // Move forward, but allow overlap
            start += this.chunkSize - this.chunkOverlap;

            // Prevent infinite loop if chunkSize <= overlap
            if (this.chunkSize <= this.chunkOverlap) {
                start = end;
            }
        }

        this.chunks = chunks;
        logger.debug(`Chunked text into ${chunks.length} chunks`);
        return chunks;
    }

    /**
     * Save chunks to storage
     */
    async saveDocuments() {
        if (!this.storage) {
            throw new Error('No storage configured');
        }

        if (this.chunks.length === 0) {
            logger.warn('No chunks to save');
            return;
        }

        await this.storage.save(this.chunks, this.metadata);
        logger.info(`Saved ${this.chunks.length} chunks to storage`);
    }

    /**
     * Set the storage backend
     * @param {KnowledgeStorage} storage 
     */
    setStorage(storage) {
        this.storage = storage;
    }
}

module.exports = { BaseKnowledgeSource };
