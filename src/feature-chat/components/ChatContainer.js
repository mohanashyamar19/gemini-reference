/**
 * ChatContainer - Main Orchestrator with HITL Support
 * Mirrors backend's graph.js role
 * Coordinates all sub-components including plan approval workflow
 */

import React, { useState, useEffect } from 'react';
import { useChatStream } from '../hooks/useChatStream';
import { MessageList } from './MessageList/MessageList';
import { StreamingView } from './StreamingView/StreamingView';
import { PlanViewer } from './StreamingView/PlanViewer';
import { CodeViewer } from './StreamingView/CodeViewer';
import { StatusBadge } from './StreamingView/StatusBadge';
import { ExecutionControl } from './ExecutionControl/ExecutionControl';
import { ExecutionCard } from './ExecutionCard/ExecutionCard';  // NEW
import { InputArea } from './InputArea/InputArea';
import { resumeGraph } from '../../shared/apiClient';
import { executeScript } from '../../feature-agent/executor/runtime';  // NEW
import Logger from '../../shared/Logger';

const NS = "ChatContainer";

export function ChatContainer() {
    const { state, actions, dispatch } = useChatStream();

    // ACTIVE TASK STATE - The Core of the Fix
    const [activeTask, setActiveTask] = useState({
        status: 'idle',  // 'idle', 'review', 'executing', 'completed', 'error'
        code: null,
        plan: null,
        error: null
    });

    const handleSend = () => {
        if (!state.input.trim() || state.streaming.isActive) return;
        actions.sendMessage(state.input);
    };

    // HITL: Approve plan
    const handleApprovePlan = async () => {
        Logger.info(NS, "User approved plan", { threadId: state.threadId });
        try {
            actions.approvePlan(state.threadId);
        } catch (error) {
            Logger.error(NS, "Approve plan failed", { error: error.message });
        }
    };

    // HITL: Edit plan
    const handleEditPlan = async (editedPlan) => {
        Logger.info(NS, "User edited plan", {
            threadId: state.threadId,
            steps: editedPlan.length
        });
        try {
            actions.editPlan(state.threadId, editedPlan);
        } catch (error) {
            Logger.error(NS, "Edit plan failed", { error: error.message });
        }
    };

    // HITL: Reject plan
    const handleRejectPlan = async () => {
        Logger.info(NS, "User rejected plan", { threadId: state.threadId });
        try {
            actions.rejectPlan(state.threadId);
        } catch (error) {
            Logger.error(NS, "Reject plan failed", { error: error.message });
        }
    };

    // Copy code to clipboard
    const handleCopyCode = () => {
        if (state.streaming.finalResult?.code) {
            navigator.clipboard.writeText(state.streaming.finalResult.code);
            Logger.info(NS, "Code copied to clipboard");
        }
    };

    // Retry thinking
    const handleRetry = () => {
        Logger.info(NS, "User requested retry");
        actions.sendMessage("Please re-analyze and improve the previous solution");
    };

    // ===== ACTIVE STATE UI PATTERN =====
    // Detect when code generation completes and switch to Review Mode
    useEffect(() => {
        if (!state.streaming.isActive &&
            !state.streaming.isWaitingForApproval &&
            state.streaming.finalResult?.code &&
            activeTask.status === 'idle') {
            // CRITICAL: Switch to Review Mode instead of just showing code
            Logger.info(NS, "Switching to Review Mode", {
                hasCode: !!state.streaming.finalResult.code,
                hasPlan: !!state.streaming.currentPlan
            });

            setActiveTask({
                status: 'review',
                code: state.streaming.finalResult.code,
                plan: state.streaming.currentPlan,
                error: null
            });
        }
    }, [state.streaming.isActive, state.streaming.finalResult, state.streaming.isWaitingForApproval, activeTask.status, state.streaming.currentPlan]);

    // Handle code execution (The "Run" button)
    const handleExecuteCode = async () => {
        Logger.info(NS, "User approved code execution");

        // 1. Immediate UI feedback
        setActiveTask(prev => ({ ...prev, status: 'executing', error: null }));

        try {
            // 2. Execute the code using the existing runtime
            const result = await executeScript(activeTask.code);

            if (result.success) {
                // 3. Success state
                Logger.info(NS, "Code executed successfully", { output: result.output });
                setActiveTask(prev => ({ ...prev, status: 'completed' }));

                // 4. Add success message to history
                dispatch({
                    type: 'ADD_MESSAGE',
                    payload: {
                        role: 'system',
                        content: `✅ Code executed successfully. ${result.output || ''}`
                    }
                });

                // 5. Auto-collapse after 2 seconds
                setTimeout(() => {
                    setActiveTask({ status: 'idle', code: null, plan: null, error: null });
                }, 2000);
            } else {
                // Execution returned failure
                throw new Error(result.error || 'Execution failed');
            }

        } catch (error) {
            // 6. Error: Keep in review mode with error message
            Logger.error(NS, "Code execution failed", { error: error.message });
            setActiveTask(prev => ({
                ...prev,
                status: 'error',
                error: error.message || 'An error occurred during execution'
            }));
        }
    };

    // Handle code rejection (The "Reject" button)
    const handleRejectCode = () => {
        Logger.info(NS, "User rejected code");
        setActiveTask({ status: 'idle', code: null, plan: null, error: null });

        dispatch({
            type: 'ADD_MESSAGE',
            payload: {
                role: 'system',
                content: 'Code execution cancelled'
            }
        });
    };

    // Check if finalResult contains actual executable code
    const hasExecutableCode = state.streaming.finalResult && state.streaming.currentPlan?.length > 0;
    const hasPlan = state.streaming.currentPlan?.length > 0;

    return (
        <div className="flex flex-col h-[95vh] bg-white">
            <MessageList messages={state.messages} />

            {/* Status Badge */}
            {state.streaming.isActive && (
                <div className="px-4">
                    <StatusBadge
                        status={state.streaming.statusMessage}
                        type={state.streaming.statusType}
                    />
                </div>
            )}

            {/* Plan Viewer with HITL Controls */}
            {hasPlan && (
                <div className="px-4">
                    <PlanViewer
                        plan={state.streaming.currentPlan}
                        isWaitingForApproval={state.streaming.isWaitingForApproval}
                        isStreaming={state.streaming.isActive}
                        statusMessage={state.streaming.statusMessage}
                        onApprove={handleApprovePlan}
                        onEdit={handleEditPlan}
                        onReject={handleRejectPlan}
                        completedSteps={state.execution.completedSteps}
                    />
                </div>
            )}

            {/* Code Viewer (when streaming or final) */}
            {(state.streaming.streamingCode || state.streaming.finalResult?.code) && (
                <div className="px-4">
                    <CodeViewer
                        code={state.streaming.streamingCode || state.streaming.finalResult?.code}
                        isTyping={state.streaming.isActive}
                    />
                </div>
            )}

            {/* ACTIVE STATE UI - ExecutionCard (Review Mode) */}
            {activeTask.status !== 'idle' && (
                <div className="px-4 py-3">
                    <ExecutionCard
                        code={activeTask.code}
                        plan={activeTask.plan}
                        status={activeTask.status}
                        error={activeTask.error}
                        onExecute={handleExecuteCode}
                        onReject={handleRejectCode}
                        onRetry={handleExecuteCode}
                    />
                </div>
            )}

            {/* OLD Execution Control - Keep for fallback */}
            {!state.streaming.isActive &&
                !state.streaming.isWaitingForApproval &&
                hasExecutableCode &&
                activeTask.status === 'idle' && (
                    <div className="px-4">
                        <ExecutionControl
                            code={state.streaming.finalResult?.code}
                            onRun={actions.executeCode}
                            onCopy={handleCopyCode}
                            onRetry={handleRetry}
                            isRunning={state.execution.status === 'RUNNING'}
                        />
                    </div>
                )}

            <InputArea
                value={state.input}
                onChange={actions.setInput}
                onSend={handleSend}
                onCancel={actions.cancelStream}
                isStreaming={state.streaming.isActive || state.streaming.isWaitingForApproval || activeTask.status === 'review' || activeTask.status === 'executing'}
            />
        </div>
    );
}
