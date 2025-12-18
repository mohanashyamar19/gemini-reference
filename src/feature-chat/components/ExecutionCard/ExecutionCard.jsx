/**
 * ExecutionCard - Active State UI Component
 * 
 * Implements "Review Mode" to guide users through code execution.
 * Based on CTO's Active State UI Pattern.
 * 
 * Key Features:
 * - Blocks chat input during review
 * - Clear call-to-action (Run/Reject)
 * - Visual feedback during execution
 * - Pulse animation to demand attention
 */

import React from 'react';
import { Button } from '@fluentui/react-components';
import { PlayRegular, DismissRegular, CheckmarkCircleRegular, ErrorCircleRegular } from '@fluentui/react-icons';
import styles from './ExecutionCard.module.css';

export function ExecutionCard({
    code,
    plan,
    status = 'review',  // 'review', 'executing', 'completed', 'error'
    error = null,
    onExecute,
    onReject,
    onRetry
}) {
    const isExecuting = status === 'executing';
    const isCompleted = status === 'completed';
    const hasError = status === 'error' && error;

    return (
        <div className={`${styles.card} ${status === 'review' ? styles.pulse : ''} ${styles[status]}`}>
            {/* Header */}
            <div className={styles.header}>
                <div className={styles.headerLeft}>
                    {status === 'review' && <span className={styles.icon}>⚡</span>}
                    {status === 'executing' && <div className={styles.spinner} />}
                    {status === 'completed' && <CheckmarkCircleRegular className={styles.successIcon} />}
                    {status === 'error' && <ErrorCircleRegular className={styles.errorIcon} />}

                    <h3 className={styles.title}>
                        {status === 'review' && 'Ready to Execute'}
                        {status === 'executing' && 'Executing in Excel...'}
                        {status === 'completed' && 'Successfully Executed'}
                        {status === 'error' && 'Execution Failed'}
                    </h3>
                </div>
            </div>

            {/* Plan Preview (if available) */}
            {plan && plan.length > 0 && (
                <div className={styles.planSection}>
                    <h4 className={styles.sectionTitle}>Implementation Plan</h4>
                    <ul className={styles.planList}>
                        {plan.map((step, index) => (
                            <li key={index} className={styles.planItem}>
                                {step}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* Code Preview */}
            <div className={styles.codeSection}>
                <h4 className={styles.sectionTitle}>Generated Code</h4>
                <pre className={styles.codeBlock}>
                    <code>{code}</code>
                </pre>
            </div>

            {/* Error Message */}
            {hasError && (
                <div className={styles.errorBanner}>
                    <ErrorCircleRegular className={styles.errorBannerIcon} />
                    <div>
                        <div className={styles.errorTitle}>Execution Error</div>
                        <div className={styles.errorMessage}>{error}</div>
                    </div>
                </div>
            )}

            {/* Action Buttons */}
            <div className={styles.actions}>
                {status === 'review' && (
                    <>
                        <Button
                            appearance="primary"
                            icon={<PlayRegular />}
                            onClick={onExecute}
                            size="large"
                            className={styles.runButton}
                        >
                            Run in Excel
                        </Button>
                        <Button
                            appearance="subtle"
                            icon={<DismissRegular />}
                            onClick={onReject}
                            size="large"
                        >
                            Reject
                        </Button>
                    </>
                )}

                {status === 'executing' && (
                    <Button
                        appearance="primary"
                        disabled
                        size="large"
                        className={styles.executingButton}
                    >
                        <div className={styles.buttonSpinner} />
                        Running in Excel...
                    </Button>
                )}

                {status === 'error' && (
                    <>
                        <Button
                            appearance="primary"
                            icon={<PlayRegular />}
                            onClick={onRetry || onExecute}
                            size="large"
                        >
                            Retry
                        </Button>
                        <Button
                            appearance="subtle"
                            icon={<DismissRegular />}
                            onClick={onReject}
                            size="large"
                        >
                            Cancel
                        </Button>
                    </>
                )}

                {status === 'completed' && (
                    <div className={styles.completedMessage}>
                        <CheckmarkCircleRegular className={styles.completedIcon} />
                        Task completed successfully! The changes have been applied to your Excel sheet.
                    </div>
                )}
            </div>
        </div>
    );
}
