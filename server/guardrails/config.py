"""
Guardrails AI Configuration for Excel AI Agent

Basic guards for input/output validation.
Start with: guardrails start --config=./config.py
"""

from guardrails import Guard

# Excel Assistant Guard - basic validation
excel_guard = Guard(
    name='excel-assistant',
    description='Validates Excel AI assistant inputs and outputs'
)

# Topic Relevance Guard
topic_guard = Guard(
    name='excel-topic',
    description='Ensures requests are related to Excel/spreadsheets'
)

# Output Validation Guard
output_guard = Guard(
    name='excel-output',
    description='Validates generated Office.js code'
)
