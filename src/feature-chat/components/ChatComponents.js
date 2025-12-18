import React, { useEffect, useRef, useState } from 'react';
import {
    makeStyles,
    Text,
    Spinner,
    Button,
    tokens,
    shorthands,
    Avatar
} from "@fluentui/react-components";
import {
    Play24Filled,
    BrainCircuit24Regular,
    Code24Regular,
    CheckmarkCircle24Filled,
    Warning24Regular,
    Thinking24Regular,
    DeveloperBoard24Regular,
    PreviewLink24Regular
} from "@fluentui/react-icons";

// ==============================================================================
// 🎨 ANIMATIONS & STYLES (World-Class Polish)
// ==============================================================================

const useStyles = makeStyles({
    // Status Container
    statusPill: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        padding: "6px 12px",
        backgroundColor: tokens.colorNeutralBackground1,
        ...shorthands.border("1px", "solid", tokens.colorNeutralStroke2), // Subtle border
        ...shorthands.borderRadius("20px"),
        width: "fit-content",
        marginTop: "8px",
        marginBottom: "8px",
        boxShadow: tokens.shadow4, // Floating effect
        transition: "all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)",
        ':hover': {
            transform: "translateY(-1px)",
            boxShadow: tokens.shadow8,
        }
    },
    // Status Icon Wrapper (for pulsing effect)
    iconWrapper: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: tokens.colorBrandForeground1,
    },
    pulsing: {
        animationName: {
            "0%": { transform: "scale(1)", opacity: 1 },
            "50%": { transform: "scale(1.1)", opacity: 0.8 },
            "100%": { transform: "scale(1)", opacity: 1 }
        },
        animationDuration: "2s",
        animationIterationCount: "infinite",
    },

    // Plan Viewer with Glassmorphism feel
    planCard: {
        position: "relative",
        marginTop: "12px",
        marginBottom: "16px",
        backgroundColor: tokens.colorNeutralBackgroundAlpha, // Semi-transparent
        backdropFilter: "blur(10px)",
        ...shorthands.border("1px", "solid", tokens.colorTransparentStroke),
        ...shorthands.borderLeft("4px", "solid", "#9B59B6"), // Sophisticated Purple
        ...shorthands.padding("16px", "20px"),
        ...shorthands.borderRadius("8px"),
        boxShadow: tokens.shadow2,
    },
    planHeader: {
        display: "flex",
        alignItems: "center",
        gap: "10px",
        marginBottom: "8px",
        color: "#8E44AD"
    },

    // Modern Code Editor Look
    codeWindow: {
        backgroundColor: "#1E1E1E", // Dark theme standard
        color: "#D4D4D4",
        fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace", // Modern fonts
        fontSize: "13px",
        lineHeight: "1.6",
        ...shorthands.borderRadius("8px"),
        ...shorthands.overflow("hidden"), // For header clip
        marginTop: "16px",
        boxShadow: tokens.shadow16,
        display: "flex",
        flexDirection: "column"
    },
    codeHeader: {
        backgroundColor: "#252526",
        padding: "8px 16px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: "1px solid #333"
    },
    codeBody: {
        padding: "16px",
        ...shorthands.overflow("auto"),
        maxHeight: "350px",
    },
    // Typing Cursor
    cursor: {
        display: "inline-block",
        width: "2px",
        height: "1em",
        backgroundColor: "#569CD6", // Blue cursor
        marginLeft: "1px",
        verticalAlign: "text-bottom",
        animationName: {
            "0%": { opacity: 1 },
            "50%": { opacity: 0 },
            "100%": { opacity: 1 }
        },
        animationDuration: "1s",
        animationIterationCount: "infinite"
    },

    // Execution Card - Clean & Direct
    actionCard: {
        marginTop: "20px",
        padding: "20px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#F0F9FF", // Very light blue
        ...shorthands.border("1px", "solid", "#BAE6FD"),
        ...shorthands.borderRadius("12px"),
        boxShadow: tokens.shadow4,
    },
    runButton: {
        minWidth: "140px",
        height: "40px",
        fontSize: "14px",
        fontWeight: "600",
        backgroundColor: "#0078D4", // Microsoft Blue
        color: "white",
        ...shorthands.borderRadius("6px"),
        transition: "transform 0.1s linear",
        ':active': {
            transform: "scale(0.98)"
        },
        ':hover': {
            backgroundColor: "#006CBD"
        }
    }
});

// ==============================================================================
// 🧠 COMPONENTS
// ==============================================================================

/**
 * 1. INTELLIGENT STATUS BADGE
 * Maps backend states to specific icons/colors without emojis
 */
export const StatusBadge = ({ status, type = "neutral" }) => {
    const styles = useStyles();
    if (!status) return null;

    // Map status types to icons and colors
    const getConfig = (t) => {
        switch (t) {
            case "thinking": return { icon: <Thinking24Regular />, color: "#E67E22" }; // Orange
            case "planning": return { icon: <BrainCircuit24Regular />, color: "#9B59B6" }; // Purple
            case "coding": return { icon: <DeveloperBoard24Regular />, color: "#16A085" }; // Teal
            case "reviewing": return { icon: <PreviewLink24Regular />, color: "#F1C40F" }; // Yellow
            case "success": return { icon: <CheckmarkCircle24Filled />, color: "#27AE60" }; // Green
            case "warning": return { icon: <Warning24Regular />, color: "#E74C3C" }; // Red
            default: return { icon: <Spinner size="tiny" />, color: tokens.colorBrandForeground1 };
        }
    };

    const { icon, color } = getConfig(type);
    const isActive = ["thinking", "planning", "coding", "reviewing"].includes(type);

    return (
        <div className={styles.statusPill}>
            <div className={`${styles.iconWrapper} ${isActive ? styles.pulsing : ''}`} style={{ color }}>
                {icon}
            </div>
            <Text size={200} weight="semibold" style={{ color: tokens.colorNeutralForeground1 }}>
                {status}
            </Text>
        </div>
    );
};

/**
 * 2. ARCHITECT PLAN VIEWER
 * Professional layout for the strategic plan
 */
export const PlanViewer = ({ plan }) => {
    const styles = useStyles();
    if (!plan) return null;

    return (
        <div className={styles.planCard}>
            <div className={styles.planHeader}>
                <BrainCircuit24Regular />
                <Text weight="bold" size={300}>IMPLEMENTATION STRATEGY</Text>
            </div>
            <Text font="monospace" style={{ whiteSpace: "pre-wrap", color: "#2C3E50", fontSize: "12px" }}>
                {plan}
            </Text>
        </div>
    );
};

/**
 * 3. LIVE CODE EDITOR
 * Simulates a VS Code environment
 */
export const CodeStreamViewer = ({ code, isTyping = true }) => {
    const styles = useStyles();
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [code]);

    if (!code) return null;

    return (
        <div className={styles.codeWindow}>
            <div className={styles.codeHeader}>
                <div style={{ display: "flex", gap: "6px" }}>
                    <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#FF5F56" }} />
                    <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#FFBD2E" }} />
                    <div style={{ width: "10px", height: "10px", borderRadius: "50%", backgroundColor: "#27C93F" }} />
                </div>
                <Text size={100} style={{ color: "#888" }}>generated_script.js</Text>
            </div>
            <div className={styles.codeBody} ref={scrollRef}>
                <pre style={{ margin: 0 }}>
                    {code}
                    {isTyping && <span className={styles.cursor} />}
                </pre>
            </div>
        </div>
    );
};

/**
 * 4. EXECUTION CONTROL
 * Clean, high-conversion call to action
 */
export const RunControl = ({ onRun, isRunning }) => {
    const styles = useStyles();

    return (
        <div className={styles.actionCard}>
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <Avatar color="colorful" icon={<Code24Regular />} size={40} />
                <div>
                    <Text weight="bold" block>Ready to Execute</Text>
                    <Text size={200} style={{ color: "#64748B" }}>
                        Review code above and apply changes.
                    </Text>
                </div>
            </div>

            <Button
                className={styles.runButton}
                icon={isRunning ? <Spinner size="tiny" appearance="inverted" /> : <Play24Filled />}
                onClick={onRun}
                disabled={isRunning}
            >
                {isRunning ? "Executing..." : "Run Script"}
            </Button>
        </div>
    );
};
