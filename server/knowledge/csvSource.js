/**
 * CSV Knowledge Source
 * 
 * Reads CSV files and ingests them into knowledge base.
 * Converts rows to searchable text.
 * 
 * @module knowledge/csvSource
 */

const fs = require('fs');
const path = require('path');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('CSVSource');

class CSVSource extends BaseKnowledgeSource {
    /**
     * Create a CSV knowledge source
     * @param {string} filePath - Path to the CSV file
     * @param {Object} options - Optional configuration
     */
    constructor(filePath, options = {}) {
        super(options);
        this.filePath = filePath;
        this.delimiter = options.delimiter || ',';
        this.hasHeaders = options.hasHeaders !== false; // Default true
        this.metadata = {
            ...this.metadata,
            sourceType: 'csv',
            filePath: filePath,
            fileName: path.basename(filePath)
        };
    }

    /**
     * Parse CSV content
     * @param {string} content - Raw CSV content
     * @returns {Array} Parsed rows
     */
    parseCSV(content) {
        const lines = content.split('\n').filter(line => line.trim());
        const rows = lines.map(line => {
            // Simple CSV parsing (handles basic cases)
            const values = [];
            let current = '';
            let inQuotes = false;

            for (const char of line) {
                if (char === '"') {
                    inQuotes = !inQuotes;
                } else if (char === this.delimiter && !inQuotes) {
                    values.push(current.trim());
                    current = '';
                } else {
                    current += char;
                }
            }
            values.push(current.trim());
            return values;
        });

        return rows;
    }

    /**
     * Convert rows to searchable text
     * @param {Array} rows - Parsed CSV rows
     * @param {Array} headers - Column headers
     * @returns {string} Formatted text
     */
    rowsToText(rows, headers) {
        return rows.map(row => {
            if (headers) {
                return headers.map((h, i) => `${h}: ${row[i] || ''}`).join(', ');
            }
            return row.join(', ');
        }).join('\n');
    }

    /**
     * Validate the file exists and is readable
     * @returns {string} The formatted content
     */
    async validate() {
        if (!fs.existsSync(this.filePath)) {
            throw new Error(`File not found: ${this.filePath}`);
        }

        const content = fs.readFileSync(this.filePath, 'utf-8');

        if (!content || content.trim().length === 0) {
            throw new Error('CSV file is empty');
        }

        const rows = this.parseCSV(content);
        const headers = this.hasHeaders ? rows.shift() : null;
        const text = this.rowsToText(rows, headers);

        this.metadata.rowCount = rows.length;
        this.metadata.columnCount = headers ? headers.length : (rows[0]?.length || 0);

        logger.debug(`Validated CSV: ${this.filePath} (${rows.length} rows)`);
        return text;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added CSV: ${this.metadata.fileName} (${this.chunks.length} chunks)`);
    }
}

module.exports = { CSVSource };
