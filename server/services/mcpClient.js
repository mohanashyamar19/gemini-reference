/**
 * MCP Client for Tavily Web Search
 * Connects to the Tavily MCP server for AI-optimized web search.
 */

const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const { logger } = require("../utils/logger");

let tavilyClient = null;

/**
 * Initialize the Tavily MCP client
 * @returns {Promise<Client>} The connected MCP client
 */
async function initTavilyClient() {
    if (tavilyClient) {
        return tavilyClient;
    }

    if (!process.env.TAVILY_API_KEY) {
        logger.warn("TAVILY_API_KEY not set. Web search will be disabled.");
        return null;
    }

    try {
        logger.info("Initializing Tavily MCP client...");

        tavilyClient = new Client({
            name: "excel-agent",
            version: "1.0.0",
        });

        const transport = new StdioClientTransport({
            command: "npx",
            args: ["-y", "@anthropic/mcp-server-tavily"],
            env: {
                ...process.env,
                TAVILY_API_KEY: process.env.TAVILY_API_KEY,
            },
        });

        await tavilyClient.connect(transport);
        logger.info("Tavily MCP client connected successfully");

        return tavilyClient;
    } catch (error) {
        logger.error("Failed to initialize Tavily MCP client", {
            error: error.message,
            stack: error.stack,
        });
        tavilyClient = null;
        return null;
    }
}

/**
 * Get the Tavily client instance
 * @returns {Client|null} The MCP client or null if not initialized
 */
function getTavilyClient() {
    return tavilyClient;
}

/**
 * Close the Tavily MCP client connection
 */
async function closeTavilyClient() {
    if (tavilyClient) {
        try {
            await tavilyClient.close();
            logger.info("Tavily MCP client closed");
        } catch (error) {
            logger.error("Error closing Tavily client", { error: error.message });
        }
        tavilyClient = null;
    }
}

module.exports = {
    initTavilyClient,
    getTavilyClient,
    closeTavilyClient,
};
