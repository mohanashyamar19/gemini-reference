import React from 'react';
import { Sparkles, Brain, Code, CheckCircle2 } from 'lucide-react';
import styles from './StreamingUI.module.css';
import '../../../shared/styles/design-tokens.css';

/**
 * Typing Indicator
 * Animated dots showing AI is processing
 */
export function TypingIndicator({ status = "Thinking..." }) {
    return (
        <div className={styles.typingIndicator}>
            <div className={styles.avatar}>
                <Sparkles size={14} />
            </div>
            <div className={styles.typingContent}>
                <div className={styles.dots}>
                    <span className={styles.dot}></span>
                    <span className={styles.dot}></span>
                    <span className={styles.dot}></span>
                </div>
                <span className={styles.status}>{status}</span>
            </div>
        </div>
    );
}

/**
 * Tool Badge
 * Shows which tool the AI is currently using
 */
export function ToolBadge({ toolName, icon: Icon = Brain }) {
    return (
        <div className={styles.toolBadge}>
            <Icon size={14} />
            <span>{toolName}</span>
        </div>
    );
}

/**
 * Progress Steps
 * Visual progress through multi-step workflow
 */
export function ProgressSteps({ steps, currentStep }) {
    return (
        <div className={styles.progressSteps}>
            {steps.map((step, index) => {
                const isActive = index === currentStep;
                const isDone = index < currentStep;

                return (
                    <div
                        key={index}
                        className={`${styles.step} ${isActive ? styles.active : ''} ${isDone ? styles.done : ''}`}
                    >
                        <div className={styles.stepIcon}>
                            {isDone ? (
                                <CheckCircle2 size={16} />
                            ) : (
                                <span className={styles.stepNumber}>{index + 1}</span>
                            )}
                        </div>
                        <span className={styles.stepLabel}>{step}</span>
                        {index < steps.length - 1 && (
                            <div className={styles.stepConnector}></div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

/**
 * Streaming Status Bar
 * Combined component showing current streaming status
 */
export function StreamingStatusBar({ step, tool, showTyping }) {
    const getIcon = () => {
        if (tool === 'sequential-thinking') return Brain;
        if (tool === 'code-generation') return Code;
        return Sparkles;
    };

    return (
        <div className={styles.statusBar}>
            {showTyping && <TypingIndicator status={step} />}
            {tool && <ToolBadge toolName={tool} icon={getIcon()} />}
        </div>
    );
}
