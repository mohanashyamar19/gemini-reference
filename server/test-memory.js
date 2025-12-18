/**
 * Memory System Test
 * 
 * Quick verification that memory system initializes and works correctly.
 * Run with: node server/test-memory.js
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function testMemorySystem() {
    console.log('\n=== Memory System Test ===\n');

    try {
        // Test 1: Long-Term Memory
        console.log('1. Testing Long-Term Memory...');
        const { getLongTermMemory } = require('./memory/longTermMemory');
        const ltm = getLongTermMemory();
        await ltm.initialize();

        // Save a test memory
        await ltm.save({
            taskDescription: 'Bold the header row in the sales report',
            output: 'Applied bold formatting to row 1',
            score: 0.9,
            userId: 'test-user'
        });

        // Search for it
        const results = await ltm.search('bold header', 3);
        console.log(`   ✓ Saved and retrieved ${results.length} memories`);
        console.log(`   Sample: "${results[0]?.task_description || 'none'}"\n`);

        // Test 2: Short-Term Memory
        console.log('2. Testing Short-Term Memory...');
        const { getShortTermMemory } = require('./memory/shortTermMemory');
        const stm = getShortTermMemory();
        await stm.initialize();

        // Save content
        await stm.save('User wants to format the sales column', { type: 'user_intent' });
        await stm.save('Excel has 3 sheets: Sales, Inventory, Summary', { type: 'context' });

        // Search
        const stmResults = await stm.search('sales', 2);
        console.log(`   ✓ Saved 2 items, found ${stmResults.length} matches`);
        console.log(`   Using ${process.env.OPENAI_API_KEY ? 'OpenAI embeddings' : 'fallback text matching'}\n`);

        // Test 3: Entity Memory
        console.log('3. Testing Entity Memory...');
        const { getEntityMemory } = require('./memory/entityMemory');
        const em = getEntityMemory();
        await em.initialize();

        await em.save({
            type: 'sheet',
            name: 'Sales Report',
            value: JSON.stringify({ columns: ['A', 'B', 'C'] }),
            userId: 'test-user'
        });

        const sheets = await em.getByType('sheet', 5);
        console.log(`   ✓ Saved and retrieved ${sheets.length} entities\n`);

        // Test 4: Memory Service (Orchestration)
        console.log('4. Testing Memory Service...');
        const { getMemoryService } = require('./services/memoryService');
        const memService = getMemoryService();
        await memService.initialize();

        // Get unified context
        const context = await memService.getRelevantContext('bold the header', 'test-user');
        console.log(`   ✓ Unified context retrieved:`);
        console.log(`     - Long-term memories: ${context.longTerm.length}`);
        console.log(`     - Short-term memories: ${context.shortTerm.length}`);
        console.log(`     - Has memories: ${context.hasMemories}\n`);

        // Format for prompt
        const formatted = memService.formatForPrompt(context);
        if (formatted) {
            console.log('5. Formatted context for prompt:');
            console.log('---');
            console.log(formatted.substring(0, 300) + '...');
            console.log('---\n');
        }

        console.log('=== All Tests Passed ✓ ===\n');

        // Check database files
        const fs = require('fs');
        const dataDir = path.join(__dirname, 'data');
        console.log('Database files:');
        if (fs.existsSync(dataDir)) {
            fs.readdirSync(dataDir).forEach(file => {
                const stats = fs.statSync(path.join(dataDir, file));
                console.log(`  - ${file} (${(stats.size / 1024).toFixed(1)} KB)`);
            });
        }
        console.log('');

    } catch (error) {
        console.error('Test failed:', error);
        process.exit(1);
    }
}

testMemorySystem();
