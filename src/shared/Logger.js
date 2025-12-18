/**
 * Frontend Logger Utility
 * Provides namespaced, structured logging with shadow buffer for debugging.
 * Includes floating debug panel and file export.
 */

// Shadow buffer to store last N log entries
const LOG_BUFFER_SIZE = 100;
const logBuffer = [];

// Separate buffer for chat messages
const CHAT_BUFFER_SIZE = 50;
const chatBuffer = [];

// Log levels with colors for console
const LEVELS = {
    DEBUG: { value: 0, color: "#9E9E9E", label: "DEBUG", bg: "#f5f5f5" },
    INFO: { value: 1, color: "#2196F3", label: "INFO", bg: "#e3f2fd" },
    WARN: { value: 2, color: "#FF9800", label: "WARN", bg: "#fff3e0" },
    ERROR: { value: 3, color: "#F44336", label: "ERROR", bg: "#ffebee" },
};

// Current log level (can be set via localStorage for debugging)
let currentLevel = LEVELS.DEBUG.value; // Default to DEBUG for development
let debugPanelElement = null;
let debugPanelVisible = false;
let toggleButtonElement = null;
let currentCorrelationId = null;

// Auto-sync configuration
let autoSyncEnabled = true;
let syncInterval = null;
const SYNC_INTERVAL_MS = 30000; // 30 seconds

// Backend logs
let backendLogs = [];
let showMergedView = false;

/**
 * Initialize logger with optional level from localStorage
 */
function init() {
    const storedLevel = localStorage.getItem("excel-agent-log-level");
    if (storedLevel && LEVELS[storedLevel.toUpperCase()]) {
        currentLevel = LEVELS[storedLevel.toUpperCase()].value;
    }
}

/**
 * Add entry to shadow buffer and update debug panel
 */
function addToBuffer(entry) {
    logBuffer.push(entry);
    if (logBuffer.length > LOG_BUFFER_SIZE) {
        logBuffer.shift();
    }
    // Update debug panel if visible
    if (debugPanelVisible && debugPanelElement) {
        updateDebugPanel();
    }
}

/**
 * Format and output log message
 */
function log(level, namespace, message, data = {}) {
    const levelConfig = LEVELS[level];
    if (!levelConfig || levelConfig.value < currentLevel) {
        return;
    }

    const timestamp = new Date().toISOString();
    const entry = {
        timestamp,
        level,
        namespace,
        message,
        data,
        correlationId: currentCorrelationId, // Include correlation ID
    };

    // Add to shadow buffer
    addToBuffer(entry);

    // Format for console
    const prefix = `%c[${levelConfig.label}]%c [${namespace}]`;
    const styles = [
        `color: ${levelConfig.color}; font-weight: bold`,
        `color: #666`,
    ];

    const hasData = Object.keys(data).length > 0;

    if (hasData) {
        console[level.toLowerCase() === "debug" ? "log" : level.toLowerCase()](prefix, ...styles, message, data);
    } else {
        console[level.toLowerCase() === "debug" ? "log" : level.toLowerCase()](prefix, ...styles, message);
    }
}

/**
 * Create the floating toggle button
 */
function createToggleButton() {
    if (toggleButtonElement) return;

    const button = document.createElement("button");
    button.id = "excel-agent-debug-toggle";
    button.innerHTML = "🐛";
    button.title = "Toggle Debug Panel (Ctrl+Shift+D)";
    button.style.cssText = `
        position: fixed;
        bottom: 16px;
        right: 16px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background: #1e1e1e;
        border: 2px solid #007acc;
        color: white;
        font-size: 18px;
        cursor: pointer;
        z-index: 99998;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        transition: transform 0.2s, background 0.2s;
    `;
    button.addEventListener("mouseenter", () => {
        button.style.transform = "scale(1.1)";
        button.style.background = "#007acc";
    });
    button.addEventListener("mouseleave", () => {
        button.style.transform = "scale(1)";
        button.style.background = "#1e1e1e";
    });
    button.addEventListener("click", () => {
        Logger.toggleDebugPanel();
    });

    document.body.appendChild(button);
    toggleButtonElement = button;
}

/**
 * Create the floating debug panel
 */
function createDebugPanel() {
    if (debugPanelElement) return;

    const panel = document.createElement("div");
    panel.id = "excel-agent-debug-panel";
    panel.innerHTML = `
        <style>
            #excel-agent-debug-panel {
                position: fixed;
                bottom: 0;
                left: 0;
                right: 0;
                height: 200px;
                background: #1e1e1e;
                color: #fff;
                font-family: 'Consolas', 'Monaco', monospace;
                font-size: 11px;
                z-index: 99999;
                display: flex;
                flex-direction: column;
                border-top: 2px solid #007acc;
            }
            #excel-agent-debug-header {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 4px 8px;
                background: #252526;
                border-bottom: 1px solid #3c3c3c;
            }
            #excel-agent-debug-header button {
                background: #0e639c;
                color: white;
                border: none;
                padding: 2px 8px;
                margin-left: 4px;
                cursor: pointer;
                font-size: 10px;
            }
            #excel-agent-debug-header button:hover {
                background: #1177bb;
            }
            #excel-agent-debug-logs {
                flex: 1;
                overflow-y: auto;
                padding: 4px;
            }
            .log-entry {
                padding: 2px 4px;
                border-bottom: 1px solid #3c3c3c;
                display: flex;
                gap: 8px;
            }
            .log-time { color: #888; min-width: 80px; }
            .log-level { min-width: 50px; font-weight: bold; }
            .log-level.DEBUG { color: #9E9E9E; }
            .log-level.INFO { color: #2196F3; }
            .log-level.WARN { color: #FF9800; }
            .log-level.ERROR { color: #F44336; }
            .log-ns { color: #ce9178; min-width: 80px; }
            .log-msg { color: #dcdcdc; flex: 1; }
            .log-data { color: #569cd6; }
            #excel-agent-chat-section {
                max-height: 150px;
                overflow-y: auto;
                padding: 4px;
                border-bottom: 1px solid #3c3c3c;
                background: #252526;
            }
            .chat-entry {
                padding: 4px 8px;
                margin: 2px 0;
                border-radius: 4px;
            }
            .chat-entry.user {
                background: #0e639c;
                text-align: right;
            }
            .chat-entry.assistant {
                background: #1e1e1e;
                border-left: 3px solid #4CAF50;
            }
            .chat-time {
                color: #888;
                font-size: 10px;
            }
        </style>
        <div id="excel-agent-debug-header">
            <span>🔍 Excel Agent Debug Panel (${LOG_BUFFER_SIZE} entries)</span>
            <div>
                <button onclick="window.ExcelAgentLogger.fetchBackendLogs()">Fetch Backend</button>
                <button onclick="window.ExcelAgentLogger.toggleView()">Toggle View</button>
                <button onclick="window.ExcelAgentLogger.syncToBackend()">Sync</button>
                <button onclick="window.ExcelAgentLogger.copyLogs()">Copy</button>
                <button onclick="window.ExcelAgentLogger.clearBuffer()">Clear</button>
                <button onclick="window.ExcelAgentLogger.exportToFile()">Export</button>
                <button onclick="window.ExcelAgentLogger.hideDebugPanel()">✕</button>
            </div>
        </div>
        <div id="excel-agent-chat-section"></div>
        <div id="excel-agent-debug-logs"></div>
    `;
    document.body.appendChild(panel);
    debugPanelElement = panel;
    updateDebugPanel();
}

/**
 * Update the debug panel with current logs and chat history
 */
function updateDebugPanel() {
    // Update chat section
    const chatContainer = document.getElementById("excel-agent-chat-section");
    if (chatContainer) {
        if (chatBuffer.length > 0) {
            chatContainer.innerHTML = '<div style="padding: 4px; color: #888; font-size: 10px;">💬 Chat History:</div>' +
                chatBuffer.map(entry => {
                    const time = entry.timestamp.split("T")[1].split(".")[0];
                    const content = entry.content.length > 100
                        ? entry.content.substring(0, 100) + "..."
                        : entry.content;
                    return `
                        <div class="chat-entry ${entry.role}">
                            <span class="chat-time">${time}</span>
                            <div style="margin-top: 2px;">${content}</div>
                        </div>
                    `;
                }).join("");
        } else {
            chatContainer.innerHTML = '<div style="padding: 4px; color: #666; font-size: 10px; text-align: center;">No chat messages yet</div>';
        }
    }

    // Update logs section
    const logsContainer = document.getElementById("excel-agent-debug-logs");
    if (!logsContainer) return;

    // Determine which logs to show
    let logsToDisplay = showMergedView ? mergeLogs(logBuffer, backendLogs) : logBuffer;

    if (logsToDisplay.length === 0) {
        logsContainer.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No logs yet</div>';
        return;
    }

    logsContainer.innerHTML = logsToDisplay.slice(-50).map(entry => {
        const time = entry.timestamp.split("T")[1]?.split(".")[0] || "--:--:--";
        const source = entry.source || (entry.namespace?.startsWith("Frontend") ? "browser" : "backend");
        const sourceBadge = source === "browser"
            ? '<span style="background:#0e639c;padding:2px 6px;border-radius:3px;font-size:9px;margin-right:4px;">FRONTEND</span>'
            : '<span style="background:#4CAF50;padding:2px 6px;border-radius:3px;font-size:9px;margin-right:4px;">BACKEND</span>';

        const dataStr = entry.data && Object.keys(entry.data).length > 0
            ? JSON.stringify(entry.data).substring(0, 100)
            : "";

        return `
            <div class="log-entry">
                <span class="log-time">${time}</span>
                ${sourceBadge}
                <span class="log-level ${entry.level}">${entry.level}</span>
                <span class="log-ns">${entry.namespace || "N/A"}</span>
                <span class="log-msg">${entry.message}</span>
                ${dataStr ? `<span class="log-data">${dataStr}</span>` : ""}
            </div>
        `;
    }).join("");

    // Auto-scroll to bottom
    logsContainer.scrollTop = logsContainer.scrollHeight;
}

/**
 * Export logs to a downloadable JSON file (includes chat history)
 */
function exportToFile() {
    const fullContext = {
        chatHistory: chatBuffer,
        technicalLogs: logBuffer,
        exportedAt: new Date().toISOString()
    };
    const data = JSON.stringify(fullContext, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `excel-agent-logs-${new Date().toISOString().split("T")[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

/**
 * Logger API
 */
const Logger = {
    debug: (namespace, message, data) => log("DEBUG", namespace, message, data),
    info: (namespace, message, data) => log("INFO", namespace, message, data),
    warn: (namespace, message, data) => log("WARN", namespace, message, data),
    error: (namespace, message, data) => log("ERROR", namespace, message, data),

    getBuffer: () => [...logBuffer],

    dumpLogs: () => {
        console.group("📋 Excel Agent Log Dump");
        console.table(logBuffer.map(e => ({
            time: e.timestamp.split("T")[1].split(".")[0],
            level: e.level,
            ns: e.namespace,
            message: e.message,
        })));
        console.groupEnd();
        return logBuffer;
    },

    exportLogs: () => JSON.stringify(logBuffer, null, 2),

    exportToFile: exportToFile,

    clearBuffer: () => {
        logBuffer.length = 0;
        updateDebugPanel();
        console.log("[Logger] Buffer cleared");
    },

    copyLogs: () => {
        console.log("[Logger] Copy button clicked");

        try {
            // Include backend logs if in merged view
            const logsToExport = showMergedView
                ? {
                    view: "merged",
                    frontendLogs: logBuffer,
                    backendLogs: backendLogs,
                    chatHistory: chatBuffer,
                    mergedLogs: mergeLogs(logBuffer, backendLogs),
                    exportedAt: new Date().toISOString()
                }
                : {
                    view: "frontend-only",
                    chatHistory: chatBuffer,
                    technicalLogs: logBuffer,
                    exportedAt: new Date().toISOString()
                };

            console.log("[Logger] Preparing to copy", {
                view: showMergedView ? "merged" : "frontend-only",
                logCount: logBuffer.length,
                backendLogCount: backendLogs.length
            });

            const logsText = JSON.stringify(logsToExport, null, 2);
            console.log("[Logger] JSON stringified, length:", logsText.length);

            if (!navigator.clipboard) {
                console.error("[Logger] Clipboard API not available");
                alert("Clipboard API not available. Logs printed to console.");
                console.log("LOGS:", logsText);
                return;
            }

            navigator.clipboard.writeText(logsText).then(() => {
                console.log("[Logger] Copy successful!");

                // Show temporary success message
                const header = document.getElementById("excel-agent-debug-header");
                if (header) {
                    const originalHTML = header.innerHTML;
                    header.innerHTML = '<span style="color: #4CAF50;">✓ Copied to clipboard!</span>';
                    setTimeout(() => {
                        header.innerHTML = originalHTML;
                    }, 1500);
                }
            }).catch(err => {
                console.error("[Logger] Clipboard write failed:", err);
                alert("Failed to copy. Check console.");
            });
        } catch (error) {
            console.error("[Logger] Copy function error:", error);
            alert("Error: " + error.message);
        }
    },

    setLevel: (level) => {
        if (LEVELS[level.toUpperCase()]) {
            currentLevel = LEVELS[level.toUpperCase()].value;
            localStorage.setItem("excel-agent-log-level", level.toUpperCase());
            console.log(`[Logger] Level set to ${level.toUpperCase()}`);
        }
    },

    // Debug Panel Controls
    showDebugPanel: () => {
        createDebugPanel();
        debugPanelVisible = true;
        if (debugPanelElement) {
            debugPanelElement.style.display = "flex";
        }
    },

    hideDebugPanel: () => {
        debugPanelVisible = false;
        if (debugPanelElement) {
            debugPanelElement.style.display = "none";
        }
    },

    toggleDebugPanel: () => {
        if (debugPanelVisible) {
            Logger.hideDebugPanel();
        } else {
            Logger.showDebugPanel();
        }
    },

    // Correlation ID Management
    setCorrelationId: (id) => {
        currentCorrelationId = id;
    },

    getCorrelationId: () => currentCorrelationId,

    // Chat History Logging
    logChatMessage: (role, content) => {
        const entry = {
            timestamp: new Date().toISOString(),
            role, // 'user' or 'assistant'
            content,
            correlationId: currentCorrelationId
        };
        chatBuffer.push(entry);
        if (chatBuffer.length > CHAT_BUFFER_SIZE) {
            chatBuffer.shift();
        }
    },

    getChatHistory: () => [...chatBuffer],

    clearChatHistory: () => {
        chatBuffer.length = 0;
    },

    // Backend Sync
    syncToBackend: async () => {
        if (logBuffer.length === 0 && chatBuffer.length === 0) {
            console.log("[Logger] Nothing to sync");
            return;
        }

        try {
            const response = await fetch('http://localhost:4000/api/logs/frontend', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Correlation-ID': currentCorrelationId || 'no-correlation'
                },
                body: JSON.stringify(logBuffer)
            });

            if (!response.ok) {
                throw new Error(`Sync failed: ${response.status}`);
            }

            const result = await response.json();
            console.log(`[Logger] Synced ${result.received} logs to backend`);

            // Show success feedback
            const header = document.getElementById("excel-agent-debug-header");
            if (header) {
                const originalHTML = header.innerHTML;
                header.innerHTML = '<span style="color: #4CAF50;">✓ Synced to backend!</span>';
                setTimeout(() => {
                    header.innerHTML = originalHTML;
                }, 1500);
            }
        } catch (error) {
            console.error("[Logger] Backend sync failed:", error);
        }
    },

    enableAutoSync: () => {
        if (syncInterval) return; // Already enabled

        syncInterval = setInterval(() => {
            Logger.syncToBackend();
        }, SYNC_INTERVAL_MS);

        console.log("[Logger] Auto-sync enabled (every 30s)");
    },

    disableAutoSync: () => {
        if (syncInterval) {
            clearInterval(syncInterval);
            syncInterval = null;
            console.log("[Logger] Auto-sync disabled");
        }
    },

    // Fetch backend logs from server
    fetchBackendLogs: async () => {
        try {
            const response = await fetch('http://localhost:4000/api/logs/backend', {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.status}`);
            }

            const result = await response.json();
            backendLogs = result.logs;
            showMergedView = true; // Auto-enable merged view after fetch

            updateDebugPanel();

            const header = document.getElementById("excel-agent-debug-header");
            if (header) {
                const originalHTML = header.innerHTML;
                header.innerHTML = `<span style="color: #4CAF50;">\u2713 Fetched ${result.count} backend logs!</span>`;
                setTimeout(() => {
                    header.innerHTML = originalHTML;
                }, 1500);
            }
        } catch (error) {
            console.error("[Logger] Backend fetch failed:", error);
        }
    },

    // Toggle between merged and frontend-only view
    toggleView: () => {
        showMergedView = !showMergedView;
        updateDebugPanel();

        console.log(`[Logger] View toggled to: ${showMergedView ? "MERGED" : "FRONTEND-ONLY"}`);
    },
};

/**
 * Merge frontend and backend logs, sorted by timestamp
 */
function mergeLogs(frontendLogs, backendLogs) {
    const all = [
        ...frontendLogs.map(l => ({ ...l, source: 'browser' })),
        ...backendLogs.map(l => ({ ...l, source: 'backend' }))
    ];

    // Sort by timestamp
    all.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    return all;
}

// Initialize on load
init();

// Start auto-sync after a short delay
setTimeout(() => {
    Logger.enableAutoSync();
}, 5000); // Wait 5 seconds after page load

// Expose to window for debugging
if (typeof window !== "undefined") {
    window.ExcelAgentLogger = Logger;

    // Create toggle button when DOM is ready
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", createToggleButton);
    } else {
        createToggleButton();
    }

    // Keyboard shortcut: Ctrl+Shift+D to toggle debug panel
    document.addEventListener("keydown", (e) => {
        if (e.ctrlKey && e.shiftKey && e.key === "D") {
            e.preventDefault();
            Logger.toggleDebugPanel();
        }
    });
}

export default Logger;
