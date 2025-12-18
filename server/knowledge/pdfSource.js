/**
 * PDF Knowledge Source
 * 
 * Reads PDF files and ingests them into knowledge base.
 * Uses pdf-parse library for text extraction.
 * 
 * @module knowledge/pdfSource
 */

const fs = require('fs');
const path = require('path');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('PDFSource');

// Try to load pdf-parse library
let pdfParse;
try {
    pdfParse = require('pdf-parse');
} catch (e) {
    logger.warn('pdf-parse library not installed. Run: npm install pdf-parse');
}

class PDFSource extends BaseKnowledgeSource {
    /**
     * Create a PDF knowledge source
     * @param {string} filePath - Path to the PDF file
     * @param {Object} options - Optional configuration
     */
    constructor(filePath, options = {}) {
        super(options);
        this.filePath = filePath;
        this.metadata = {
            ...this.metadata,
            sourceType: 'pdf',
            filePath: filePath,
            fileName: path.basename(filePath)
        };
    }

    /**
     * Validate the file exists and extract text
     * @returns {string} The extracted text content
     */
    async validate() {
        if (!pdfParse) {
            throw new Error('pdf-parse library not installed. Run: npm install pdf-parse');
        }

        if (!fs.existsSync(this.filePath)) {
            throw new Error(`File not found: ${this.filePath}`);
        }

        const buffer = fs.readFileSync(this.filePath);
        const data = await pdfParse(buffer);

        if (!data.text || data.text.trim().length === 0) {
            throw new Error('PDF contains no extractable text');
        }

        this.metadata.pageCount = data.numpages;
        this.metadata.info = data.info;

        logger.debug(`Validated PDF: ${this.filePath} (${data.numpages} pages, ${data.text.length} chars)`);
        return data.text;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added PDF: ${this.metadata.fileName} (${this.chunks.length} chunks)`);
    }
}

module.exports = { PDFSource };
