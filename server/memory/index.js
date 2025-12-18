/**
 * Memory Module Exports
 * 
 * Exports all memory-related classes and functions.
 */

const { LongTermMemory, getLongTermMemory } = require('./longTermMemory');
const { ShortTermMemory, getShortTermMemory } = require('./shortTermMemory');
const { EntityMemory, getEntityMemory } = require('./entityMemory');
const { ExternalMemory, ExternalStorage, InMemoryStorage, getExternalMemory } = require('./externalMemory');

module.exports = {
    LongTermMemory,
    getLongTermMemory,
    ShortTermMemory,
    getShortTermMemory,
    EntityMemory,
    getEntityMemory,
    ExternalMemory,
    ExternalStorage,
    InMemoryStorage,
    getExternalMemory
};
