/**
 * JSON Knowledge Source
 * 
 * Reads JSON files and ingests them into knowledge base.
 * Flattens nested structures for searchability.
 * 
 * @module knowledge/jsonSource
 */

const fs = require('fs');
const path = require('path');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('JSONSource');

class JSONSource extends BaseKnowledgeSource {
    /**
     * Create a JSON knowledge source
     * @param {string} filePath - Path to the JSON file
     * @param {Object} options - Optional configuration
     */
    constructor(filePath, options = {}) {
        super(options);
        this.filePath = filePath;
        this.metadata = {
            ...this.metadata,
            sourceType: 'json',
            filePath: filePath,
            fileName: path.basename(filePath)
        };
    }

    /**
     * Flatten nested JSON to searchable text
     * @param {*} obj - Object to flatten
     * @param {string} prefix - Key prefix
     * @returns {string[]} Flattened key-value pairs
     */
    flatten(obj, prefix = '') {
        const lines = [];

        if (Array.isArray(obj)) {
            obj.forEach((item, index) => {
                lines.push(...this.flatten(item, `${prefix}[${index}]`));
            });
        } else if (obj && typeof obj === 'object') {
            for (const [key, value] of Object.entries(obj)) {
                const newPrefix = prefix ? `${prefix}.${key}` : key;
                lines.push(...this.flatten(value, newPrefix));
            }
        } else {
            lines.push(`${prefix}: ${obj}`);
        }

        return lines;
    }

    /**
     * Validate the file exists and is valid JSON
     * @returns {string} The formatted content
     */
    async validate() {
        if (!fs.existsSync(this.filePath)) {
            throw new Error(`File not found: ${this.filePath}`);
        }

        const content = fs.readFileSync(this.filePath, 'utf-8');

        if (!content || content.trim().length === 0) {
            throw new Error('JSON file is empty');
        }

        let parsed;
        try {
            parsed = JSON.parse(content);
        } catch (e) {
            throw new Error(`Invalid JSON: ${e.message}`);
        }

        const flattened = this.flatten(parsed);
        const text = flattened.join('\n');

        this.metadata.keyCount = flattened.length;

        logger.debug(`Validated JSON: ${this.filePath} (${flattened.length} keys)`);
        return text;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added JSON: ${this.metadata.fileName} (${this.chunks.length} chunks)`);
    }
}

module.exports = { JSONSource };
