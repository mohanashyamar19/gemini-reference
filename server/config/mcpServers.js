/**
 * MCP Server Configuration
 * Defines the executable commands for GitHub and Tavily.
 */
module.exports = {
    // 1. GitHub: For reading code, issues, and PRs
    github: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-github"],
        env: {
            GITHUB_PERSONAL_ACCESS_TOKEN: process.env.GITHUB_PERSONAL_ACCESS_TOKEN,
        },
    },

    // 2. Tavily: For deep research and precise answers
    tavily: {
        command: "npx",
        args: ["-y", "tavily-mcp@latest"],
        env: {
            TAVILY_API_KEY: process.env.TAVILY_API_KEY,
        },
    },

    // 3. Microsoft Learn: Official Microsoft Documentation MCP Server
    // Uses Streamable HTTP protocol for remote MCP connection
    microsoftLearn: {
        type: "http",
        url: "https://learn.microsoft.com/api/mcp"
    },

    // 4. Sequential Thinking: For multi-step planning and reasoning
    sequentialThinking: {
        command: "npx",
        args: ["-y", "@modelcontextprotocol/server-sequential-thinking"],
        env: {
            // Use your Gemini Key for the thinking tool
            GEMINI_API_KEY: process.env.GEMINI_API_KEY,
        },
    }
};
