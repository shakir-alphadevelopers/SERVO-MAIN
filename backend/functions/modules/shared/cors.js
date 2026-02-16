// backend/functions/modules/shared/cors.js
// CORS utilities for Firebase Functions

const logger = require("firebase-functions/logger");

const FRONTEND_BASE_URL = "https://gen-lang-client-0164773555.web.app";

// Allowed origins for CORS - add any additional staging/preview URLs here
const ALLOWED_ORIGINS = [
    FRONTEND_BASE_URL,
    "https://adpilot-development.web.app",
    "https://adpilot-development.firebaseapp.com", // Added
    "https://gen-lang-client-0164773555.web.app",
    "https://gen-lang-client-0164773555.firebaseapp.com", // Added
    "http://localhost:5173",
    "http://localhost:5174", // Added - Vite fallback port
    "http://localhost:3000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174", // Added
];


/**
 * Set CORS headers for cross-origin requests
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
function setCors(req, res) {
    const origin = req.headers.origin || "";

    if (ALLOWED_ORIGINS.includes(origin)) {
        res.set("Access-Control-Allow-Origin", origin);
    } else {
        // Security: Reject unknown origins by defaulting to production frontend
        // This prevents arbitrary origins from accessing the API
        res.set("Access-Control-Allow-Origin", FRONTEND_BASE_URL);
        if (origin && origin !== FRONTEND_BASE_URL) {
            logger.warn("CORS: Unknown origin rejected", {
                origin,
                allowed: ALLOWED_ORIGINS
            });
        }
    }

    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization, x-request-id");
    res.set("Access-Control-Allow-Credentials", "true");
}

/**
 * Read input from query params and body
 * @param {Object} req - Express request object
 * @returns {Object} Combined query and body params
 */
function readInput(req) {
    const q = req.query || {};
    const b = req.body && typeof req.body === "object" ? req.body : {};
    return { ...q, ...b };
}

/**
 * Clean string value
 * @param {*} v - Value to clean
 * @returns {string} Cleaned string
 */
function cleanStr(v) {
    if (v === undefined || v === null) return "";
    return String(v).trim();
}

/**
 * Convert value to boolean
 * @param {*} v - Value to convert
 * @returns {boolean} Boolean value
 */
function toBool(v) {
    return String(v).toLowerCase() === "true";
}

module.exports = {
    setCors,
    readInput,
    cleanStr,
    toBool,
    FRONTEND_BASE_URL,
    ALLOWED_ORIGINS
};
