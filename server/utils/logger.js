const winston = require("winston");
const path = require("path");

// In-memory buffer for debug panel
const LOG_BUFFER_SIZE = 100;
const logBuffer = [];

// Define log directory
const logDir = path.join(__dirname, "../logs");

// Custom format for structured JSON logging
const structuredFormat = winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss.SSS" }),
    winston.format.errors({ stack: true }),
    winston.format.json()
);

// Console format for development readability (matches frontend style)
const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: "HH:mm:ss.SSS" }),
    winston.format.printf(({ timestamp, level, namespace, message, correlationId, ...meta }) => {
        const ns = namespace ? `[${namespace}]` : "";
        const corrId = correlationId ? `<${correlationId.slice(0, 8)}>` : "";
        const filteredMeta = Object.keys(meta).filter(k => !["service"].includes(k));
        const metaStr = filteredMeta.length ? ` ${JSON.stringify(filteredMeta.reduce((obj, key) => ({ ...obj, [key]: meta[key] }), {}))}` : "";
        return `${timestamp} ${level} ${ns}${corrId} ${message}${metaStr}`;
    })
);

// Create the logger instance
const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || "info",
    defaultMeta: { service: "excel-agent-backend" },
    transports: [
        // Error logs only
        new winston.transports.File({
            filename: path.join(logDir, "error.log"),
            level: "error",
            format: structuredFormat,
            maxsize: 5242880, // 5MB
            maxFiles: 5,
        }),
        // All logs
        new winston.transports.File({
            filename: path.join(logDir, "combined.log"),
            format: structuredFormat,
            maxsize: 5242880,
            maxFiles: 5,
        }),
    ],
});

// Add console transport for non-production
if (process.env.NODE_ENV !== "production") {
    logger.add(
        new winston.transports.Console({
            format: consoleFormat,
        })
    );
}

// In-memory transport for debug panel (custom transport)
const Transport = require('winston-transport');

class MemoryTransport extends Transport {
    constructor(opts) {
        super(opts);
    }

    log(info, callback) {
        setImmediate(() => {
            this.emit('logged', info);
        });

        // Store formatted log in buffer
        logBuffer.push(info);
        if (logBuffer.length > LOG_BUFFER_SIZE) {
            logBuffer.shift();
        }

        callback();
    }
}

logger.add(new MemoryTransport({ format: structuredFormat }));

/**
 * Create a child logger with a correlation ID
 * @param {string} correlationId - Request correlation ID
 * @returns {winston.Logger} - Child logger with correlation ID attached
 */
function createRequestLogger(correlationId) {
    return logger.child({ correlationId });
}

/**
 * Log an API request
 * @param {object} req - Express request object
 * @param {string} correlationId - Request correlation ID
 */
function logRequest(req, correlationId) {
    logger.info("Incoming request", {
        correlationId,
        method: req.method,
        path: req.path,
        userAgent: req.get("user-agent"),
        ip: req.ip,
    });
}

/**
 * Log an API response
 * @param {string} correlationId - Request correlation ID
 * @param {number} statusCode - HTTP status code
 * @param {number} durationMs - Request duration in milliseconds
 */
function logResponse(correlationId, statusCode, durationMs) {
    const level = statusCode >= 400 ? "warn" : "info";
    logger[level]("Response sent", {
        correlationId,
        statusCode,
        durationMs,
    });
}

/**
 * Log Gemini API interaction
 * @param {string} correlationId - Request correlation ID
 * @param {object} data - Gemini interaction data
 */
function logGeminiCall(correlationId, data) {
    logger.debug("Gemini API call", {
        correlationId,
        promptLength: data.promptLength,
        historyLength: data.historyLength,
        ...data,
    });
}

/**
 * Log Gemini API response
 * @param {string} correlationId - Request correlation ID
 * @param {object} data - Response metadata
 */
function logGeminiResponse(correlationId, data) {
    logger.info("Gemini API response", {
        correlationId,
        responseLength: data.responseLength,
        durationMs: data.durationMs,
        ...data,
    });
}

/**
 * Create a namespace-based child logger
 * @param {string} namespace - Logger namespace (e.g., 'Graph', 'MCP', 'API')
 * @returns {winston.Logger} - Child logger with namespace attached
 */
function createNamespaceLogger(namespace) {
    return logger.child({ namespace });
}

/**
 * Log graph execution summary
 * @param {string} correlationId - Request correlation ID
 * @param {object} data - Graph execution metadata
 */
function logGraphExecution(correlationId, data) {
    const graphLogger = createNamespaceLogger("Graph");
    graphLogger.info("Graph execution completed", {
        correlationId,
        iterations: data.iterations,
        qualityScore: data.qualityScore,
        durationMs: data.durationMs,
    });
}

/**
 * Log individual graph iteration
 * @param {string} correlationId - Request correlation ID
 * @param {number} iteration - Iteration number
 * @param {object} data - Iteration metadata
 */
function logGraphIteration(correlationId, iteration, data) {
    const graphLogger = createNamespaceLogger("Graph");
    graphLogger.debug("Graph iteration", {
        correlationId,
        iteration,
        node: data.node,
        qualityScore: data.qualityScore,
        feedback: data.feedback,
    });
}

// Pre-configured namespace loggers for convenience
const loggers = {
    graph: createNamespaceLogger("Graph"),
    mcp: createNamespaceLogger("MCP"),
    api: createNamespaceLogger("API"),
    gemini: createNamespaceLogger("Gemini"),
};

module.exports = {
    logger,
    loggers,
    createRequestLogger,
    createNamespaceLogger,
    logRequest,
    logResponse,
    logGeminiCall,
    logGeminiResponse,
    logGraphExecution,
    logGraphIteration,
    getRecentLogs: () => [...logBuffer],
};
