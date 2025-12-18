# Development Guide

## Prerequisites

- **Node.js**: v20.10.0 or higher
- **npm**: v10.2.0 or higher
- **Excel**: Desktop (Windows/Mac) or Excel Online
- **Google Cloud**: Gemini API key

---

## Initial Setup

### 1. Clone and Install

```bash
# Install Add-in dependencies
npm install

# Install Backend dependencies
cd server
npm install
cd ..
```

### 2. Configure Environment

```bash
# Copy environment template
cp server/.env.example server/.env

# Edit and add your API key
# server/.env:
GEMINI_API_KEY=your_actual_api_key_here
PORT=4000
```

### 3. Install SSL Certificates (for Office Add-in)

```bash
npx office-addin-dev-certs install
```

---

## Running the Application

### Development Mode

**Terminal 1: Backend**
```bash
cd server
node index.js
# or with auto-reload:
npm run dev
```

**Terminal 2: Add-in**
```bash
npm start
```

### Production Build

```bash
npm run build
```

Output is in `dist/` folder.

---

## Sideloading the Add-in

### Excel Desktop (Windows)
1. Open Excel
2. Go to **Insert** > **My Add-ins** > **Upload My Add-in**
3. Browse to `manifest.xml`
4. Click **Upload**

### Excel Desktop (Mac)
1. Open Excel
2. Go to **Insert** > **Add-ins** > **My Add-ins**
3. Click **Manage My Add-ins**
4. Click **+** and select `manifest.xml`

### Excel Online
1. Go to excel.office.com
2. Open a workbook
3. **Insert** > **Office Add-ins** > **Upload My Add-in**
4. Browse to `manifest.xml`

---

## Project Scripts

| Script | Command | Description |
|--------|---------|-------------|
| Start Dev | `npm start` | Run webpack dev server |
| Build | `npm run build` | Production build |
| Start Backend | `cd server && node index.js` | Start API server |
| Start Backend (dev) | `cd server && npm run dev` | Backend with nodemon |

---

## Debugging

### Add-in Debugging

1. Open Excel with the add-in loaded
2. Press **F12** (Windows) or **Cmd+Option+I** (Mac) to open DevTools
3. Or right-click in the taskpane > **Inspect**

### Backend Debugging

```bash
# Run with Node inspector
node --inspect server/index.js
```

Then open `chrome://inspect` in Chrome.

### Common Issues

| Issue | Solution |
|-------|----------|
| "Manifest not valid" | Run `npx office-addin-manifest validate manifest.xml` |
| Add-in shows "Sideload message" | Ensure `office.js` script is in `taskpane.html` |
| Port 3000 in use | Kill process: `npx kill-port 3000` |
| Port 4000 in use | Kill process: `npx kill-port 4000` |
| CORS errors | Ensure backend CORS allows your origin |
| Rate limit hit | Wait 1 minute or increase limit in `rateLimiter.js` |

---

## Code Style

### Modularity Rules

- **Max 550 lines per file**
- If a file grows, split into sub-modules
- Use feature-based folders (`feature-agent/`, `feature-chat/`)

### Naming Conventions

| Type | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `ChatInterface.js` |
| Utilities | camelCase | `apiClient.js` |
| Constants | UPPER_SNAKE | `SYSTEM_PROMPT` |
| Functions | camelCase | `executeScript()` |

---

## Testing

### Manual Testing Checklist

- [ ] Backend starts without errors
- [ ] Add-in loads in Excel
- [ ] Chat UI renders
- [ ] Simple request works ("Hello")
- [ ] Code execution works ("Highlight cell A1")
- [ ] Formula functions work (`=EXTRACT(A1, "email")`)

### API Testing with cURL

```bash
# Health check
curl http://localhost:4000/health

# Chat request
curl -X POST http://localhost:4000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Say hello"}]}'
```

---

## Deployment

### Backend Deployment

1. Deploy `server/` to a Node.js host (Vercel, Railway, Render)
2. Set `GEMINI_API_KEY` as environment variable
3. Update `apiClient.js` with production URL

### Add-in Deployment

1. Run `npm run build`
2. Deploy `dist/` to a static host (Azure, AWS S3)
3. Update `manifest.xml` with production URLs
4. Submit to Office Add-in Store (optional)

---

## Contributing

1. Create a feature branch
2. Follow code style guidelines
3. Update documentation if needed
4. Test in Excel before submitting
