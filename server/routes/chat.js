const express = require("express");
const router = express.Router();
const { getLLMService } = require("../services/llmService");
const { logger } = require("../utils/logger");

/**
 * POST /api/chat
 * Body: { messages: [{role, content}], systemPrompt?: string }
 * Returns: { response: string, correlationId: string }
 */
router.post("/", async (req, res, next) => {
    const correlationId = req.correlationId;

    try {
        const { messages, systemPrompt, threadId, userCommand, userEditedPlan, appContext = 'excel' } = req.body;

        // HITL: Check if this is a resume request
        const isResumeRequest = threadId && userCommand;

        if (!isResumeRequest) {
            // Normal chat request validation
            if (!messages || !Array.isArray(messages) || messages.length === 0) {
                logger.warn("Invalid request: messages array missing", { correlationId });
                return res.status(400).json({ error: "Messages array is required", correlationId });
            }
        }

        logger.info("Chat request received", {
            correlationId,
            messageCount: messages?.length || 0,
            hasSystemPrompt: !!systemPrompt,
            isResumeRequest,
            threadId,
            userCommand
        });

        // Set Server-Sent Events headers
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no', // Disable buffering for Nginx/proxies
            'Access-Control-Allow-Origin': '*', // CORS support
        });

        // Send initial connection confirmation
        res.write(`event: CONNECTED\n`);
        res.write(`data: ${JSON.stringify({ correlationId, threadId, status: 'Stream established' })}\n\n`);

        const llm = getLLMService();

        try {
            let streamGenerator;

            if (isResumeRequest) {
                // HITL: Resume interrupted graph
                logger.info("Resuming graph with user command", {
                    correlationId,
                    threadId,
                    userCommand,
                    hasEditedPlan: !!userEditedPlan
                });

                streamGenerator = llm.resumeGraph(threadId, userCommand, userEditedPlan, correlationId);
            } else {
                // Normal: Start new graph
                streamGenerator = llm.streamChat(messages, appContext, correlationId);
            }

            // Stream the Level 5 Plan-and-Execute workflow
            for await (const chunk of streamGenerator) {
                // Write in SSE format: event: TYPE\ndata: JSON_PAYLOAD\n\n
                res.write(`event: ${chunk.event}\n`);
                res.write(`data: ${JSON.stringify(chunk.data)}\n\n`);

                logger.debug("SSE event sent", {
                    correlationId,
                    event: chunk.event,
                    dataSize: JSON.stringify(chunk.data).length
                });
            }

            logger.info("Chat stream completed successfully", { correlationId, threadId });

            // Send completion event
            res.write(`event: STREAM_COMPLETE\n`);
            res.write(`data: ${JSON.stringify({ correlationId })}\n\n`);

        } catch (streamError) {
            logger.error("Stream generation error", {
                correlationId,
                error: streamError.message,
                stack: streamError.stack,
            });

            // Send error event
            res.write(`event: ERROR\n`);
            res.write(`data: ${JSON.stringify({
                message: streamError.message,
                correlationId
            })}\n\n`);
        } finally {
            // Always close the connection
            res.end();
        }

    } catch (error) {
        logger.error("Chat endpoint error", {
            correlationId,
            error: error.message,
            stack: error.stack,
        });

        // If headers haven't been sent yet, we can send a JSON error
        if (!res.headersSent) {
            return res.status(500).json({
                error: error.message,
                correlationId
            });
        }

        // Otherwise send SSE error and close
        res.write(`event: ERROR\n`);
        res.write(`data: ${JSON.stringify({ message: error.message, correlationId })}\n\n`);
        res.end();
    }
});

/**
 * POST /api/chat/generate
 * Body: { prompt: string }
 * Returns: { response: string, correlationId: string }
 */
router.post("/generate", async (req, res, next) => {
    const correlationId = req.correlationId;

    try {
        const { prompt } = req.body;

        if (!prompt) {
            logger.warn("Invalid request: prompt missing", { correlationId });
            return res.status(400).json({ error: "Prompt is required", correlationId });
        }

        logger.info("Generate request received", { correlationId, promptLength: prompt?.length });

        const gemini = getGeminiService();
        const response = await gemini.generate(prompt, correlationId);

        logger.info("Generate request completed", { correlationId, responseLength: response?.length });

        res.json({ response, correlationId });
    } catch (error) {
        logger.error("Generate endpoint error", {
            correlationId,
            error: error.message,
            stack: error.stack,
        });
        next(error);
    }
});

module.exports = router;
