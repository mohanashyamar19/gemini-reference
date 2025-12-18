/**
 * Custom Hook: useChatStream
 * Encapsulates all streaming logic
 * Mirrors backend's service layer
 */

import { useReducer, useCallback } from 'react';
import { streamChatRequest, resumeGraph } from '../../shared/apiClient';
import { executeScript } from '../../feature-agent/executor/runtime';
import Logger from '../../shared/Logger';
import { initialChatState, chatReducer, ChatActions } from '../state/chatState';

const NS = "useChatStream";

export function useChatStream() {
    const [state, dispatch] = useReducer(chatReducer, initialChatState);

    /**
     * Send a message and start streaming
     */
    const sendMessage = useCallback(async (userMessage) => {
        // Add user message
        dispatch({
            type: ChatActions.ADD_MESSAGE,
            payload: { role: "user", content: userMessage }
        });

        // Start streaming
        dispatch({ type: ChatActions.START_STREAMING });

        Logger.info(NS, "User message sent", { message: userMessage });

        try {
            // Build context (last 10 messages)
            const recentMessages = [...state.messages, { role: "user", content: userMessage }].slice(-10);

            // Start streaming
            const abort = await streamChatRequest(recentMessages, {
                onStatus: (message, type = "neutral") => {
                    dispatch({
                        type: ChatActions.UPDATE_STATUS,
                        payload: { message, type }
                    });
                },

                onPlan: (plan) => {
                    dispatch({
                        type: ChatActions.UPDATE_PLAN,
                        payload: plan
                    });
                },

                onCode: (code) => {
                    dispatch({
                        type: ChatActions.UPDATE_CODE,
                        payload: code
                    });
                },

                onComplete: (code, metadata) => {
                    Logger.info(NS, "Stream completed");

                    // Dispatch completion - the reducer will check if there's a plan
                    dispatch({
                        type: ChatActions.COMPLETE_STREAMING,
                        payload: { code, metadata }
                    });
                },

                onError: (error) => {
                    Logger.error(NS, "Stream error", { error: error.message });
                    dispatch({
                        type: ChatActions.ADD_MESSAGE,
                        payload: { role: "error", content: "Error: " + error.message }
                    });
                    dispatch({ type: ChatActions.STOP_STREAMING });
                },

                // HITL Callbacks
                onApprovalRequired: (plan, threadId, message) => {
                    Logger.info(NS, "Approval required", { threadId, planSteps: plan?.length });
                    dispatch({
                        type: ChatActions.SET_THREAD_ID,
                        payload: threadId
                    });
                    dispatch({
                        type: ChatActions.WAIT_FOR_APPROVAL,
                        payload: { plan, threadId, message }
                    });
                },

                onThreadId: (threadId) => {
                    Logger.info(NS, "Thread ID received", { threadId });
                    dispatch({
                        type: ChatActions.SET_THREAD_ID,
                        payload: threadId
                    });
                },

                // DeepSeek Thinking Callback
                onThinking: (content, node) => {
                    Logger.info(NS, "Thinking content received", { node, contentLength: content?.length });
                    dispatch({
                        type: ChatActions.UPDATE_THINKING,
                        payload: { content, node }
                    });
                }
            });

            // Store abort controller
            dispatch({
                type: ChatActions.SET_ABORT_CONTROLLER,
                payload: abort
            });

        } catch (error) {
            Logger.error(NS, "Stream initialization failed", { error: error.message });
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "error", content: "Error: " + error.message }
            });
            dispatch({ type: ChatActions.STOP_STREAMING });
        }
    }, [state.messages]);

    /**
     * Cancel streaming
     */
    const cancelStream = useCallback(() => {
        if (state.abortController) {
            state.abortController();
            dispatch({ type: ChatActions.STOP_STREAMING });
            Logger.info(NS, "Stream cancelled by user");
        }
    }, [state.abortController]);

    /**
     * Execute generated code
     */
    const executeCode = useCallback(async () => {
        if (!state.streaming.finalResult?.code) return;

        dispatch({ type: ChatActions.START_EXECUTION });

        const result = await executeScript(state.streaming.finalResult.code);

        if (result.success) {
            dispatch({ type: ChatActions.EXECUTION_SUCCESS });
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "system", content: "✅ Execution Successful!" }
            });
        } else {
            dispatch({
                type: ChatActions.EXECUTION_ERROR,
                payload: result.error
            });
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "error", content: "Execution Failed: " + result.error }
            });
        }
    }, [state.streaming.finalResult]);

    /**
     * Update input
     */
    const setInput = useCallback((value) => {
        dispatch({
            type: ChatActions.SET_INPUT,
            payload: value
        });
    }, []);

    /**
     * HITL: Approve plan and resume graph
     */
    const approvePlan = useCallback(async (threadId) => {
        Logger.info(NS, "Approving plan", { threadId });
        dispatch({ type: ChatActions.APPROVE_PLAN });

        try {
            // resumeGraph now handles SSE streaming internally
            await resumeGraph(threadId, "approve", null, {
                onStatus: (message, type) => dispatch({ type: ChatActions.UPDATE_STATUS, payload: { message, type } }),
                onPlan: (plan) => dispatch({ type: ChatActions.UPDATE_PLAN, payload: plan }),
                onCode: (code) => dispatch({ type: ChatActions.UPDATE_CODE, payload: code }),
                onComplete: (code, metadata) => dispatch({ type: ChatActions.COMPLETE_STREAMING, payload: { code, metadata } }),
                onError: (error) => {
                    Logger.error(NS, "Resume stream error", { error: error.message });
                    dispatch({ type: ChatActions.STOP_STREAMING });
                }
            });
        } catch (error) {
            Logger.error(NS, "Approve plan failed", { error: error.message });
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "error", content: "Failed to resume after approval" }
            });
        }
    }, []);

    /**
     * HITL: Edit plan and resume graph with changes
     */
    const editPlan = useCallback(async (threadId, editedPlan) => {
        Logger.info(NS, "Editing plan", { threadId, steps: editedPlan.length });
        dispatch({ type: ChatActions.EDIT_PLAN });

        try {
            // resumeGraph now handles SSE streaming internally
            await resumeGraph(threadId, "edit", editedPlan, {
                onStatus: (message, type) => dispatch({ type: ChatActions.UPDATE_STATUS, payload: { message, type } }),
                onPlan: (plan) => dispatch({ type: ChatActions.UPDATE_PLAN, payload: plan }),
                onCode: (code) => dispatch({ type: ChatActions.UPDATE_CODE, payload: code }),
                onComplete: (code, metadata) => dispatch({ type: ChatActions.COMPLETE_STREAMING, payload: { code, metadata } }),
                onError: (error) => {
                    Logger.error(NS, "Resume stream error", { error: error.message });
                    dispatch({ type: ChatActions.STOP_STREAMING });
                }
            });
        } catch (error) {
            Logger.error(NS, "Edit plan failed", { error: error.message });
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "error", content: "Failed to resume with edited plan" }
            });
        }
    }, []);

    /**
     * HITL: Reject plan and end workflow
     */
    const rejectPlan = useCallback(async (threadId) => {
        Logger.info(NS, "Rejecting plan", { threadId });
        dispatch({ type: ChatActions.REJECT_PLAN });

        try {
            await resumeGraph(threadId, "reject");
            dispatch({
                type: ChatActions.ADD_MESSAGE,
                payload: { role: "system", content: "Plan rejected. You can start a new request." }
            });
        } catch (error) {
            Logger.error(NS, "Reject plan failed", { error: error.message });
        }
    }, []);

    return {
        state,
        dispatch,  // Export dispatch for advanced use
        actions: {
            sendMessage,
            cancelStream,
            executeCode,
            setInput,
            approvePlan,
            editPlan,
            rejectPlan
        }
    };
}
