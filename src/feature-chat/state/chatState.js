/**
 * Chat State Schema
 * Centralized state definition for the chat interface
 * Mirrors backend's agent/state.js approach
 */

export const initialChatState = {
    // Message History
    messages: [
        {
            role: "system",
            content: "Hello! I am your Excel AI Agent. I can write code to analyze data, format sheets, and more. Try asking: 'Highlight the header row'."
        }
    ],

    // User Input
    input: "",

    // Streaming State
    streaming: {
        isActive: false,
        statusMessage: "",
        statusType: "neutral", // neutral, thinking, planning, coding, reviewing, success, warning
        currentPlan: [],  // Changed to array for JSON plans
        streamingCode: "",
        finalResult: null, // { code, metadata }
        isWaitingForApproval: false,  // HITL approval flag
        thinking: "",  // DeepSeek reasoning content
        isThinking: false  // Whether AI is actively reasoning
    },

    // Execution State
    execution: {
        status: "IDLE", // IDLE, RUNNING, SUCCESS, ERROR
        error: null,
        completedSteps: []  // NEW: Track which plan steps were executed
    },

    // Stream Control
    abortController: null,

    // HITL: Thread ID for resuming interrupted graphs
    threadId: null
};

/**
 * State Action Types
 */
export const ChatActions = {
    // Input
    SET_INPUT: 'SET_INPUT',

    // Messages
    ADD_MESSAGE: 'ADD_MESSAGE',
    CLEAR_MESSAGES: 'CLEAR_MESSAGES',

    // Streaming
    START_STREAMING: 'START_STREAMING',
    UPDATE_STATUS: 'UPDATE_STATUS',
    UPDATE_PLAN: 'UPDATE_PLAN',
    UPDATE_CODE: 'UPDATE_CODE',
    COMPLETE_STREAMING: 'COMPLETE_STREAMING',
    STOP_STREAMING: 'STOP_STREAMING',
    UPDATE_THINKING: 'UPDATE_THINKING',  // DeepSeek reasoning

    // HITL Actions
    WAIT_FOR_APPROVAL: 'WAIT_FOR_APPROVAL',
    APPROVE_PLAN: 'APPROVE_PLAN',
    EDIT_PLAN: 'EDIT_PLAN',
    REJECT_PLAN: 'REJECT_PLAN',
    UPDATE_PLAN_STEP: 'UPDATE_PLAN_STEP',
    MARK_STEP_COMPLETE: 'MARK_STEP_COMPLETE',
    SET_THREAD_ID: 'SET_THREAD_ID',  // NEW

    // Execution
    START_EXECUTION: 'START_EXECUTION',
    EXECUTION_SUCCESS: 'EXECUTION_SUCCESS',
    EXECUTION_ERROR: 'EXECUTION_ERROR',

    // Control
    SET_ABORT_CONTROLLER: 'SET_ABORT_CONTROLLER'
};

/**
 * State Reducer
 */
export function chatReducer(state, action) {
    switch (action.type) {
        case ChatActions.SET_INPUT:
            return { ...state, input: action.payload };

        case ChatActions.ADD_MESSAGE:
            return {
                ...state,
                messages: [...state.messages, action.payload]
            };

        case ChatActions.START_STREAMING:
            return {
                ...state,
                input: "",
                streaming: {
                    isActive: true,
                    statusMessage: "Initializing...",
                    statusType: "neutral",
                    currentPlan: "",
                    streamingCode: "",
                    finalResult: null
                },
                execution: {
                    status: "IDLE",
                    error: null
                }
            };

        case ChatActions.UPDATE_STATUS:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    statusMessage: action.payload.message,
                    statusType: action.payload.type || "neutral"
                }
            };

        case ChatActions.UPDATE_PLAN:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    currentPlan: action.payload
                }
            };

        case ChatActions.UPDATE_CODE:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    streamingCode: action.payload
                }
            };

        case ChatActions.UPDATE_THINKING:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    thinking: action.payload.content,
                    isThinking: true
                }
            };

        case ChatActions.COMPLETE_STREAMING:
            // Check if this is a conversational response (no plan)
            const isConversational = !state.streaming.currentPlan;

            if (isConversational) {
                // Add response as a message and clear streaming
                return {
                    ...state,
                    messages: [...state.messages, {
                        role: "assistant",
                        content: action.payload.code
                    }],
                    streaming: {
                        isActive: false,
                        statusMessage: "",
                        statusType: "neutral",
                        currentPlan: "",
                        streamingCode: "",
                        finalResult: null
                    }
                };
            } else {
                // Keep finalResult for code execution
                return {
                    ...state,
                    streaming: {
                        ...state.streaming,
                        isActive: false,
                        statusMessage: "Complete",
                        statusType: "success",
                        finalResult: action.payload
                    }
                };
            }

        case ChatActions.STOP_STREAMING:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    isActive: false,
                    statusMessage: "",
                    statusType: "neutral"
                },
                abortController: null
            };

        case ChatActions.START_EXECUTION:
            return {
                ...state,
                execution: {
                    status: "RUNNING",
                    error: null
                }
            };

        case ChatActions.EXECUTION_SUCCESS:
            return {
                ...state,
                execution: {
                    status: "SUCCESS",
                    error: null
                }
            };

        case ChatActions.EXECUTION_ERROR:
            return {
                ...state,
                execution: {
                    status: "ERROR",
                    error: action.payload
                }
            };

        case ChatActions.SET_ABORT_CONTROLLER:
            return {
                ...state,
                abortController: action.payload
            };

        // ===== HITL CASES =====
        case ChatActions.WAIT_FOR_APPROVAL:
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    isWaitingForApproval: true,
                    isActive: false
                },
                threadId: action.payload.threadId || state.threadId
            };

        case ChatActions.UPDATE_PLAN_STEP:
            const { index, newText } = action.payload;
            const updatedPlan = [...state.streaming.currentPlan];
            updatedPlan[index] = newText;
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    currentPlan: updatedPlan
                }
            };

        case ChatActions.MARK_STEP_COMPLETE:
            return {
                ...state,
                execution: {
                    ...state.execution,
                    completedSteps: [...state.execution.completedSteps, action.payload]
                }
            };

        case ChatActions.APPROVE_PLAN:
        case ChatActions.EDIT_PLAN:
        case ChatActions.REJECT_PLAN:
            // These trigger API calls, state updated in response
            return {
                ...state,
                streaming: {
                    ...state.streaming,
                    isWaitingForApproval: false,
                    isActive: true
                }
            };

        case ChatActions.SET_THREAD_ID:
            return {
                ...state,
                threadId: action.payload
            };

        default:
            return state;
    }
}
