/**
 * API Client for Excel Agent
 * Handles communication with the backend server.
 */

import Logger from "./Logger";
import { v4 as uuidv4 } from "uuid";

const BASE_URL = "http://localhost:4000/api/chat";

/**
 * The Heavy Agent Chat (Layer 1)
 * Sends full history, gets full reasoning + code.
 * @param {Array} messages - Chat history array
 * @returns {Promise<string>} Agent response
 */
export async function sendChatRequest(messages) {
    const correlationId = uuidv4();
    Logger.setCorrelationId(correlationId);

    try {
        Logger.info("API", "Sending chat request", { correlationId, messageCount: messages.length });

        const response = await fetch(BASE_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Correlation-ID": correlationId
            },
            body: JSON.stringify({ messages }),
        });

        if (!response.ok) {
            throw new Error(`Server Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();

        Logger.info("API", "Received chat response", {
            correlationId,
            responseLength: data.response?.length
        });

        return data.response;
    } catch (error) {
        Logger.error("API", "Chat request failed", { correlationId, error: error.message });
        throw error;
    }
}

/**
 * STREAMING VERSION: Real-time chat with Server-Sent Events
 * Uses fetch with ReadableStream to parse SSE events from the backend
 * @param {Array} messages - Chat messages
 * @param {Object} callbacks - Event handlers
 * @param {Function} callbacks.onStatus - Called with status updates (e.g., "Planning...")
 * @param {Function} callbacks.onPlan - Called when plan is created
 * @param {Function} callbacks.onCode - Called when code is generated
 * @param {Function} callbacks.onComplete - Called when streaming completes with final code
 * @param {Function} callbacks.onError - Called on errors
 * @returns {Function} abort function to cancel the stream
 */
export async function streamChatRequest(messages, callbacks) {
    const correlationId = uuidv4();
    Logger.setCorrelationId(correlationId);

    const {
        onStatus = () => { },
        onPlan = () => { },
        onCode = () => { },
        onComplete = () => { },
        onError = () => { },
        onApprovalRequired = () => { },
        onThreadId = () => { },
        onThinking = () => { }
    } = callbacks;

    let aborted = false;
    const abortController = new AbortController();

    try {
        Logger.info("API", "Starting SSE stream", { correlationId, messageCount: messages.length });
        onStatus("Connecting to agent...");

        const response = await fetch(BASE_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Correlation-ID": correlationId
            },
            body: JSON.stringify({ messages }),
            signal: abortController.signal
        });

        if (!response.ok) {
            throw new Error(`Server Error: ${response.status} ${response.statusText}`);
        }

        if (!response.body) {
            throw new Error("ReadableStream not supported");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        // Parse SSE stream
        while (!aborted) {
            const { done, value } = await reader.read();

            if (done) {
                Logger.info("API", "Stream completed", { correlationId });
                break;
            }

            // Decode chunk and add to buffer
            buffer += decoder.decode(value, { stream: true });

            // Process complete SSE messages (terminated by \n\n)
            const messages = buffer.split('\n\n');
            buffer = messages.pop() || ''; // Keep incomplete message in buffer

            for (const message of messages) {
                if (!message.trim()) continue;

                // Parse SSE format: "event: TYPE\ndata: JSON"
                const lines = message.split('\n');
                let eventType = 'message'; // Default event type
                let eventData = null;

                for (const line of lines) {
                    if (line.startsWith('event: ')) {
                        eventType = line.substring(7).trim();
                    } else if (line.startsWith('data: ')) {
                        const dataStr = line.substring(6);
                        try {
                            eventData = JSON.parse(dataStr);
                        } catch (e) {
                            Logger.warn("API", "Failed to parse SSE data", { line: dataStr });
                            eventData = { raw: dataStr };
                        }
                    }
                }

                if (eventData) {
                    handleSSEEvent(eventType, eventData, { onStatus, onPlan, onCode, onComplete, onError, onApprovalRequired, onThreadId, onThinking }, correlationId);
                }
            }
        }

    } catch (error) {
        if (!aborted) {
            Logger.error("API", "Stream failed", { correlationId, error: error.message });
            onError(error);
        }
    }

    // Return abort function
    return () => {
        aborted = true;
        abortController.abort();
        Logger.info("API", "Stream aborted by user", { correlationId });
    };
}

/**
 * Resume Graph After User Decision (HITL)
 * Sends user command (approve/edit/reject) to resume paused graph
 * Handles SSE streaming internally (same pattern as streamChatRequest)
 */
export async function resumeGraph(threadId, userCommand, editedPlan = null, callbacks = {}) {
    const correlationId = uuidv4();
    Logger.setCorrelationId(correlationId);

    const {
        onStatus = () => { },
        onPlan = () => { },
        onCode = () => { },
        onComplete = () => { },
        onError = () => { },
        onApprovalRequired = () => { },
        onThreadId = () => { }
    } = callbacks;

    try {
        Logger.info("API", "Resuming graph with user command", {
            correlationId,
            threadId,
            userCommand,
            hasEditedPlan: !!editedPlan
        });

        const response = await fetch(BASE_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-Correlation-ID": correlationId
            },
            body: JSON.stringify({
                threadId,
                userCommand,
                userEditedPlan: editedPlan
            })
        });

        if (!response.ok) {
            throw new Error(`Server Error: ${response.status} ${response.statusText}`);
        }

        Logger.info("API", "Graph resume request sent", { correlationId, threadId });

        // Process SSE stream (same as streamChatRequest)
        if (response.body) {
            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';

            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    Logger.info("API", "Resume stream completed", { correlationId });
                    break;
                }

                buffer += decoder.decode(value, { stream: true });
                const messages = buffer.split('\n\n');
                buffer = messages.pop() || '';

                for (const message of messages) {
                    if (!message.trim()) continue;

                    const lines = message.split('\n');
                    let eventType = 'message';
                    let eventData = null;

                    for (const line of lines) {
                        if (line.startsWith('event: ')) {
                            eventType = line.substring(7).trim();
                        } else if (line.startsWith('data: ')) {
                            try {
                                eventData = JSON.parse(line.substring(6));
                            } catch (e) {
                                eventData = { raw: line.substring(6) };
                            }
                        }
                    }

                    if (eventData) {
                        handleSSEEvent(eventType, eventData, { onStatus, onPlan, onCode, onComplete, onError, onApprovalRequired, onThreadId }, correlationId);
                    }
                }
            }
        }

    } catch (error) {
        Logger.error("API", "Resume graph failed", {
            correlationId,
            error: error.message
        });
        onError(error);
        throw error;
    }
}

/**
 * Handle different SSE event types
 * @private
 */
// ... (previous imports and code)

function handleSSEEvent(eventType, data, callbacks, correlationId) {
    const { onStatus, onPlan, onCode, onComplete, onError } = callbacks;

    Logger.debug("API", "SSE event received", { correlationId, eventType });

    switch (eventType) {
        case 'CONNECTED':
            if (data.threadId && callbacks.onThreadId) {
                callbacks.onThreadId(data.threadId);
            }
            onStatus("Connected to agent", "success");
            break;

        case 'SYSTEM':
            onStatus(data.status || "Initializing...", "neutral");
            break;

        case 'TOOL_START':
            const toolName = data.name === 'sequential-thinking' ? 'Deep Reasoning' : data.name;
            onStatus(`Agent is using tool: ${toolName}...`, "thinking");
            break;

        case 'TOOL_OUTPUT':
            onStatus("Tool output received. analyzing...", "thinking");
            break;

        case 'NODE_START':
            // Map node names to status types
            let type = "neutral";
            if (data.node?.includes("architect")) type = "planning";
            if (data.node?.includes("developer")) type = "coding";
            if (data.node?.includes("critic")) type = "reviewing";

            onStatus(data.status || `Processing ${data.node}...`, type);
            break;

        case 'THINKING':
            Logger.info("API", "Thinking content received", {
                correlationId,
                node: data.node,
                contentLength: data.content?.length
            });
            if (callbacks.onThinking) {
                callbacks.onThinking(data.content, data.node);
            }
            onStatus("🧠 AI is reasoning...", "thinking");
            break;

        case 'PLAN_CREATED':
            Logger.info("API", "Plan received", { correlationId, planLength: data.plan?.length });
            onPlan(data.plan);
            onStatus("Plan created, starting code generation...", "success");
            break;

        case 'CODE_GENERATED':
            Logger.info("API", "Code received", { correlationId, iteration: data.iteration });
            onCode(data.code, data.iteration);
            // Don't change status here, keep it from NODE_START or generic
            break;

        case 'CODE_REVIEWED':
            if (data.approved) {
                onStatus("Code approved", "success");
            } else {
                onStatus(`Refining code: ${data.feedback}`, "warning");
            }
            break;

        case 'RETRY_NEEDED':
            onStatus(data.status || "Refining code...", "warning");
            break;

        case 'WORKFLOW_COMPLETE':
            onStatus(data.status || "Workflow complete", "success");
            break;

        case 'FINAL_RESULT':
            Logger.info("API", "Final result received", {
                correlationId,
                iterations: data.iterations,
                durationMs: data.durationMs
            });
            onComplete(data.code, data);
            break;

        case 'WAIT_FOR_APPROVAL':
            Logger.info("API", "Plan approval required", {
                correlationId,
                threadId: data.threadId,
                planSteps: data.plan?.length || 0
            });

            if (callbacks.onApprovalRequired) {
                callbacks.onApprovalRequired(data.plan, data.threadId, data.message);
            }

            onStatus("⏸️ Plan ready for review. Please approve or edit.", "neutral");
            break;

        case 'ERROR':
            Logger.error("API", "Stream error event", { correlationId, message: data.message });
            onError(new Error(data.message));
            break;

        case 'STREAM_COMPLETE':
            Logger.info("API", "Stream closed by server", { correlationId });
            break;

        default:
            Logger.warn("API", "Unknown SSE event type", { eventType, data });
    }
}

/**
 * The Fast Track Generation (Layer 2)
 * Used by Custom Functions for sub-second text tasks.
 * @param {string} prompt - The text prompt
 * @returns {Promise<string>} Generated text
 */
export async function generateText(prompt) {
    try {
        const response = await fetch(`${BASE_URL}/generate`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt }),
        });

        if (!response.ok) {
            throw new Error(`Gen AI Error: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return data.response;
    } catch (error) {
        console.error("Text Gen Failed:", error);
        return "Error: AI Service Unavailable";
    }
}

export default { sendChatRequest, streamChatRequest, generateText };
