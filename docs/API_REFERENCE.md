# API Reference

## Base URL

```
http://localhost:4000/api
```

---

## Endpoints

### POST `/chat`

Sends a conversation to Gemini and returns the response.

**Request Body:**
```json
{
  "messages": [
    { "role": "user", "content": "Highlight the header row in blue" },
    { "role": "assistant", "content": "..." }
  ],
  "systemPrompt": "Optional system instruction override"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `messages` | Array | Yes | Conversation history |
| `messages[].role` | String | Yes | `"user"` or `"assistant"` |
| `messages[].content` | String | Yes | Message text |
| `systemPrompt` | String | No | Override default system prompt |

**Response:**
```json
{
  "response": "```javascript\nconst sheet = context.workbook.worksheets.getActiveWorksheet();\n..."
}
```

**Error Response:**
```json
{
  "error": "Messages array is required"
}
```

**Status Codes:**
| Code | Meaning |
|------|---------|
| 200 | Success |
| 400 | Bad request (missing fields) |
| 429 | Rate limit exceeded |
| 500 | Server/Gemini error |

---

### POST `/chat/generate`

Simple text generation for formula functions.

**Request Body:**
```json
{
  "prompt": "Extract the email from: Contact john@example.com for details"
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | String | Yes | Text prompt for generation |

**Response:**
```json
{
  "response": "john@example.com"
}
```

---

### GET `/health`

Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-12-12T07:00:00.000Z"
}
```

---

## Rate Limiting

All endpoints are rate-limited to **30 requests per minute per IP**.

**Rate Limit Headers:**
```
X-RateLimit-Limit: 30
X-RateLimit-Remaining: 29
X-RateLimit-Reset: 1702368060
```

**Rate Limit Exceeded Response:**
```json
{
  "error": "Too many requests, please try again later."
}
```

---

## CORS

The backend only accepts requests from:
- `https://localhost:3000`
- `https://localhost:3001`
- `null` (for Office Add-in iframe)

---

## Authentication

Currently, there is **no authentication**. For production:
1. Add API key or JWT authentication.
2. Implement user/tenant identification.
3. Add usage tracking per user.

---

## Example: cURL

```bash
# Chat request
curl -X POST http://localhost:4000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Create a chart"}]}'

# Simple generation
curl -X POST http://localhost:4000/api/chat/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Translate hello to Spanish"}'

# Health check
curl http://localhost:4000/health
```
