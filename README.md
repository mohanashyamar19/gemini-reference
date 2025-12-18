# Excel AI Agent

An intelligent, agentic Excel Add-in powered by Google Gemini. The agent can understand natural language requests and dynamically generate Office.js code to perform complex spreadsheet operations.

## Features

- **Dynamic Code Generation**: No pre-built tools - the AI generates Office.js code on-the-fly.
- **Smart Formatting**: Automatic professional styling for tables and data.
- **NLP Functions**: Custom Excel formulas (`EXTRACT`, `CLASSIFY`, `TRANSLATE`) powered by AI.
- **SaaS Backend**: Secure API key storage with rate limiting.

## Quick Start

### Prerequisites
- Node.js 20+
- Excel (Desktop or Web)

### Installation

```bash
# 1. Install Add-in dependencies
npm install

# 2. Install Backend dependencies
cd server
npm install
cd ..

# 3. Configure API Key
cp server/.env.example server/.env
# Edit server/.env and add your GEMINI_API_KEY
```

### Running

```bash
# Terminal 1: Start Backend
cd server
node index.js

# Terminal 2: Start Add-in Dev Server
npm start
```

### Sideloading in Excel
1. Open Excel
2. Insert > My Add-ins > Upload My Add-in
3. Select `manifest.xml`

## Documentation

| Document | Description |
|----------|-------------|
| [Architecture](docs/ARCHITECTURE.md) | System design and component interactions |
| [Project Structure](docs/PROJECT_STRUCTURE.md) | Folder and file organization |
| [API Reference](docs/API_REFERENCE.md) | Backend REST API documentation |
| [Agent System](docs/AGENT_SYSTEM.md) | AI agent behavior and prompts |
| [Development Guide](docs/DEVELOPMENT_GUIDE.md) | Setup, debugging, and contribution |

## Tech Stack

- **Frontend**: React, Fluent UI, Office.js
- **Backend**: Express.js, Google Generative AI SDK
- **Build**: Webpack, Babel
