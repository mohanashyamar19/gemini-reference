/**
 * Context Fetcher - The Agent's "Eyes"
 * Reads Excel workbook structure and active sheet data.
 * Implements selective truncation to manage token budget.
 */

/* global Excel */
import Logger from "../../shared/Logger";

const NS = "ContextFetcher";
const MAX_ROWS_TO_SEND = 500; // Increased to 500 (Gemini Flash has 1M token context)
const MAX_COLS_TO_SEND = 50;  // Increased to 50 for wide datasets

/**
 * Fetches Excel context including all sheet names and active sheet data.
 * @returns {Promise<string>} Formatted markdown context for the AI
 */
export async function fetchExcelContext() {
    try {
        return await Excel.run(async (context) => {
            // 1. Get all worksheet names
            const worksheets = context.workbook.worksheets;
            worksheets.load("items/name");

            // 2. Get active worksheet
            const activeSheet = context.workbook.worksheets.getActiveWorksheet();
            activeSheet.load("name");

            // 3. Get used range of active sheet
            const usedRange = activeSheet.getUsedRange();
            usedRange.load(["values", "rowCount", "columnCount"]);

            await context.sync();

            // Extract sheet names
            const allSheetNames = worksheets.items.map(sheet => sheet.name);
            const activeSheetName = activeSheet.name;

            Logger.debug(NS, "Fetched workbook context", {
                sheetCount: allSheetNames.length,
                activeSheet: activeSheetName
            });

            // 4. Process data with truncation
            let dataRows = usedRange.values || [];
            let truncated = false;

            if (dataRows.length > MAX_ROWS_TO_SEND) {
                dataRows = dataRows.slice(0, MAX_ROWS_TO_SEND);
                truncated = true;
            }

            // Limit columns
            if (dataRows.length > 0 && dataRows[0].length > MAX_COLS_TO_SEND) {
                dataRows = dataRows.map(row => row.slice(0, MAX_COLS_TO_SEND));
            }

            // 5. Format as Markdown table
            const markdownTable = formatAsMarkdownTable(dataRows);

            // 6. Construct final context string
            const contextString = buildContextString({
                allSheetNames,
                activeSheetName,
                markdownTable,
                truncated,
                totalRows: usedRange.rowCount,
                totalCols: usedRange.columnCount
            });

            Logger.info(NS, "Context generated", {
                contextLength: contextString.length,
                rowsSent: dataRows.length,
                truncated
            });

            return contextString;
        });
    } catch (error) {
        Logger.error(NS, "Failed to fetch Excel context", {
            error: error.message,
            stack: error.stack
        });

        // Return minimal context on error - don't crash the agent
        return "[EXCEL CONTEXT]\nUnable to read workbook data. The workbook may be empty or inaccessible.";
    }
}

/**
 * Formats 2D array as Markdown table
 * @param {Array<Array<any>>} data - 2D array of cell values
 * @returns {string} Markdown formatted table
 */
function formatAsMarkdownTable(data) {
    if (!data || data.length === 0) {
        return "*(No data in active sheet)*";
    }

    const lines = [];

    // Header row
    const headers = data[0].map(cell => String(cell ?? "").trim() || "(empty)");
    lines.push("| " + headers.join(" | ") + " |");

    // Separator row
    lines.push("| " + headers.map(() => "---").join(" | ") + " |");

    // Data rows
    for (let i = 1; i < data.length; i++) {
        const row = data[i].map(cell => {
            const str = String(cell ?? "").trim();
            // Truncate long cell values
            return str.length > 50 ? str.substring(0, 47) + "..." : str;
        });
        lines.push("| " + row.join(" | ") + " |");
    }

    return lines.join("\n");
}

/**
 * Builds the final context string for the AI
 * @param {Object} params - Context parameters
 * @returns {string} Formatted context string
 */
function buildContextString({ allSheetNames, activeSheetName, markdownTable, truncated, totalRows, totalCols }) {
    const lines = [
        "[EXCEL CONTEXT]",
        "",
        "**Workbook Summary:**",
        `- All Sheets: ${allSheetNames.join(", ")} (${allSheetNames.length} total)`,
        `- Active Sheet: **${activeSheetName}**`,
        `- Data Range: ${totalRows} rows × ${totalCols} columns`,
        "",
        "**Active Sheet Data (Headers + First 10 Rows):**",
        "",
        markdownTable
    ];

    if (truncated) {
        lines.push("");
        lines.push(`*--- DATA TRUNCATED (showing ${MAX_ROWS_TO_SEND} of ${totalRows} rows) ---*`);
    }

    lines.push("");
    lines.push("[/EXCEL CONTEXT]");

    return lines.join("\n");
}

export default { fetchExcelContext };
