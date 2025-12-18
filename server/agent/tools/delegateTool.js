/**
 * Delegate Tool - Sub-Agent Spawning
 * 
 * Adapted from DeepAgents' SubAgentMiddleware pattern.
 * Creates a "task" tool that spawns isolated sub-agents for complex tasks.
 * 
 * Key benefits:
 * - Isolates complex tasks to prevent context bloat
 * - Enables parallel execution of independent tasks
 * - Each sub-agent returns a synthesized result
 * 
 * @module agent/tools/delegateTool
 */

const { DynamicStructuredTool } = require('@langchain/core/tools');
const { z } = require('zod');
const { createNamespaceLogger } = require('../../utils/logger');
const { agentEventBus, AgentEvents } = require('../../utils/eventBus');

const logger = createNamespaceLogger('DelegateTool');

/**
 * Available sub-agent types
 * Each type has a specific focus and tool access
 */
const SUB_AGENT_TYPES = {
    'general': {
        name: 'general',
        description: 'General-purpose agent for complex multi-step tasks. Has full capabilities.',
        systemPrompt: `You are a focused sub-agent completing an isolated task.
Complete the task thoroughly and return a clear, concise result.
You have access to all tools as the main agent.`
    },
    'researcher': {
        name: 'researcher',
        description: 'Research agent for deep analysis and information gathering.',
        systemPrompt: `You are a research specialist.
Your task is to thoroughly investigate the given topic and return synthesized findings.
Focus on accuracy and completeness.
Return your findings in a structured format.`
    },
    'excel-expert': {
        name: 'excel-expert',
        description: 'Excel specialist for complex formatting, formulas, and data operations.',
        systemPrompt: `You are an Excel expert specializing in Office.js development.
Your task is to solve complex Excel operations.
Consider:
- Proper use of context.sync()
- 2D array handling for range values
- Conditional formatting API patterns
- Error handling for undefined properties
Return working Office.js code or detailed solutions.`
    }
};

/**
 * Create the delegate/task tool
 * @param {Object} model - LLM model to use for sub-agents
 * @param {Function} executeSubAgent - Function to execute sub-agent graph
 * @returns {DynamicStructuredTool}
 */
function createDelegateTool(model, executeSubAgent = null) {
    // Default executor if none provided
    const executor = executeSubAgent || async function (agentType, task, context) {
        const agent = SUB_AGENT_TYPES[agentType];
        if (!agent) {
            return `Unknown agent type: ${agentType}. Available: ${Object.keys(SUB_AGENT_TYPES).join(', ')}`;
        }

        // For now, simulate sub-agent execution
        // In production, this would create an isolated LangGraph instance
        logger.info(`Sub-agent spawned: ${agentType}`, { task: task.substring(0, 50) });

        agentEventBus.emit({ constructor: { name: 'DelegateTool' } },
            AgentEvents.nodeStarted(`subagent:${agentType}`, context?.correlationId)
        );

        try {
            // Create sub-agent prompt
            const prompt = `${agent.systemPrompt}\n\n## Task\n${task}`;

            // Execute with model
            const response = await model.invoke([{ role: 'user', content: prompt }]);
            const result = response?.content || response?.text || 'Sub-agent completed task.';

            agentEventBus.emit({ constructor: { name: 'DelegateTool' } },
                AgentEvents.nodeCompleted(`subagent:${agentType}`, context?.correlationId, 0)
            );

            return result;
        } catch (error) {
            agentEventBus.emit({ constructor: { name: 'DelegateTool' } },
                AgentEvents.nodeFailed(`subagent:${agentType}`, context?.correlationId, error)
            );
            return `Sub-agent error: ${error.message}`;
        }
    };

    // Build agent descriptions for prompt
    const agentDescriptions = Object.entries(SUB_AGENT_TYPES)
        .map(([type, agent]) => `- ${type}: ${agent.description}`)
        .join('\n');

    return new DynamicStructuredTool({
        name: 'task',
        description: `Launch a sub-agent to handle complex, multi-step independent tasks.

Available agent types:
${agentDescriptions}

## When to use:
- Complex research or analysis that needs isolated context
- Multi-step tasks that would bloat the main conversation
- Parallel execution of independent tasks
- Tasks requiring specialized focus (Excel operations, research)

## When NOT to use:
- Simple, single-step operations
- Tasks requiring user interaction
- Operations that depend on previous conversation context

The sub-agent will complete the task and return a synthesized result.`,

        schema: z.object({
            task: z.string().describe('Detailed description of the task for the sub-agent'),
            agentType: z.enum(['general', 'researcher', 'excel-expert'])
                .describe('Type of sub-agent to spawn')
                .default('general')
        }),

        func: async ({ task, agentType }) => {
            logger.info(`Task tool invoked: ${agentType}`, { task: task.substring(0, 100) });
            return await executor(agentType, task, {});
        }
    });
}

/**
 * Get the list of available sub-agent types
 */
function getSubAgentTypes() {
    return SUB_AGENT_TYPES;
}

module.exports = {
    createDelegateTool,
    getSubAgentTypes,
    SUB_AGENT_TYPES
};
