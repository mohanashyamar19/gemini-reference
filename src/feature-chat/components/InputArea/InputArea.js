import React, { useRef, useEffect, useState } from 'react';
import { Send, X, Sparkles } from 'lucide-react';
import styles from './InputArea.module.css';
import '../../../shared/styles/design-tokens.css';

export function InputArea({ value, onChange, onSend, onCancel, isStreaming }) {
    const textareaRef = useRef(null);
    const [isFocused, setIsFocused] = useState(false);

    // Auto-resize textarea
    useEffect(() => {
        const textarea = textareaRef.current;
        if (textarea) {
            textarea.style.height = 'auto';
            const newHeight = Math.min(textarea.scrollHeight, 120); // Max 5 lines
            textarea.style.height = `${newHeight}px`;
        }
    }, [value]);

    const handleKeyDown = (e) => {
        // Cmd/Ctrl + Enter to send
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            if (value.trim() && !isStreaming) {
                onSend();
            }
        }
        // Just Enter for newline (allow multiline)
    };

    const handleSend = () => {
        if (value.trim() && !isStreaming) {
            onSend();
        }
    };

    const placeholders = [
        "Ask anything about Excel...",
        "Try: 'Highlight the header row'",
        "Example: 'Create a chart from A1:D10'",
        "Type your request here..."
    ];

    const [placeholderIndex] = useState(Math.floor(Math.random() * placeholders.length));

    return (
        <div className={styles.inputContainer}>
            <div className={`${styles.inputWrapper} ${isFocused ? styles.focused : ''} ${isStreaming ? styles.streaming : ''}`}>
                {/* Input Area */}
                <div className={styles.textareaWrapper}>
                    <textarea
                        ref={textareaRef}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        onKeyDown={handleKeyDown}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        placeholder={placeholders[placeholderIndex]}
                        disabled={isStreaming}
                        className={styles.textarea}
                        rows={1}
                    />
                </div>

                {/* Action Buttons */}
                <div className={styles.actions}>
                    {isStreaming ? (
                        <button
                            onClick={onCancel}
                            className={`${styles.button} ${styles.cancelButton}`}
                            title="Cancel (Esc)"
                        >
                            <X size={18} />
                            <span>Stop</span>
                        </button>
                    ) : (
                        <button
                            onClick={handleSend}
                            disabled={!value.trim()}
                            className={`${styles.button} ${styles.sendButton}`}
                            title="Send message (⌘Enter)"
                        >
                            <Send size={18} />
                            <span>Send</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Helper Text */}
            <div className={styles.helperText}>
                {isStreaming ? (
                    <span className={styles.statusText}>
                        <Sparkles size={12} className={styles.pulse} />
                        AI is thinking...
                    </span>
                ) : (
                    <span className={styles.hintText}>
                        Press <kbd>⌘</kbd> + <kbd>Enter</kbd> to send
                    </span>
                )}
            </div>
        </div>
    );
}
