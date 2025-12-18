/**
 * MCP Service - Universal Adapter for GitHub & Tavily
 * MCP is fully optional - server works without it.
 */

const { DynamicStructuredTool } = require("@langchain/core/tools");
const { z } = require("zod");

class McpService {
    constructor() {
        this.tools = [];
        this.initialized = false;
    }

    async initialize() {
        console.log("[MCP] Initializing MCP Servers...");

        try {
            // Dynamic imports for ESM modules
            const { Client } = await import("@modelcontextprotocol/sdk/client/index.js");
            const { StdioClientTransport } = await import("@modelcontextprotocol/sdk/client/stdio.js");

            // [NEW] Import SSE Transport for remote servers
            const { SSEClientTransport } = await import("@modelcontextprotocol/sdk/client/sse.js");

            // [NEW] Import Streamable HTTP Transport for Microsoft Learn
            const { StreamableHTTPClientTransport } = await import("@modelcontextprotocol/sdk/client/streamableHttp.js");

            // [NEW] Polyfill EventSource for Node.js SSE support
            if (!global.EventSource) {
                global.EventSource = require("eventsource");
            }

            const mcpConfig = require("../config/mcpServers");

            for (const [name, config] of Object.entries(mcpConfig)) {
                // Skip if required env var is missing (only for env-based configs)
                if (config.env) {
                    const envVarName = Object.keys(config.env)[0];
                    if (!config.env[envVarName]) {
                        console.log(`[MCP] ⚠️ Skipping ${name}: ${envVarName} not set`);
                        continue;
                    }
                }

                try {
                    let transport;

                    // [NEW] Logic to choose between Streamable HTTP, SSE, and Stdio
                    if (config.type === "streamableHttp" || config.type === "http") {
                        console.log(`[MCP] 🌐 Connecting to ${name} via Streamable HTTP (${config.url})...`);
                        transport = new StreamableHTTPClientTransport(new URL(config.url));
                    } else if (config.type === "sse" || config.url) {
                        console.log(`[MCP] 🌐 Connecting to ${name} via SSE (${config.url})...`);
                        transport = new SSEClientTransport(new URL(config.url));
                    } else {
                        // Default to Stdio for local tools (GitHub, Tavily)
                        transport = new StdioClientTransport({
                            command: config.command,
                            args: config.args,
                            env: { ...process.env, ...config.env },
                        });
                    }

                    const client = new Client(
                        { name: "ExcelAgent", version: "1.0.0" },
                        { capabilities: {} }
                    );
                    await client.connect(transport);

                    const capabilities = await client.listTools();

                    const langchainTools = capabilities.tools.map((tool) => {
                        return new DynamicStructuredTool({
                            name: `${name}_${tool.name}`, // Namespaced tools (e.g., microsoftLearn_search)
                            description: tool.description,
                            schema: z.object({}).passthrough(),
                            func: async (args) => {
                                try {
                                    const result = await client.callTool({
                                        name: tool.name,
                                        arguments: args,
                                    });
                                    return JSON.stringify(result);
                                } catch (err) {
                                    return `Error calling tool ${tool.name}: ${err.message}`;
                                }
                            },
                        });
                    });

                    this.tools.push(...langchainTools);
                    console.log(`[MCP] ✅ Connected to ${name} (${langchainTools.length} tools)`);

                } catch (error) {
                    console.error(`[MCP] ❌ Failed to connect to ${name}:`, error.message);
                }
            }
        } catch (error) {
            console.error("[MCP] ❌ MCP initialization failed:", error.message);
            console.log("[MCP] ⚠️ Server will continue without MCP tools");
        }

        this.initialized = true;
        console.log(`[MCP] Initialization complete. Total tools: ${this.tools.length}`);
    }

    getTools() {
        return this.tools;
    }

    isInitialized() {
        return this.initialized;
    }
}

const instance = new McpService();
module.exports = { getMcpService: () => instance };
