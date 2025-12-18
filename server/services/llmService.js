/**
 * LLM Service - Level 5 Plan-and-Execute Brain
 * Universal AI brain supporting multiple providers (Gemini, DeepSeek, OpenRouter)
 * Implements Architect → Developer → Critic workflow
 * 
 * Uses modelService for centralized model configuration.
 */

const { HumanMessage, SystemMessage, AIMessage } = require("@langchain/core/messages");
const { Level5AgentGraph } = require("../agent/graph");
const modelService = require("./modelService");
const { createNamespaceLogger, logGraphExecution } = require("../utils/logger");

class LLMService {
    constructor() {
        // Use modelService for centralized model selection
        // Default to 'standard' tier for the main service
        this.model = modelService.getModelForTask('developer');

        // Store config for reference
        const config = modelService.getTierConfig('standard');
        this.provider = config.provider;

        this.logger = createNamespaceLogger("LLM");
        this.logger.info("LLM Service initialized with modelService", {
            provider: config.provider,
            model: config.model,
            tier: 'standard'
        });
    }

    /**
     * Get a model for a specific task type
     * @param {string} taskName - Task name (router, architect, developer, etc.)
     * @returns {Object} LangChain model instance
     */
    getModelForTask(taskName) {
        return modelService.getModelForTask(taskName);
    }





    /**
     * STREAMING VERSION: Real-time event streaming for transparent agent execution
     * Yields structured SSE events as the graph executes
     * @param {Array} messages - Chat messages from client
     * @param {string} appContext - Application context for prompt selection ('excel', 'word', 'general')
     * @param {string} correlationId - Correlation ID for tracking
     * @yields {Object} SSE events: { event: string, data: any }
     */
    async *streamChat(messages, appContext = 'excel', correlationId = null) {
        const startTime = Date.now();
        try {
            this.logger.info("Initializing Level 5 Plan-and-Execute Stream", { correlationId, appContext, provider: this.provider });
            yield { event: 'SYSTEM', data: { status: 'Initializing agent workflow...', correlationId, provider: this.provider } };

            // 1. Separate the pieces from the client data
            const systemMessages = messages.filter(m => m.role === "system");
            const conversationMessages = messages.filter(m => m.role !== "system");

            // 2. Prepare the Excel Context
            const excelContext = systemMessages.map(m => m.content).join("\n");

            // 3. Guarantee Order: System -> History -> Last User Message
            // CTO FIX ADAPTATION: We use HumanMessage for context to prevent "Single System Message" errors 
            // when nodes prepend their own personas. Safe and robust.
            const historyMessages = conversationMessages.map(m =>
                m.role === "user" ? new HumanMessage(m.content) : new AIMessage(m.content)
            );

            // Create a clear separation for the LLM
            const contextHeader = new HumanMessage(`[CURRENT EXCEL CONTEXT]:\n${excelContext}\n\n[CONVERSATION START]`);

            // The final array starts with the Context (as Human) and then the full history
            const initialMessages = [
                contextHeader,
                ...historyMessages
            ];

            // 4. Create Level 5 Graph
            const graphRunner = new Level5AgentGraph(this.model, correlationId).build();

            // 5. Stream with HITL support (requires thread_id for interruption)
            const threadId = `thread_${correlationId}`;
            const config = {
                configurable: { thread_id: threadId },
                recursionLimit: 15,
                streamMode: "values"
            };

            const stream = await graphRunner.stream(
                {
                    messages: initialMessages,
                    correlationId
                },
                config
            );

            let finalState = null;
            let currentNode = null;

            // 6. Process each state snapshot from the graph stream
            for await (const event of stream) {
                // Determine current node and yield events

                // Track the full state for final extraction
                finalState = { ...finalState, ...event };

                // Check which fields changed to infer current node

                if (event.plan && !currentNode) {
                    currentNode = 'architect';

                    // Emit THINKING event if DeepSeek reasoning is available
                    if (event.thinking) {
                        yield {
                            event: 'THINKING',
                            data: {
                                content: event.thinking,
                                node: 'architect',
                                correlationId
                            }
                        };
                    }

                    // Emulate Tool Start for Vibe Coding UI
                    yield { event: 'TOOL_START', data: { name: 'sequential-thinking' } };

                    yield {
                        event: 'NODE_START',
                        data: {
                            node: 'architect',
                            status: '🧠 Planning implementation strategy...',
                            correlationId
                        }
                    };

                    yield {
                        event: 'PLAN_CREATED',
                        data: {
                            plan: event.plan,
                            correlationId
                        }
                    };

                    // HITL: Check for interruption immediately after plan creation
                    try {
                        const currentState = await graphRunner.getState(config);
                        if (currentState.next && currentState.next.length > 0 && currentState.next.includes('planReview')) {
                            this.logger.info("HITL interruption detected after plan creation", {
                                correlationId,
                                threadId: config.configurable.thread_id
                            });
                            yield {
                                event: 'PLAN_REVIEW',
                                data: {
                                    plan: event.plan,
                                    threadId: config.configurable.thread_id,
                                    status: 'waiting_for_user'
                                }
                            };
                            return; // Stop streaming here, wait for user approval
                        }
                    } catch (checkError) {
                        this.logger.error("State check failed after plan creation", {
                            correlationId,
                            error: checkError.message
                        });
                    }
                }
                else if (event.code && (currentNode === 'architect' || currentNode === 'critic')) {
                    currentNode = 'developer';
                    // If we just came from critic with feedback, it's a retry
                    const isRetry = event.iterations > 1;
                    const status = isRetry
                        ? `💻 Refining code (iteration ${event.iterations})...`
                        : `💻 Writing code (iteration ${event.iterations || 1})...`;

                    // Emulate Tool Output (Plan done)
                    if (currentNode === 'architect') {
                        yield { event: 'TOOL_OUTPUT', data: { result: 'Plan created.' } };
                    }

                    yield {
                        event: 'NODE_START',
                        data: {
                            node: 'developer',
                            status: status,
                            iteration: event.iterations,
                            correlationId
                        }
                    };

                    yield {
                        event: 'CODE_GENERATED',
                        data: {
                            code: event.code,
                            iteration: event.iterations,
                            correlationId
                        }
                    };
                }
                else if (event.feedback && currentNode === 'developer') {
                    currentNode = 'critic';
                    const approved = event.feedback === 'APPROVED';

                    yield {
                        event: 'NODE_START',
                        data: {
                            node: 'critic',
                            status: '🔍 Reviewing code quality...',
                            correlationId
                        }
                    };

                    yield {
                        event: 'CODE_REVIEWED',
                        data: {
                            approved,
                            feedback: event.feedback,
                            correlationId
                        }
                    };

                    if (approved) {
                        yield {
                            event: 'WORKFLOW_COMPLETE',
                            data: {
                                status: '✅ Code approved and ready for execution',
                                correlationId
                            }
                        };
                    } else {
                        yield {
                            event: 'RETRY_NEEDED',
                            data: {
                                status: '🔄 Refining code based on feedback...',
                                feedback: event.feedback,
                                correlationId
                            }
                        };
                    }
                }
            }

            // HITL: Check for graph interruption
            try {
                const state = await graphRunner.getState(config);
                if (state.next && state.next.length > 0) {
                    this.logger.info("Graph interrupted", { correlationId, threadId: config.configurable.thread_id });
                    yield { event: 'WAIT_FOR_APPROVAL', data: { plan: finalState.plan, threadId: config.configurable.thread_id } };
                    return;
                }
            } catch (e) { this.logger.warn("State check failed", { correlationId, error: e.message }); }

            // 7. Yield Final Result
            if (finalState && finalState.code) {
                const durationMs = Date.now() - startTime;

                // Final success event
                yield {
                    event: 'FINAL_RESULT',
                    data: {
                        code: finalState.code,
                        metadata: {
                            iterations: finalState.iterations,
                            durationMs,
                            feedback: finalState.feedback
                        },
                        correlationId
                    }
                };

                // CT0 Requirement: Explicit Stream Complete
                yield { event: 'STREAM_COMPLETE', data: { correlationId } };

                this.logger.info("Level 5 stream completed", {
                    correlationId,
                    iterations: finalState.iterations,
                    durationMs
                });
            } else {
                // Should not happen in standard flow
            }

        } catch (error) {
            const durationMs = Date.now() - startTime;
            this.logger.error("Level 5 stream failed", {
                correlationId,
                durationMs,
                error: error.message,
                stack: error.stack
            });

            // Yield error event
            yield {
                event: 'ERROR',
                data: {
                    message: error.message,
                    correlationId
                }
            };
        }
    }

    /**
     * Resume Graph After User Decision (HITL)
     */
    async *resumeGraph(threadId, userCommand, userEditedPlan, correlationId) {
        this.logger.info("Resuming interrupted graph", {
            correlationId,
            threadId,
            userCommand
        });


        try {
            const config = {
                configurable: { thread_id: threadId },
                recursionLimit: 15,
                streamMode: "values"
            };

            // Create graph instance (same as in streamChat)
            const graphRunner = new Level5AgentGraph(this.model, correlationId).build();

            // Update graph state with user decision
            const stateUpdate = { userCommand, correlationId };
            if (userEditedPlan) stateUpdate.userEditedPlan = userEditedPlan;

            await graphRunner.updateState(config, stateUpdate);

            // Resume execution from interruption point
            const stream = await graphRunner.stream(null, config);

            this.logger.info("Resume stream started", { correlationId, threadId });

            let currentNode = null;

            for await (const event of stream) {
                this.logger.debug("Resume stream event", {
                    correlationId,
                    hasCode: !!event.code,
                    hasFeedback: !!event.feedback,
                    iterations: event.iterations
                });

                // DEVELOPER NODE STARTED (after plan approval)
                if (event.code && !currentNode) {
                    currentNode = 'developer';
                    yield {
                        event: 'NODE_START',
                        data: {
                            node: 'developer',
                            status: `💻 Writing code (iteration ${event.iterations || 1})...`,
                            iteration: event.iterations || 1,
                            correlationId
                        }
                    };
                }

                // CODE GENERATED (from developer node)
                if (event.code) {
                    yield {
                        event: 'CODE_GENERATED',
                        data: {
                            code: event.code,
                            iteration: event.iterations || 1,
                            correlationId
                        }
                    };
                }

                // CRITIC NODE STARTED (after code generation)
                if (event.feedback && currentNode === 'developer') {
                    currentNode = 'critic';
                    yield {
                        event: 'NODE_START',
                        data: {
                            node: 'critic',
                            status: '🔍 Reviewing code quality...',
                            correlationId
                        }
                    };
                }

                // CODE REVIEWED (with approval status)
                if (event.feedback) {
                    const approved = event.feedback === "APPROVED";

                    yield {
                        event: 'CODE_REVIEWED',
                        data: {
                            approved,
                            feedback: event.feedback,
                            correlationId
                        }
                    };

                    // CODE APPROVED - final success
                    if (approved) {
                        yield {
                            event: 'CODE_APPROVED',
                            data: {
                                code: event.code,
                                correlationId
                            }
                        };

                        yield {
                            event: 'WORKFLOW_COMPLETE',
                            data: {
                                status: '✅ Code approved and ready for execution',
                                correlationId
                            }
                        };
                    } else {
                        // Not approved - will retry
                        yield {
                            event: 'RETRY_NEEDED',
                            data: {
                                status: '🔄 Refining code based on feedback...',
                                feedback: event.feedback,
                                correlationId
                            }
                        };
                    }
                }
            }

            this.logger.info("Resume stream completed", { correlationId });
        } catch (error) {
            this.logger.error("Resume graph failed", { correlationId, error: error.message });

            // Emit error event
            yield {
                event: 'ERROR',
                data: {
                    message: error.message,
                    correlationId
                }
            };

            throw error;
        }
    }
}


// Singleton Pattern
let instance = null;
module.exports = {
    getLLMService: () => {
        if (!instance) {
            instance = new LLMService();
        }
        return instance;
    },
    // Backward compatibility alias
    getGeminiService: () => {
        console.warn('getGeminiService() is deprecated, use getLLMService() instead');
        return module.exports.getLLMService();
    },
};
