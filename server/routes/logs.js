const express = require('express');
const { logger, createNamespaceLogger, getRecentLogs } = require('../utils/logger');
const router = express.Router();

/**
 * POST /api/logs/frontend
 * Receives frontend logs and writes them to backend Winston logger
 * Body: Array of log entries from Logger.js
 */
router.post('/frontend', (req, res) => {
    const frontendLogs = req.body;
    const correlationId = req.correlationId || req.headers['x-correlation-id'];

    if (!Array.isArray(frontendLogs)) {
        return res.status(400).json({ error: 'Expected array of log entries' });
    }

    const frontendLogger = createNamespaceLogger('Frontend');

    // Write each frontend log entry to backend Winston
    frontendLogs.forEach(entry => {
        const level = (entry.level || 'info').toLowerCase();
        const namespace = `Frontend.${entry.namespace || 'Unknown'}`;

        // Map to winston log levels
        const logMethod = ['debug', 'info', 'warn', 'error'].includes(level) ? level : 'info';

        logger[logMethod](entry.message, {
            namespace,
            timestamp: entry.timestamp,
            correlationId: entry.correlationId || correlationId,
            data: entry.data,
            source: 'browser'
        });
    });

    frontendLogger.debug('Frontend logs ingested', {
        correlationId,
        count: frontendLogs.length
    });

    res.json({
        received: frontendLogs.length,
        message: 'Logs stored successfully'
    });
});

/**
 * GET /api/logs/backend
 * Returns recent backend logs from Winston's in-memory buffer
 * Query params: correlationId (optional filter)
 */
router.get('/backend', (req, res) => {
    const { correlationId } = req.query;
    let logs = getRecentLogs();

    // Filter by correlation ID if provided
    if (correlationId) {
        logs = logs.filter(log => log.correlationId === correlationId);
    }

    res.json({
        logs,
        count: logs.length,
        timestamp: new Date().toISOString()
    });
});

module.exports = router;
