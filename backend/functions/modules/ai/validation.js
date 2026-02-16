// backend/functions/modules/ai/validation.js
// Validation utilities for AI analysis inputs

/**
 * Validate image size (base64)
 * @param {string} base64 - Base64 encoded image
 * @throws {Error} If image is too large
 */
function validateImageSize(base64) {
    const maxLen = 5_000_000; // 5MB
    if (String(base64 || "").length > maxLen) {
        throw new Error("Image too large (base64 length limit: 5MB).");
    }
}

/**
 * Validate text size
 * @param {string} text - Text to validate
 * @throws {Error} If text is too large
 */
function validateTextSize(text) {
    const maxLen = 50_000_000; // 50MB
    if (String(text || "").length > maxLen) {
        throw new Error("Text too large (length limit: 10MB).");
    }
}

/**
 * Truncate CSV to maximum number of rows
 * @param {string} csvText - CSV text
 * @param {number} maxRows - Maximum number of rows to keep
 * @returns {Object} { truncatedCsv, totalRows, usedRows }
 */
function truncateCsvRows(csvText, maxRows = 5000) {
    if (!csvText || typeof csvText !== "string") {
        return { truncatedCsv: "", totalRows: 0, usedRows: 0 };
    }

    const lines = csvText.split(/\r?\n/);
    const totalRows = lines.length;

    if (totalRows <= maxRows) {
        return { truncatedCsv: csvText, totalRows, usedRows: totalRows };
    }

    // Keep header + maxRows-1 data rows
    const truncatedLines = lines.slice(0, maxRows);
    const truncatedCsv = truncatedLines.join("\n");

    return { truncatedCsv, totalRows, usedRows: maxRows };
}

/**
 * Assert size for image (used in banner generation)
 * @param {string} base64 - Base64 encoded image
 * @throws {Error} If image is too large
 */
function assertSize(base64) {
    const maxLen = 5_000_000;
    if (String(base64 || "").length > maxLen) {
        throw new Error("Image too large (base64 length limit).");
    }
}

module.exports = {
    validateImageSize,
    validateTextSize,
    truncateCsvRows,
    assertSize
};
