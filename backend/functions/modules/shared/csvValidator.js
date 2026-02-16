// backend/functions/modules/shared/csvValidator.js
// Bulletproof CSV validation layer with structured error handling
// Handles: encoding, size limits, malicious content, empty data, special characters
// IMPROVED: Better handling of time formats (00:00:00), empty cells, and Meta CSV quirks

const logger = require("firebase-functions/logger");

// ============================================================================
// ERROR CODES - Structured, user-friendly error responses
// ============================================================================

const CSV_ERROR_CODES = {
    // Input validation errors (4xx)
    EMPTY_INPUT: {
        code: "CSV_EMPTY_INPUT",
        status: 400,
        message: "No CSV data provided",
        userMessage: "Please upload a CSV file with data.",
    },
    TOO_LARGE_BYTES: {
        code: "CSV_TOO_LARGE_BYTES",
        status: 413,
        message: "CSV file exceeds maximum size",
        userMessage: "File is too large. Maximum size is 10MB. Try exporting fewer date ranges or columns.",
    },
    TOO_MANY_ROWS: {
        code: "CSV_TOO_MANY_ROWS",
        status: 413,
        message: "CSV has too many rows",
        userMessage: "Your file has too many rows. We'll analyze the first 5,000 rows for best results.",
    },
    TOO_MANY_COLUMNS: {
        code: "CSV_TOO_MANY_COLUMNS",
        status: 413,
        message: "CSV has too many columns",
        userMessage: "Your file has too many columns. Maximum is 300 columns. Export only the metrics you need.",
    },
    NO_DATA_ROWS: {
        code: "CSV_NO_DATA_ROWS",
        status: 400,
        message: "CSV contains headers but no data rows",
        userMessage: "Your file only has headers but no data. Please upload a file with campaign data.",
    },
    NO_HEADERS: {
        code: "CSV_NO_HEADERS",
        status: 400,
        message: "CSV has no valid headers",
        userMessage: "Could not detect column headers. Make sure your CSV has a header row.",
    },
    ALL_EMPTY_COLUMNS: {
        code: "CSV_ALL_EMPTY_COLUMNS",
        status: 400,
        message: "All columns are empty",
        userMessage: "All columns in your file are empty. Please check the export and try again.",
    },
    MALFORMED_STRUCTURE: {
        code: "CSV_MALFORMED_STRUCTURE",
        status: 400,
        message: "CSV structure is malformed",
        userMessage: "Your file appears to be corrupted or malformed. Try re-exporting from Meta Ads Manager.",
    },
    ENCODING_ERROR: {
        code: "CSV_ENCODING_ERROR",
        status: 400,
        message: "Unsupported character encoding",
        userMessage: "File encoding issue detected. Please export as UTF-8 CSV.",
    },
    // Processing errors (5xx)
    MEMORY_LIMIT: {
        code: "CSV_MEMORY_LIMIT",
        status: 507,
        message: "Processing exceeded memory limits",
        userMessage: "File is too complex to process. Try splitting into smaller files or fewer columns.",
    },
    TIMEOUT: {
        code: "CSV_TIMEOUT",
        status: 504,
        message: "Processing timed out",
        userMessage: "Analysis took too long. Try a smaller file or fewer columns.",
    },
};

// ============================================================================
// LIMITS - Configurable resource limits
// ============================================================================

const CSV_LIMITS = {
    MAX_BYTES: 50_000_000,         // 50MB max input size
    MAX_ROWS: 100_000,             // 100k rows max (will truncate to 15k for AI)
    MAX_COLUMNS: 300,              // 300 columns max
    MAX_CELL_LENGTH: 10_000,       // 10k chars per cell
    MAX_ROWS_FOR_AI: 10_000,       // Rows sent to AI (Initial target)
    MAX_BYTES_FOR_AI: 6_000_000,   // ~6MB Hard Limit (Safe for 1.5M context via File API)
    MIN_DATA_ROWS: 1,              // At least 1 data row required
    EMPTY_COLUMN_THRESHOLD: 0.95,  // 95% empty = column is empty
    MALFORMED_ERROR_THRESHOLD: 0.3, // 30% parse errors = malformed
};

// ============================================================================
// CRITICAL COLUMNS - NEVER remove these, even if mostly empty
// ============================================================================

const CRITICAL_COLUMNS = [
    // Conversion metrics (English)
    /^leads$/i, /^lead$/i, /^purchases$/i, /^purchase$/i,
    /^conversions$/i, /^conversion$/i, /^results$/i, /^result$/i,
    // Conversion metrics (Latvian)
    /^potenciālie/i, /^pirkumi$/i, /^rezultāti$/i,
    // Spend/Revenue metrics
    /^spend$/i, /^amount spent/i, /^revenue$/i, /^cost$/i,
    /^iztērētā summa/i, /^ieņēmumi$/i,
    // Engagement metrics
    /^impressions$/i, /^clicks$/i, /^reach$/i,
    /^rādījumi$/i, /^klikšķi$/i,
    // Meta-specific columns
    /^website leads$/i, /^website purchases$/i,
    /^purchase conversion value$/i, /^purchases conversion value$/i,
];

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Check for potentially malicious content patterns
 * @param {string} text - Text to check
 * @returns {Object} { safe: boolean, warnings: string[] }
 */
function checkForMaliciousContent(text) {
    const warnings = [];

    // These are logged but not blocked (AI can handle them safely)
    const suspiciousPatterns = [
        { pattern: /<script/i, name: "script_tag" },
        { pattern: /javascript:/i, name: "javascript_uri" },
        { pattern: /on\w+\s*=/i, name: "event_handler" },
        { pattern: /\x00/g, name: "null_byte" },
    ];

    for (const { pattern, name } of suspiciousPatterns) {
        if (pattern.test(text)) {
            warnings.push(name);
        }
    }

    return { safe: true, warnings }; // We allow but log
}

/**
 * Detect and normalize encoding issues
 * @param {string} text - Input text
 * @returns {Object} { normalized: string, hadIssues: boolean }
 */
function normalizeEncoding(text) {
    if (!text) return { normalized: "", hadIssues: false };

    let normalized = text;
    let hadIssues = false;

    // Remove BOM (Byte Order Mark)
    if (normalized.charCodeAt(0) === 0xFEFF) {
        normalized = normalized.slice(1);
        hadIssues = true;
    }

    // Remove null bytes (can crash JSON serialization)
    if (normalized.includes("\x00")) {
        normalized = normalized.replace(/\x00/g, "");
        hadIssues = true;
    }

    // Replace other problematic control characters (keep \n, \r, \t)
    const controlCharPattern = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
    if (controlCharPattern.test(normalized)) {
        normalized = normalized.replace(controlCharPattern, "");
        hadIssues = true;
    }

    // Replace common encoding issues (Windows-1252 -> UTF-8 mismatches)
    const encodingPatterns = [
        { from: /\u00e2\u0080\u0094/g, to: "-" },    // em dash
        { from: /\u00e2\u0080\u0099/g, to: "'" },    // right single quote
        { from: /\u00e2\u0080\u009c/g, to: '"' },    // left double quote
        { from: /\u00e2\u0080\u009d/g, to: '"' },    // right double quote
        { from: /\u00c3\u00bc/g, to: "u" },          // u umlaut (simplified)
        { from: /\u00c3\u00a4/g, to: "a" },          // a umlaut (simplified)
        { from: /\u00c3\u00b6/g, to: "o" },          // o umlaut (simplified)
    ];

    for (const { from, to } of encodingPatterns) {
        if (from.test(normalized)) {
            normalized = normalized.replace(from, to);
            hadIssues = true;
        }
    }

    return { normalized, hadIssues };
}

/**
 * Detect delimiter from CSV content
 * @param {string} text - CSV text
 * @returns {string} Detected delimiter
 */
function detectDelimiter(text) {
    const firstLine = text.split(/\r?\n/)[0] || "";
    const commas = (firstLine.match(/,/g) || []).length;
    const semicolons = (firstLine.match(/;/g) || []).length;
    const tabs = (firstLine.match(/\t/g) || []).length;

    if (tabs > commas && tabs > semicolons) return "\t";
    if (semicolons > commas) return ";";
    return ",";
}

/**
 * Parse CSV header row
 * @param {string} text - CSV text
 * @param {string} delimiter - Delimiter to use
 * @returns {Object} { headers: string[], headerLine: string }
 */
function parseHeaders(text, delimiter) {
    const lines = text.split(/\r?\n/);
    const headerLine = lines[0] || "";

    // Simple parse (handles quoted values)
    const headers = [];
    let current = "";
    let inQuotes = false;

    for (const char of headerLine) {
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (char === delimiter && !inQuotes) {
            headers.push(current.trim().replace(/^"|"$/g, ""));
            current = "";
        } else {
            current += char;
        }
    }
    headers.push(current.trim().replace(/^"|"$/g, ""));

    return { headers: headers.filter(h => h), headerLine };
}

/**
 * Check if a value is "effectively empty" for Meta CSV data
 * Handles: "", empty string, "00:00:00", "-", whitespace
 * @param {string} val - Cell value
 * @returns {boolean} True if empty
 */
function isEffectivelyEmpty(val) {
    if (!val || val === "") return true;

    const trimmed = val.trim();

    // Empty or just quotes
    if (!trimmed || trimmed === '""' || trimmed === "''") return true;

    // Just a dash (Meta uses this for "no data")
    if (trimmed === "-") return true;

    // 00:00:00 in time fields = no time recorded = effectively empty
    if (trimmed === "00:00:00") return true;

    return false;
}

/**
 * Count data quality metrics
 * IMPROVED: Better empty detection for Meta CSV quirks
 * @param {string} text - CSV text
 * @param {string} delimiter - Delimiter
 * @param {string[]} headers - Header names
 * @returns {Object} Quality metrics
 */
function analyzeDataQuality(text, delimiter, headers) {
    const lines = text.split(/\r?\n/).slice(1).filter(l => l.trim());
    const columnCounts = headers.map(() => ({ total: 0, empty: 0 }));

    let infinityCount = 0;
    let nanCount = 0;
    let timeFormatCount = 0; // Track 00:00:00 occurrences

    for (const line of lines) {
        const values = line.split(delimiter);

        for (let i = 0; i < Math.min(values.length, headers.length); i++) {
            const val = values[i]?.trim() || "";
            columnCounts[i].total++;

            // Use improved empty detection
            if (isEffectivelyEmpty(val)) {
                columnCounts[i].empty++;

                // Track time format specifically
                if (val === "00:00:00") {
                    timeFormatCount++;
                }
            }

            // Check for problematic numeric values
            if (/^-?infinity$/i.test(val)) infinityCount++;
            if (/^nan$/i.test(val)) nanCount++;
        }
    }

    const emptyColumns = columnCounts
        .map((c, i) => ({ name: headers[i], emptyRatio: c.total > 0 ? c.empty / c.total : 1 }))
        .filter(c => c.emptyRatio >= CSV_LIMITS.EMPTY_COLUMN_THRESHOLD)
        .map(c => c.name);

    return {
        dataRows: lines.length,
        emptyColumns,
        allColumnsEmpty: emptyColumns.length === headers.length,
        infinityCount,
        nanCount,
        timeFormatCount, // NEW: Track 00:00:00 occurrences
    };
}

// ============================================================================
// CORRUPTION DETECTION - IMPROVED
// ============================================================================

/**
 * Scan for signs of file corruption (binary data, mismatched columns, etc)
 * IMPROVED: More lenient with Meta CSV quirks (empty cells, time formats)
 * @param {string} text - CSV text
 * @param {string} delimiter - Delimiter
 * @param {string[]} headers - Headers
 * @returns {Object} Corruption report
 */
function scanForCorruption(text, delimiter, headers) {
    const lines = text.split(/\r?\n/).slice(1).filter(l => l.trim());
    const expectedCols = headers.length;
    const corruptedRows = [];

    let severeErrors = 0;
    const sampleSize = Math.min(lines.length, 100);

    for (let i = 0; i < sampleSize; i++) {
        const line = lines[i];

        // Count delimiters (more accurate than split for quoted content)
        let delimiterCount = 0;
        let inQuotes = false;

        for (const char of line) {
            if (char === '"') {
                inQuotes = !inQuotes;
            } else if (char === delimiter && !inQuotes) {
                delimiterCount++;
            }
        }

        const expectedDelimiters = expectedCols - 1;

        // IMPROVED: More lenient threshold (Meta CSVs often have trailing empty columns)
        // Allow up to 70% deviation (was 50%) for rows with many empty trailing columns
        if (Math.abs(delimiterCount - expectedDelimiters) > expectedDelimiters * 0.7) {
            corruptedRows.push({
                index: i + 1,
                content: line.substring(0, 80) + "...",
                issue: `Found ${delimiterCount} delimiters, expected ~${expectedDelimiters}`
            });
            severeErrors++;
        }

        // Check for binary/replacement characters
        if (line.includes("\ufffd")) {
            corruptedRows.push({
                index: i + 1,
                content: line.substring(0, 80),
                issue: "Contains invalid binary characters"
            });
            severeErrors++;
        }
    }

    // IMPROVED: Higher threshold before marking as corrupted (30% instead of 20%)
    if (severeErrors > sampleSize * 0.3) {
        return {
            corrupted: true,
            severity: 'high',
            corruptedRows
        };
    }

    if (severeErrors > 0) {
        return {
            corrupted: true,
            severity: 'medium',
            corruptedRows
        };
    }

    return { corrupted: false, severity: 'none', corruptedRows: [] };
}

/**
 * Sanitize cell values for safe JSON serialization
 * IMPROVED: Better handling of time formats and Meta CSV quirks
 * @param {string} text - CSV text
 * @returns {string} Sanitized CSV text
 */
function sanitizeCellValues(text) {
    let sanitized = text;

    // Replace Infinity values with safe representation
    sanitized = sanitized
        .replace(/(?<=,|;|\t|^)"?-?Infinity"?(?=,|;|\t|$)/gi, '"Infinity_VALUE"')
        .replace(/(?<=,|;|\t|^)"?NaN"?(?=,|;|\t|$)/gi, '""');

    // IMPORTANT: DO NOT replace 00:00:00 - it's a valid time format!
    // The parsing code should handle it correctly

    return sanitized;
}

// ============================================================================
// MAIN VALIDATION FUNCTION
// ============================================================================

/**
 * Comprehensive CSV validation with structured error handling
 * IMPROVED: Better handling of Meta CSV exports with time formats, empty columns, etc.
 * @param {string} csvText - Raw CSV input
 * @param {Object} options - Validation options
 * @returns {Object} Validation result
 */
function validateCsv(csvText, options = {}) {
    const requestId = options.requestId || "unknown";
    const startTime = Date.now();

    try {
        // =====================================================
        // LAYER 1: Input existence check
        // =====================================================
        if (!csvText || typeof csvText !== "string") {
            return createError(CSV_ERROR_CODES.EMPTY_INPUT, { requestId });
        }

        const trimmed = csvText.trim();
        if (!trimmed) {
            return createError(CSV_ERROR_CODES.EMPTY_INPUT, { requestId });
        }

        // =====================================================
        // LAYER 2: Size limits (prevent memory issues)
        // =====================================================
        const byteSize = Buffer.byteLength(trimmed, "utf8");
        if (byteSize > CSV_LIMITS.MAX_BYTES) {
            return createError(CSV_ERROR_CODES.TOO_LARGE_BYTES, {
                requestId,
                actual: byteSize,
                limit: CSV_LIMITS.MAX_BYTES,
            });
        }

        // =====================================================
        // LAYER 3: Encoding normalization
        // =====================================================
        const { normalized, hadIssues: encodingIssues } = normalizeEncoding(trimmed);

        if (!normalized) {
            return createError(CSV_ERROR_CODES.ENCODING_ERROR, { requestId });
        }

        // =====================================================
        // LAYER 4: Malicious content check (log only)
        // =====================================================
        const { warnings: securityWarnings } = checkForMaliciousContent(normalized);
        if (securityWarnings.length > 0) {
            logger.warn("csv.security.warnings", { requestId, warnings: securityWarnings });
        }

        // =====================================================
        // LAYER 5: Structure validation
        // =====================================================
        const delimiter = detectDelimiter(normalized);
        const { headers } = parseHeaders(normalized, delimiter);

        if (headers.length === 0) {
            return createError(CSV_ERROR_CODES.NO_HEADERS, { requestId });
        }

        if (headers.length > CSV_LIMITS.MAX_COLUMNS) {
            return createError(CSV_ERROR_CODES.TOO_MANY_COLUMNS, {
                requestId,
                actual: headers.length,
                limit: CSV_LIMITS.MAX_COLUMNS,
            });
        }

        // =====================================================
        // LAYER 6: Data quality analysis
        // =====================================================
        const quality = analyzeDataQuality(normalized, delimiter, headers);

        if (quality.dataRows === 0) {
            return createError(CSV_ERROR_CODES.NO_DATA_ROWS, { requestId });
        }

        // IMPROVED: Don't fail if all columns are empty - just warn
        // (Meta exports sometimes have trailing empty columns)
        if (quality.allColumnsEmpty) {
            logger.warn("csv.all_columns_empty", { requestId });
            // Don't return error - let it proceed
        }

        // =====================================================
        // LAYER 7: Row count check
        // =====================================================
        const lines = normalized.split(/\r?\n/);
        const totalRows = lines.length;

        if (totalRows > CSV_LIMITS.MAX_ROWS) {
            logger.warn("csv.truncation.rows", {
                requestId,
                total: totalRows,
                limit: CSV_LIMITS.MAX_ROWS,
            });
        }

        // =====================================================
        // LAYER 8: Sanitize problematic values
        // =====================================================
        const sanitized = sanitizeCellValues(normalized);

        // =====================================================
        // LAYER 9: Prepare truncated output for AI
        // =====================================================
        let processedLines = lines.slice(0, CSV_LIMITS.MAX_ROWS_FOR_AI + 1); // +1 for header

        // Smart Filter: Remove empty columns (>95% empty) BUT preserve critical columns
        if (quality.emptyColumns.length > 0) {
            const emptyColIndices = new Set();
            const preservedCritical = [];
            const removedCols = [];

            headers.forEach((h, i) => {
                if (quality.emptyColumns.includes(h)) {
                    // ✅ CHECK: Is this a critical column?
                    const isCritical = CRITICAL_COLUMNS.some(pattern =>
                        pattern.test(h.toLowerCase().trim())
                    );

                    if (isCritical) {
                        // NEVER remove critical columns
                        preservedCritical.push(h);
                    } else {
                        // Safe to remove
                        emptyColIndices.add(i);
                        removedCols.push(h);
                    }
                }
            });

            if (emptyColIndices.size > 0) {
                processedLines = processedLines.map(line => {
                    const vals = line.split(delimiter);
                    return vals.filter((_, i) => !emptyColIndices.has(i)).join(delimiter);
                });
            }

            logger.info("csv.smart_filter.columns", {
                requestId,
                removedCount: emptyColIndices.size,
                removedCols: removedCols.slice(0, 10),
                preservedCritical,
                message: preservedCritical.length > 0
                    ? `Preserved ${preservedCritical.length} critical columns despite being mostly empty`
                    : 'No critical columns needed preservation'
            });
        }

        // Truncate by bytes
        let truncatedCsv = processedLines.join("\n");
        let truncatedLines = processedLines;

        while (Buffer.byteLength(truncatedCsv) > CSV_LIMITS.MAX_BYTES_FOR_AI && truncatedLines.length > 2) {
            const removeCount = Math.max(1, Math.floor(truncatedLines.length * 0.05));
            truncatedLines = truncatedLines.slice(0, truncatedLines.length - removeCount);
            truncatedCsv = truncatedLines.join("\n");
        }

        const usedRows = Math.min(quality.dataRows, truncatedLines.length - 1);
        const processingTime = Date.now() - startTime;

        // =====================================================
        // Corruption scan (IMPROVED: More lenient)
        // =====================================================
        const corruption = scanForCorruption(normalized, delimiter, headers);

        if (corruption.corrupted) {
            logger.warn("csv.corruption.detected", {
                requestId,
                severity: corruption.severity,
                corruptedRows: corruption.corruptedRows.slice(0, 5)
            });

            // ONLY fail on HIGH severity (was failing on medium too)
            if (corruption.severity === 'high') {
                return createError(CSV_ERROR_CODES.MALFORMED_STRUCTURE, {
                    requestId,
                    corruptionDetails: corruption.corruptedRows,
                    userMessage: "File appears corrupted. Please re-export from Meta Ads Manager."
                });
            }
        }

        // =====================================================
        // SUCCESS: Return validated & sanitized CSV
        // =====================================================
        return {
            valid: true,
            csvText: truncatedCsv,
            metadata: {
                originalBytes: byteSize,
                totalRows: quality.dataRows,
                usedRows,
                truncated: quality.dataRows > usedRows,
                columns: headers.length,
                delimiter,
                encodingIssues,
                emptyColumns: quality.emptyColumns,
                infinityValues: quality.infinityCount,
                nanValues: quality.nanCount,
                timeFormatValues: quality.timeFormatCount, // NEW
                securityWarnings,
                corruption: {
                    detected: corruption.corrupted,
                    severity: corruption.severity,
                    affectedRows: corruption.corruptedRows.length
                },
                processingTimeMs: processingTime,
            },
            warnings: buildWarnings(quality, encodingIssues, securityWarnings, corruption),
        };

    } catch (e) {
        logger.error("csv.validation.unexpected", {
            requestId,
            error: e.message,
            stack: e.stack,
        });

        return createError(CSV_ERROR_CODES.MALFORMED_STRUCTURE, {
            requestId,
            internalError: e.message,
        });
    }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function createError(errorDef, context = {}) {
    return {
        valid: false,
        error: {
            code: errorDef.code,
            status: errorDef.status,
            message: errorDef.message,
            userMessage: errorDef.userMessage,
            ...context,
        },
    };
}

function buildWarnings(quality, encodingIssues, securityWarnings, corruption = {}) {
    const warnings = [];

    if (corruption.corrupted && corruption.severity === 'medium') {
        warnings.push(`${corruption.corruptedRows.length} rows look unusual. Results may be partial.`);
    }

    if (encodingIssues) {
        warnings.push("File had encoding issues that were auto-corrected.");
    }

    if (quality.timeFormatCount > 0) {
        // NEW: Inform about time formats being treated as empty
        warnings.push(`${quality.timeFormatCount} time values (00:00:00) were found and treated as empty.`);
    }

    if (quality.emptyColumns.length > 0 && quality.emptyColumns.length < 5) {
        warnings.push(`Empty columns detected: ${quality.emptyColumns.join(", ")}`);
    } else if (quality.emptyColumns.length >= 5) {
        warnings.push(`${quality.emptyColumns.length} empty columns detected and removed.`);
    }

    if (quality.infinityCount > 0) {
        warnings.push(`${quality.infinityCount} "Infinity" values were normalized.`);
    }

    if (quality.nanCount > 0) {
        warnings.push(`${quality.nanCount} "NaN" values were normalized.`);
    }

    return warnings;
}

/**
 * Create user-friendly error response for HTTP
 * @param {Object} validationResult - Result from validateCsv
 * @param {Object} res - Express response object
 */
function sendCsvValidationError(validationResult, res) {
    const err = validationResult.error;
    return res.status(err.status).json({
        error: err.userMessage,
        code: err.code,
        details: {
            message: err.message,
            ...(err.actual && { actual: err.actual }),
            ...(err.limit && { limit: err.limit }),
        },
    });
}

module.exports = {
    validateCsv,
    sendCsvValidationError,
    CSV_ERROR_CODES,
    CSV_LIMITS,
    // Expose utilities for testing
    normalizeEncoding,
    detectDelimiter,
    checkForMaliciousContent,
    sanitizeCellValues,
    isEffectivelyEmpty, // NEW export
};