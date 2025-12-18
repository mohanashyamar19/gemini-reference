# Project Structure

## Root Directory

```
d:\Excel\
├── docs/                    # Developer documentation
├── server/                  # Backend API (Express.js)
├── src/                     # Add-in source code
├── assets/                  # Icons and static files
├── dist/                    # Build output (generated)
├── node_modules/            # Dependencies (generated)
├── manifest.xml             # Office Add-in manifest
├── package.json             # Add-in dependencies
├── webpack.config.js        # Build configuration
└── README.md                # Project overview
```

---

## `/src` - Add-in Source Code

### Feature-Based Organization
Each major feature is isolated in its own folder with internal structure.

```
src/
├── index.js                 # Entry point, Office.onReady
├── taskpane.html            # HTML template
│
├── feature-agent/           # AI Agent (The Brain)
│   ├── core/
│   │   ├── engine.js        # Main agent orchestrator
│   │   └── config.js        # Configuration constants
│   ├── executor/
│   │   └── runtime.js       # Office.js code executor
│   └── generators/
│       └── systemPrompts.js # LLM system instructions
│
├── feature-chat/            # Chat UI
│   └── components/
│       └── ChatInterface.js # React chat component
│
├── feature-functions/       # Custom Excel Functions
│   └── nlp.js               # EXTRACT, CLASSIFY, TRANSLATE
│
└── shared/                  # Shared utilities
    ├── apiClient.js         # Backend API client
    └── aiService.js         # AI service wrapper
```

### File Descriptions

| File | Purpose | Key Exports |
|------|---------|-------------|
| `index.js` | Bootstraps React app when Office.js is ready | `render()` |
| `engine.js` | Manages conversation, calls backend, triggers code execution | `ExcelAgent` class |
| `runtime.js` | Executes dynamically generated Office.js code | `executeScript()` |
| `systemPrompts.js` | Defines AI behavior and code generation rules | `SYSTEM_PROMPT` |
| `ChatInterface.js` | React component for chat UI | `ChatInterface` |
| `apiClient.js` | HTTP client for backend communication | `sendChatRequest()`, `sendGenerateRequest()` |
| `aiService.js` | Wrapper for formula function AI calls | `aiService` singleton |
| `nlp.js` | Implements EXTRACT, CLASSIFY, TRANSLATE formulas | `extract()`, `classify()`, `translate()` |

---

## `/server` - Backend API

```
server/
├── index.js                 # Express entry point
├── package.json             # Server dependencies
├── .env.example             # Environment template
├── .env                     # Actual secrets (gitignored)
│
├── routes/
│   └── chat.js              # /api/chat endpoints
│
├── services/
│   └── geminiService.js     # Google Gemini SDK wrapper
│
└── middleware/
    └── rateLimiter.js       # Rate limiting middleware
```

### File Descriptions

| File | Purpose | Key Exports |
|------|---------|-------------|
| `index.js` | Express server setup, middleware, routes | N/A (entry) |
| `chat.js` | Handles `/api/chat` and `/api/chat/generate` | Express Router |
| `geminiService.js` | Wraps Google GenerativeAI SDK | `getGeminiService()` |
| `rateLimiter.js` | Limits requests to 30/min/IP | Middleware function |

---

## `/docs` - Documentation

```
docs/
├── ARCHITECTURE.md          # System design
├── PROJECT_STRUCTURE.md     # This file
├── API_REFERENCE.md         # REST API docs
├── AGENT_SYSTEM.md          # AI behavior
└── DEVELOPMENT_GUIDE.md     # Dev setup
```

---

## Key Configuration Files

| File | Purpose |
|------|---------|
| `manifest.xml` | Office Add-in definition (icons, buttons, URLs) |
| `webpack.config.js` | Bundling configuration for React/Babel |
| `package.json` | Add-in NPM dependencies and scripts |
| `server/package.json` | Backend NPM dependencies |
| `server/.env` | Environment variables (API keys) |
