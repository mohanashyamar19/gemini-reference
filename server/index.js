require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const morgan = require("morgan");
const chatRoutes = require("./routes/chat");
const logsRoutes = require("./routes/logs");
const settingsRoutes = require("./routes/settings");
const rateLimiter = require("./middleware/rateLimiter");
const { getMcpService } = require("./services/mcpService");
const guardrailsClient = require("./services/guardrailsClient");
const { logger } = require("./utils/logger");


const app = express();
const PORT = process.env.PORT || 4000;


app.use(cors({
    origin: ["https://localhost:3000", "https://localhost:3001", "null"],
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Correlation-ID'],
    exposedHeaders: ['X-Correlation-ID']
}));

// Handle OPTIONS preflight for SSE
app.options('*', cors());

app.use(express.json());

// Morgan HTTP logger with correlation ID
morgan.token('correlation-id', (req) => req.correlationId || '-');
app.use(morgan(':method :url :status :res[content-length] - :response-time ms [:correlation-id]', {
    stream: {
        write: (message) => logger.info(message.trim(), { namespace: 'HTTP' })
    }
}));

app.use(rateLimiter);

// Correlation ID middleware
app.use((req, res, next) => {
    req.correlationId = req.headers['x-correlation-id'] || require('crypto').randomUUID();
    next();
});

// Serve static files from public folder
app.use(express.static(path.join(__dirname, "public")));

app.use("/api/chat", chatRoutes);
app.use("/api/logs", logsRoutes);
app.use("/api/settings", settingsRoutes);

app.get("/health", (req, res) => {
    const tools = getMcpService().getTools();
    res.json({
        status: "ok",
        timestamp: new Date().toISOString(),
        tools: tools.length
    });
});

app.use((err, req, res, next) => {
    console.error("Server Error:", err);
    res.status(500).json({ error: err.message || "Internal Server Error" });
});

// Initialize services before starting
(async () => {
    try {
        // Kill any existing processes on our ports first
        await killExistingProcesses();

        // Start MCP Tools
        await getMcpService().initialize();

        // Start Guardrails AI server (async, non-blocking)
        guardrailsClient.startServer().then(running => {
            if (running) {
                logger.info('Guardrails AI server ready at http://localhost:8000');
            } else {
                logger.warn('Guardrails AI server not available - using fallback validation');
            }
        });

        // Start Frontend server (async, non-blocking)
        startFrontendServer();

        app.listen(PORT, () => {
            console.log(`\n========================================`);
            console.log(`  Excel AI Agent - All Servers Started`);
            console.log(`========================================`);
            console.log(`  Backend:    http://localhost:${PORT}`);
            console.log(`  Frontend:   https://localhost:3000  (Note: HTTPS)`);
            console.log(`  Guardrails: http://localhost:8000`);
            console.log(`========================================\n`);
        });
    } catch (err) {
        console.error("CRITICAL: Failed to start server:", err);
    }
})();

/**
 * Kill any existing processes on ports 3000, 4000, 8000
 */
async function killExistingProcesses() {
    const { exec } = require('child_process');
    const ports = [3000, 4000, 8000];

    logger.info('Checking for existing processes on ports...');

    for (const port of ports) {
        await new Promise((resolve) => {
            // Windows command to find and kill process on port
            exec(`netstat -ano | findstr :${port}`, (err, stdout) => {
                if (stdout) {
                    // Extract PIDs from netstat output
                    const lines = stdout.trim().split('\n');
                    const pids = new Set();

                    lines.forEach(line => {
                        const parts = line.trim().split(/\s+/);
                        const pid = parts[parts.length - 1];
                        if (pid && pid !== '0' && !isNaN(pid)) {
                            pids.add(pid);
                        }
                    });

                    // Kill each unique PID (except our own process)
                    pids.forEach(pid => {
                        if (pid !== process.pid.toString()) {
                            exec(`taskkill /F /PID ${pid}`, (killErr) => {
                                if (!killErr) {
                                    logger.info(`Killed existing process on port ${port} (PID: ${pid})`);
                                }
                            });
                        }
                    });
                }
                resolve();
            });
        });
    }

    // Give a moment for processes to fully terminate
    await new Promise(resolve => setTimeout(resolve, 1000));
}

/**
 * Start the frontend webpack dev server
 */
function startFrontendServer() {
    const { spawn } = require('child_process');

    const frontendDir = path.join(__dirname, '..');

    logger.info('Starting Frontend server...');

    // Spawn npm run start (webpack serve)
    const frontend = spawn('npm', ['run', 'start'], {
        cwd: frontendDir,
        shell: true,
        stdio: 'pipe' // Capture output
    });

    // Capture stdout
    frontend.stdout.on('data', (data) => {
        const output = data.toString().trim();
        // Log interesting parts, ignore noise
        if (output.includes('Loopback:') || output.includes('On Your Network') || output.includes('compiled successfully') || output.includes('ERROR')) {
            logger.info(`[Frontend] ${output}`);
        }
    });

    // Capture stderr
    frontend.stderr.on('data', (data) => {
        logger.warn(`[Frontend] ${data.toString().trim()}`);
    });

    // Handle exit
    frontend.on('close', (code) => {
        if (code !== 0 && code !== null) {
            logger.error(`Frontend server exited with code ${code}`);
        }
    });

    // Log immediately
    logger.info('Frontend server starting (HTTPS)...');
}
