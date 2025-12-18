import React from 'react';
import styles from './Message.module.css';
import { Sparkles, User } from 'lucide-react';
import { CodeBlock } from '../CodeBlock';

/**
 * User Message Component
 * Right-aligned message from the user
 */
export function UserMessage({ content, timestamp }) {
    return (
        <div className={styles.messageWrapper}>
            <div className={`${styles.message} ${styles.userMessage}`}>
                <div className={styles.messageContent}>
                    <p className={styles.messageText}>{content}</p>
                </div>
                <div className={styles.messageAvatar}>
                    <div className={styles.avatarUser}>
                        <User size={16} />
                    </div>
                </div>
            </div>
            {timestamp && (
                <div className={styles.timestamp}>{timestamp}</div>
            )}
        </div>
    );
}

/**
 * Assistant Message Component
 * Left-aligned message from the AI assistant
 * Can contain text, code blocks, or custom children components
 */
export function AssistantMessage({
    content,
    code,
    codeLanguage = 'javascript',
    timestamp,
    isStreaming,
    onExecuteCode,
    children
}) {
    return (
        <div className={styles.messageWrapper}>
            <div className={`${styles.message} ${styles.assistantMessage}`}>
                <div className={styles.messageAvatar}>
                    <div className={styles.avatarAssistant}>
                        <Sparkles size={16} />
                    </div>
                </div>
                <div className={styles.messageContent}>
                    {content && <p className={styles.messageText}>{content}</p>}

                    {code && (
                        <CodeBlock
                            code={code}
                            language={codeLanguage}
                            onExecute={onExecuteCode}
                        />
                    )}

                    {children}

                    {isStreaming && (
                        <span className={styles.cursor}>▊</span>
                    )}
                </div>
            </div>
            {timestamp && !isStreaming && (
                <div className={`${styles.timestamp} ${styles.timestampLeft}`}>
                    {timestamp}
                </div>
            )}
        </div>
    );
}

/**
 * System Message Component
 * Centered, subtle system notifications
 */
export function SystemMessage({ content, type = 'info' }) {
    return (
        <div className={styles.systemMessage}>
            <span className={`${styles.systemBadge} ${styles[`system-${type}`]}`}>
                {content}
            </span>
        </div>
    );
}

/**
 * Message Group Component
 * Groups consecutive messages from the same sender
 */
export function MessageGroup({ sender, children }) {
    return (
        <div className={`${styles.messageGroup} ${styles[`group-${sender}`]}`}>
            {children}
        </div>
    );
}
