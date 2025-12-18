/**
 * ThinkingBubble Component
 * Displays DeepSeek AI's chain-of-thought reasoning
 * Collapsible, animated panel showing what the AI is thinking
 */

import React, { useState, useRef, useEffect } from 'react';
import styles from './ThinkingBubble.module.css';

export function ThinkingBubble({ content, isThinking = false }) {
    const [isExpanded, setIsExpanded] = useState(true);
    const contentRef = useRef(null);

    // Auto-scroll as new content arrives
    useEffect(() => {
        if (contentRef.current && isExpanded) {
            contentRef.current.scrollTop = contentRef.current.scrollHeight;
        }
    }, [content, isExpanded]);

    if (!content && !isThinking) return null;

    return (
        <div className={`${styles.container} ${isThinking ? styles.active : ''}`}>
            {/* Header with toggle */}
            <div
                className={styles.header}
                onClick={() => setIsExpanded(!isExpanded)}
                role="button"
                tabIndex={0}
            >
                <div className={styles.headerLeft}>
                    <span className={styles.icon}>🧠</span>
                    <span className={styles.title}>AI Thinking</span>
                    {isThinking && <span className={styles.thinkingDots}><span>.</span><span>.</span><span>.</span></span>}
                </div>
                <span className={styles.toggleIcon}>{isExpanded ? '▼' : '▶'}</span>
            </div>

            {/* Content area */}
            {isExpanded && (
                <div className={styles.content} ref={contentRef}>
                    {content ? (
                        <pre className={styles.reasoning}>{content}</pre>
                    ) : (
                        <p className={styles.placeholder}>Waiting for reasoning content...</p>
                    )}
                </div>
            )}
        </div>
    );
}

export default ThinkingBubble;
