/**
 * Excel Knowledge Source
 * 
 * Reads Excel files (.xlsx) and ingests them into knowledge base.
 * Uses xlsx library for parsing.
 * 
 * @module knowledge/excelSource
 */

const fs = require('fs');
const path = require('path');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { createNamespaceLogger } = require('../utils/logger');

const logger = createNamespaceLogger('ExcelSource');

// Try to load xlsx library
let XLSX;
try {
    XLSX = require('xlsx');
} catch (e) {
    logger.warn('xlsx library not installed. Run: npm install xlsx');
}

class ExcelSource extends BaseKnowledgeSource {
    /**
     * Create an Excel knowledge source
     * @param {string} filePath - Path to the Excel file
     * @param {Object} options - Optional configuration
     */
    constructor(filePath, options = {}) {
        super(options);
        this.filePath = filePath;
        this.sheetNames = options.sheetNames || null; // null = all sheets
        this.metadata = {
            ...this.metadata,
            sourceType: 'excel',
            filePath: filePath,
            fileName: path.basename(filePath)
        };
    }

    /**
     * Convert worksheet to searchable text
     * @param {Object} worksheet - XLSX worksheet
     * @param {string} sheetName - Name of the sheet
     * @returns {string} Formatted text
     */
    worksheetToText(worksheet, sheetName) {
        if (!XLSX) return '';

        const json = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        const lines = [`## Sheet: ${sheetName}`];

        // Get headers from first row
        const headers = json[0] || [];

        // Convert each row to key-value format
        for (let i = 1; i < json.length; i++) {
            const row = json[i];
            if (!row || row.length === 0) continue;

            const rowText = headers.map((h, j) => {
                const value = row[j];
                if (value === undefined || value === null || value === '') return null;
                return `${h || `Col${j + 1}`}: ${value}`;
            }).filter(Boolean).join(', ');

            if (rowText) {
                lines.push(`Row ${i}: ${rowText}`);
            }
        }

        return lines.join('\n');
    }

    /**
     * Validate the file exists and is readable
     * @returns {string} The formatted content
     */
    async validate() {
        if (!XLSX) {
            throw new Error('xlsx library not installed. Run: npm install xlsx');
        }

        if (!fs.existsSync(this.filePath)) {
            throw new Error(`File not found: ${this.filePath}`);
        }

        const workbook = XLSX.readFile(this.filePath);
        const sheets = this.sheetNames || workbook.SheetNames;

        const allText = [];
        let totalRows = 0;

        for (const sheetName of sheets) {
            if (!workbook.Sheets[sheetName]) {
                logger.warn(`Sheet not found: ${sheetName}`);
                continue;
            }

            const text = this.worksheetToText(workbook.Sheets[sheetName], sheetName);
            allText.push(text);

            const rowCount = text.split('\n').length - 1;
            totalRows += rowCount;
        }

        this.metadata.sheetCount = sheets.length;
        this.metadata.totalRows = totalRows;

        const content = allText.join('\n\n');
        logger.debug(`Validated Excel: ${this.filePath} (${sheets.length} sheets, ${totalRows} rows)`);
        return content;
    }

    /**
     * Process and add content to storage
     */
    async add() {
        const content = await this.validate();
        this.chunkText(content);
        await this.saveDocuments();
        logger.info(`Added Excel: ${this.metadata.fileName} (${this.chunks.length} chunks)`);
    }
}

module.exports = { ExcelSource };
