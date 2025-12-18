# Agent System

## Overview

The Excel AI Agent uses a **code generation paradigm** instead of pre-built tools. The LLM generates valid Office.js code that is executed directly against Excel.

---

## System Prompt

The system prompt (defined in `systemPrompts.js`) teaches the AI:

1. **Role**: Expert Excel assistant that writes code.
2. **Context**: Code runs inside `Excel.run(async (context) => { ... })`.
3. **Rules**: Must use `await context.sync()`, cannot redeclare `context`.
4. **Examples**: One-shot examples for common tasks.

### Key Sections

| Section | Purpose |
|---------|---------|
| Code Generation Rules | Syntax requirements for Office.js |
| Examples | One-shot learning for formatting, tables, charts |
| Smart Formatting Rules | Heuristics for professional styling |
| Error Handling | Instructions for self-correction |

---

## Code Execution Flow

```
1. User sends message
       │
       ▼
2. ExcelAgent.processMessage()
       │
       ▼
3. Backend returns AI response
       │
       ▼
4. Agent checks for ```javascript code blocks
       │
       ├── No code found → Return text response
       │
       └── Code found → Execute via ScriptExecutor
                              │
                              ▼
                        5. executeScript(code)
                              │
                              ▼
                        6. new Function() inside Excel.run()
                              │
                              ▼
                        7. Return result to agent
                              │
                              ▼
                        8. Agent generates follow-up
```

---

## Script Executor

Located in `src/feature-agent/executor/runtime.js`.

### How It Works

```javascript
export async function executeScript(script) {
  await Excel.run(async (context) => {
    // Create dynamic function with context in scope
    const func = new Function("context", "Excel", `
      return (async () => {
        ${script}
      })();
    `);
    await func(context, Excel);
    await context.sync();
  });
}
```

### Safety Considerations

| Risk | Mitigation |
|------|------------|
| Malicious code | Office.js sandbox limits damage |
| Syntax errors | Caught and returned to agent for correction |
| Infinite loops | Excel timeout mechanisms |

---

## Smart Formatting Rules

When the AI is asked to "format" or "make it look professional":

| Element | Style |
|---------|-------|
| Headers | Bold, #4472C4 background, white text |
| Borders | Thin, #D9D9D9 horizontal lines |
| Columns | Auto-fit after data changes |
| Currency | `$#,##0.00` for Price/Cost/Sales columns |
| Dates | `mm/dd/yyyy` format |

---

## Conversation History

The agent maintains a message history array:

```javascript
this.history = [
  { role: "user", content: "Create a table" },
  { role: "assistant", content: "```javascript\n...\n```" },
  { role: "user", content: "[System] Code execution result: Success" },
  { role: "assistant", content: "Done! I created the table." }
];
```

**System messages** (like code execution results) are prefixed with `[System]`.

---

## Error Recovery

If code execution fails:
1. Error message is added to history.
2. Agent receives the error.
3. Agent generates corrected code.
4. Process repeats (up to 3 attempts).

---

## Extending the Agent

### Adding New Capabilities

1. **Update System Prompt**: Add examples in `systemPrompts.js`.
2. **No code changes needed**: The agent will learn from examples.

### Example: Teaching Chart Creation

```javascript
// In systemPrompts.js, add:
**User**: "Create a bar chart for column B"
**Code**:
\`\`\`javascript
const sheet = context.workbook.worksheets.getActiveWorksheet();
const range = sheet.getRange("A1:B10");
const chart = sheet.charts.add("ColumnClustered", range, "Auto");
chart.title.text = "Sales Data";
await context.sync();
\`\`\`
```

The agent will now understand how to create charts.
