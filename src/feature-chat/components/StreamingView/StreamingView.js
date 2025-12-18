import React from 'react';
import { StatusBadge } from './StatusBadge';
import { PlanViewer } from './PlanViewer';
import { CodeViewer } from './CodeViewer';
import { ThinkingBubble } from '../ThinkingBubble';

export function StreamingView({ streamingState }) {
    const { statusMessage, statusType, currentPlan, streamingCode, isActive, thinking, isThinking } = streamingState;

    return (
        <div className="flex flex-col gap-1">
            <StatusBadge status={statusMessage} type={statusType} />

            {/* DeepSeek Thinking Panel */}
            {(thinking || isThinking) && (
                <ThinkingBubble content={thinking} isThinking={isThinking} />
            )}

            <PlanViewer plan={currentPlan} isStreaming={isActive} />
            <CodeViewer code={streamingCode} isTyping={isActive} />
        </div>
    );
}

