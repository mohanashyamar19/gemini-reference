/**
 * Text File Knowledge Source
 * 
 * Reads .txt files and ingests them into knowledge base.
 * 
 * @module knowledge/textFileSource
 */

const fs = require('fs');
const path = require('path');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('TextFileSource');

class TextFileSource extends BaseKnowledgeSource {
    /**
     * Create a text file knowledge source
     * @param {string} filePath - Path to the text file
     * @param {Object} options - Optional configuration
     */
    constructor(filePath, options = {}) {
        super(options);
        this.filePath = filePath;
        this.metadata = {
            ...this.metadata,
            sourceType: 'text_file',
            filePath: filePath,
            fileName: path.basename(filePath)
        };
    }

    /**
     * Validate the file exists and is readable
     * @returns {string} The file content
     */
    async validate() {
        if (!fs.existsSync(this.filePath)) {
            throw new Error(`File not found: ${this.filePath}`);
        }

        const content = fs.readFileSync(this.filePath, 'utf-8');

        if (!content || content.trim().length === 0) {
            throw new Error('File is empty');
        }

        logger.debug(`Validated text file: ${this.filePath} (${content.length} chars)`);
        return content;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added text file: ${this.metadata.fileName} (${this.chunks.length} chunks)`);
    }
}

module.exports = { TextFileSource };
