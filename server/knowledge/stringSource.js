/**
 * String Knowledge Source
 * 
 * Simplest knowledge source - accepts raw string content.
 * Useful for inline documentation, tips, and custom content.
 * 
 * @module knowledge/stringSource
 */

const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('StringSource');

class StringSource extends BaseKnowledgeSource {
    /**
     * Create a string knowledge source
     * @param {string} content - The text content to add
     * @param {Object} options - Optional configuration
     */
    constructor(content, options = {}) {
        super(options);
        this.content = content;
        this.metadata = {
            ...this.metadata,
            sourceType: 'string',
            addedAt: new Date().toISOString()
        };
    }

    /**
     * Validate the content
     * @returns {string} The validated content
     */
    async validate() {
        if (!this.content || typeof this.content !== 'string') {
            throw new Error('Content must be a non-empty string');
        }
        logger.debug(`Validated string content: ${this.content.length} chars`);
        return this.content;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added string source: ${this.chunks.length} chunks`);
    }
}

module.exports = { StringSource };
