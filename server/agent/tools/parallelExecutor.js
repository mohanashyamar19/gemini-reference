/**
 * Parallel Execution Helper
 * 
 * Enables parallel execution of sub-agents for independent tasks.
 * Adapted from DeepAgents' parallel task spawning pattern.
 * 
 * @module agent/tools/parallelExecutor
 */

const { createNamespaceLogger } = require('../../utils/logger');
const { agentEventBus, AgentEvents } = require('../../utils/eventBus');

const logger = createNamespaceLogger('ParallelExecutor');

/**
 * Execute multiple independent tasks in parallel
 * @param {Array<{task: string, agentType: string}>} tasks - Tasks to execute
 * @param {Function} executor - Sub-agent executor function
 * @param {Object} options - Execution options
 * @returns {Promise<Array>} Results from all tasks
 */
async function executeParallel(tasks, executor, options = {}) {
    const {
        maxConcurrent = 3,
        timeout = 60000,
        correlationId = null
    } = options;

    if (!tasks || tasks.length === 0) {
        return [];
    }

    logger.info(`Starting parallel execution: ${tasks.length} tasks (max ${maxConcurrent} concurrent)`);

    agentEventBus.emit({ constructor: { name: 'ParallelExecutor' } },
        AgentEvents.nodeStarted('parallel_execution', correlationId)
    );

    const startTime = Date.now();
    const results = [];

    // Process tasks in batches
    for (let i = 0; i < tasks.length; i += maxConcurrent) {
        const batch = tasks.slice(i, i + maxConcurrent);

        const batchPromises = batch.map(async ({ task, agentType }, batchIndex) => {
            const taskIndex = i + batchIndex;
            const taskId = `task_${taskIndex}`;

            try {
                // Wrap with timeout
                const result = await Promise.race([
                    executor(agentType, task, { correlationId, taskId }),
                    new Promise((_, reject) =>
                        setTimeout(() => reject(new Error('Task timeout')), timeout)
                    )
                ]);

                return {
                    taskIndex,
                    agentType,
                    task: task.substring(0, 100),
                    status: 'success',
                    result
                };
            } catch (error) {
                logger.error(`Task ${taskIndex} failed:`, error.message);
                return {
                    taskIndex,
                    agentType,
                    task: task.substring(0, 100),
                    status: 'error',
                    error: error.message
                };
            }
        });

        const batchResults = await Promise.all(batchPromises);
        results.push(...batchResults);

        logger.debug(`Completed batch ${Math.floor(i / maxConcurrent) + 1}: ${batchResults.length} tasks`);
    }

    const duration = Date.now() - startTime;
    const successCount = results.filter(r => r.status === 'success').length;

    agentEventBus.emit({ constructor: { name: 'ParallelExecutor' } },
        AgentEvents.nodeCompleted('parallel_execution', correlationId, duration)
    );

    logger.info(`Parallel execution complete: ${successCount}/${tasks.length} succeeded in ${duration}ms`);

    return results;
}

/**
 * Create a parallel task tool for agents
 * @param {Function} singleTaskExecutor - Executor for single tasks
 * @returns {Function} Parallel executor function
 */
function createParallelTaskTool(singleTaskExecutor) {
    return async function parallelTask(tasks, options = {}) {
        return executeParallel(tasks, singleTaskExecutor, options);
    };
}

/**
 * Merge results from parallel execution into a summary
 * @param {Array} results - Results from executeParallel
 * @returns {string} Merged summary
 */
function mergeResults(results) {
    if (!results || results.length === 0) {
        return 'No results to merge.';
    }

    const successful = results.filter(r => r.status === 'success');
    const failed = results.filter(r => r.status === 'error');

    let summary = `## Parallel Execution Summary\n`;
    summary += `- Total tasks: ${results.length}\n`;
    summary += `- Succeeded: ${successful.length}\n`;
    summary += `- Failed: ${failed.length}\n\n`;

    if (successful.length > 0) {
        summary += `### Results\n`;
        successful.forEach((r, i) => {
            summary += `\n**Task ${r.taskIndex + 1}** (${r.agentType}):\n`;
            summary += `${r.result}\n`;
        });
    }

    if (failed.length > 0) {
        summary += `\n### Errors\n`;
        failed.forEach(r => {
            summary += `- Task ${r.taskIndex + 1}: ${r.error}\n`;
        });
    }

    return summary;
}

module.exports = {
    executeParallel,
    createParallelTaskTool,
    mergeResults
};
