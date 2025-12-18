/**
 * Deep Inconsistency Analysis Script
 * Checks: singletons, logging, error handling, exports, async patterns
 */

const fs = require('fs');
const path = require('path');

const dirs = ['memory', 'persistence', 'knowledge', 'services', 'agent/nodes', 'agent/tools', 'utils'];

console.log('=== DEEP INCONSISTENCY ANALYSIS ===\n');

const issues = [];

// 1. SINGLETON PATTERN ANALYSIS
console.log('1. SINGLETON PATTERN');
console.log('-'.repeat(40));
dirs.forEach(d => {
    try {
        fs.readdirSync(d).filter(f => f.endsWith('.js') && f !== 'index.js').forEach(f => {
            const c = fs.readFileSync(path.join(d, f), 'utf8');
            const hasSingleton = c.includes('let instance = null');
            const hasGetterFunc = /function get\w+\(/.test(c);
            const hasClass = /class \w+/.test(c);

            if (hasClass && !hasSingleton) {
                console.log(`⚠️  ${d}/${f} - class without singleton`);
                issues.push({ file: `${d}/${f}`, type: 'singleton', issue: 'class without singleton pattern' });
            } else if (hasSingleton) {
                console.log(`✅ ${d}/${f}`);
            }
        });
    } catch (e) { }
});

// 2. LOGGER USAGE
console.log('\n2. LOGGER USAGE');
console.log('-'.repeat(40));
dirs.forEach(d => {
    try {
        fs.readdirSync(d).filter(f => f.endsWith('.js') && f !== 'index.js').forEach(f => {
            const c = fs.readFileSync(path.join(d, f), 'utf8');
            const hasLogger = c.includes('createNamespaceLogger');
            const hasConsoleLog = c.includes('console.log');

            if (!hasLogger && c.length > 500) {
                console.log(`❌ ${d}/${f} - no logger`);
                issues.push({ file: `${d}/${f}`, type: 'logger', issue: 'missing createNamespaceLogger' });
            } else if (hasConsoleLog) {
                console.log(`⚠️  ${d}/${f} - has console.log`);
                issues.push({ file: `${d}/${f}`, type: 'logger', issue: 'uses console.log instead of logger' });
            } else if (hasLogger) {
                console.log(`✅ ${d}/${f}`);
            }
        });
    } catch (e) { }
});

// 3. ERROR HANDLING
console.log('\n3. ERROR HANDLING');
console.log('-'.repeat(40));
dirs.forEach(d => {
    try {
        fs.readdirSync(d).filter(f => f.endsWith('.js') && f !== 'index.js').forEach(f => {
            const c = fs.readFileSync(path.join(d, f), 'utf8');
            const asyncFuncs = (c.match(/async\s+\w+/g) || []).length;
            const tryBlocks = (c.match(/try\s*\{/g) || []).length;
            const catchBlocks = (c.match(/catch\s*\(/g) || []).length;

            if (asyncFuncs > 0 && tryBlocks === 0) {
                console.log(`❌ ${d}/${f} - ${asyncFuncs} async funcs, no try/catch`);
                issues.push({ file: `${d}/${f}`, type: 'error', issue: 'async functions without try/catch' });
            } else if (tryBlocks !== catchBlocks) {
                console.log(`⚠️  ${d}/${f} - try/catch mismatch (${tryBlocks}/${catchBlocks})`);
            } else {
                console.log(`✅ ${d}/${f} - try:${tryBlocks} catch:${catchBlocks}`);
            }
        });
    } catch (e) { }
});

// 4. EXPORT CONSISTENCY
console.log('\n4. EXPORT PATTERNS');
console.log('-'.repeat(40));
dirs.forEach(d => {
    try {
        fs.readdirSync(d).filter(f => f.endsWith('.js') && f !== 'index.js').forEach(f => {
            const c = fs.readFileSync(path.join(d, f), 'utf8');
            const hasModuleExports = c.includes('module.exports');
            const hasDefaultExport = c.includes('exports.default');
            const exportsMatch = c.match(/module\.exports\s*=\s*\{([^}]+)\}/s);

            if (!hasModuleExports) {
                console.log(`❌ ${d}/${f} - no module.exports`);
                issues.push({ file: `${d}/${f}`, type: 'exports', issue: 'missing module.exports' });
            } else {
                const exportCount = exportsMatch ? (exportsMatch[1].match(/\w+/g) || []).length : 0;
                console.log(`✅ ${d}/${f} - ${exportCount} exports`);
            }
        });
    } catch (e) { }
});

// 5. JSDOC COVERAGE
console.log('\n5. JSDOC DOCUMENTATION');
console.log('-'.repeat(40));
dirs.forEach(d => {
    try {
        fs.readdirSync(d).filter(f => f.endsWith('.js') && f !== 'index.js').forEach(f => {
            const c = fs.readFileSync(path.join(d, f), 'utf8');
            const funcs = (c.match(/async\s+\w+|function\s+\w+/g) || []).length;
            const jsdocs = (c.match(/\/\*\*[\s\S]*?\*\//g) || []).length;
            const coverage = funcs > 0 ? Math.round((jsdocs / funcs) * 100) : 100;

            if (coverage < 50) {
                console.log(`⚠️  ${d}/${f} - ${jsdocs}/${funcs} documented (${coverage}%)`);
                issues.push({ file: `${d}/${f}`, type: 'docs', issue: `low JSDoc coverage: ${coverage}%` });
            } else {
                console.log(`✅ ${d}/${f} - ${jsdocs}/${funcs} documented (${coverage}%)`);
            }
        });
    } catch (e) { }
});

// SUMMARY
console.log('\n' + '='.repeat(50));
console.log('SUMMARY');
console.log('='.repeat(50));
console.log(`Total issues found: ${issues.length}`);

const byType = {};
issues.forEach(i => {
    byType[i.type] = (byType[i.type] || 0) + 1;
});
Object.entries(byType).forEach(([type, count]) => {
    console.log(`  ${type}: ${count}`);
});

if (issues.length > 0) {
    console.log('\nDETAILED ISSUES:');
    issues.forEach((i, idx) => {
        console.log(`${idx + 1}. [${i.type}] ${i.file}: ${i.issue}`);
    });
}
