import React, { useState } from 'react';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { Copy, Check, Play, FileCode } from 'lucide-react';
import styles from './CodeBlock.module.css';

/**
 * Premium Code Block Component
 * Features: Syntax highlighting, copy button, language badge, inline actions
 */
export function CodeBlock({
    code,
    language = 'javascript',
    showLineNumbers = false,
    onExecute,
    onInsert,
    maxHeight = 500
}) {
    const [copied, setCopied] = useState(false);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy code:', err);
        }
    };

    return (
        <div className={styles.codeBlock}>
            {/* Header with language badge and actions */}
            <div className={styles.codeHeader}>
                <div className={styles.languageBadge}>
                    <FileCode size={14} />
                    <span>{language}</span>
                </div>

                <div className={styles.headerActions}>
                    <button
                        onClick={handleCopy}
                        className={styles.iconButton}
                        title="Copy code"
                    >
                        {copied ? (
                            <>
                                <Check size={16} />
                                <span>Copied!</span>
                            </>
                        ) : (
                            <>
                                <Copy size={16} />
                                <span>Copy</span>
                            </>
                        )}
                    </button>
                </div>
            </div>

            {/* Code content */}
            <div className={styles.codeContent} style={{ maxHeight: `${maxHeight}px` }}>
                <SyntaxHighlighter
                    language={language}
                    style={vscDarkPlus}
                    showLineNumbers={showLineNumbers}
                    customStyle={{
                        margin: 0,
                        padding: 'var(--chat-space-4)',
                        background: 'var(--chat-bg-code)',
                        fontSize: 'var(--chat-text-sm)',
                        borderRadius: 0,
                    }}
                    codeTagProps={{
                        style: {
                            fontFamily: 'var(--chat-font-mono)',
                            lineHeight: 'var(--chat-line-height-relaxed)',
                        }
                    }}
                >
                    {code}
                </SyntaxHighlighter>
            </div>

            {/* Footer actions */}
            {(onExecute || onInsert) && (
                <div className={styles.codeFooter}>
                    {onExecute && (
                        <button
                            onClick={onExecute}
                            className={`${styles.actionButton} ${styles.executeButton}`}
                        >
                            <Play size={16} />
                            <span>Execute in Excel</span>
                        </button>
                    )}
                    {onInsert && (
                        <button
                            onClick={onInsert}
                            className={`${styles.actionButton} ${styles.insertButton}`}
                        >
                            <FileCode size={16} />
                            <span>Insert at Cursor</span>
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Inline Code Component
 * For small code snippets within text
 */
export function InlineCode({ children }) {
    return (
        <code className={styles.inlineCode}>
            {children}
        </code>
    );
}
