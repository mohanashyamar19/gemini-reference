/**
 * Persistence Module Exports
 * 
 * Exports all persistence-related classes and functions.
 */

const { FlowPersistence } = require('./flowPersistence');
const { SQLiteFlowPersistence, getSQLiteFlowPersistence } = require('./sqliteFlowPersistence');
const { SqlJsCheckpointer, createSqlJsCheckpointer, getSqlJsCheckpointer } = require('./sqlJsCheckpointer');

module.exports = {
    // Base interface
    FlowPersistence,

    // SQLite implementation
    SQLiteFlowPersistence,
    getSQLiteFlowPersistence,

    // LangGraph checkpointer
    SqlJsCheckpointer,
    createSqlJsCheckpointer,
    getSqlJsCheckpointer
};
