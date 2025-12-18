# Architecture

## Overview

Excel AI Agent follows a **client-server architecture** where the Excel Add-in (client) communicates with a backend API that proxies requests to Google Gemini.

```
┌─────────────────────────────────────────────────────────────────┐
│                         Excel Desktop/Web                        │
│  ┌─────────────────────────────────────────────────────────────┐│
│  │                    Excel AI Agent Add-in                     ││
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  ││
│  │  │ Chat UI      │  │ Agent Engine │  │ Script Executor  │  ││
│  │  │ (React)      │──│ (Orchestrator)│──│ (Office.js)      │  ││
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  ││
│  └─────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTP/HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      Backend API (Express.js)                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────────┐  │
│  │ Rate Limiter │──│ Chat Routes  │──│ Gemini Service       │  │
│  │ (Middleware) │  │ (/api/chat)  │  │ (Google GenAI SDK)   │  │
│  └──────────────┘  └──────────────┘  └──────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ HTTPS
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     Google Gemini API                            │
└─────────────────────────────────────────────────────────────────┘
```

## Core Principles

### 1. Dynamic Code Generation (No Static Tools)
Instead of pre-built functions like `setBold()` or `createTable()`, the agent:
1. Receives a natural language request.
2. Generates valid Office.js code.
3. Executes it via the `ScriptExecutor`.

**Why?** This enables unlimited capabilities without writing thousands of wrapper functions.

### 2. Secure API Key Management
API keys are **never stored in client-side code**. All LLM requests go through the backend.

### 3. Modularity
No file exceeds 550 lines. Features are isolated in `feature-*` folders.

## Data Flow

### Chat Request Flow
```
User Input
    │
    ▼
ChatInterface.js  ──────►  ExcelAgent.processMessage()
                                  │
                                  ▼
                           apiClient.sendChatRequest()
                                  │
                                  ▼ (HTTP POST)
                           Backend /api/chat
                                  │
                                  ▼
                           geminiService.chat()
                                  │
                                  ▼ (Gemini API)
                           Response with Code
                                  │
                                  ▼
                           ScriptExecutor.executeScript()
                                  │
                                  ▼
                           Excel Workbook Modified
```

### Formula Function Flow
```
=EXTRACT(A1, "email")
    │
    ▼
nlp.js (extract function)
    │
    ▼
aiService.generateText()
    │
    ▼
apiClient.sendGenerateRequest()
    │
    ▼
Backend /api/chat/generate
    │
    ▼
Gemini Response → Cell Value
```

## Security Considerations

| Layer | Protection |
|-------|------------|
| API Key | Stored only in server `.env`, never on client |
| Rate Limiting | 30 requests/minute/IP via `express-rate-limit` |
| CORS | Restricted to `https://localhost:3000` |
| Code Execution | Runs inside `Excel.run()` sandbox |
