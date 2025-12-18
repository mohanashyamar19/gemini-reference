/**
 * Knowledge Module Exports
 */

const { Knowledge, getKnowledge } = require('./knowledge');
const { KnowledgeStorage } = require('./knowledgeStorage');
const { BaseKnowledgeSource } = require('./baseKnowledgeSource');
const { StringSource } = require('./stringSource');
const { TextFileSource } = require('./textFileSource');
const { CSVSource } = require('./csvSource');
const { JSONSource } = require('./jsonSource');
const { ExcelSource } = require('./excelSource');
const { PDFSource } = require('./pdfSource');

module.exports = {
    Knowledge,
    getKnowledge,
    KnowledgeStorage,
    BaseKnowledgeSource,
    // Sources
    StringSource,
    TextFileSource,
    CSVSource,
    JSONSource,
    ExcelSource,
    PDFSource
};

