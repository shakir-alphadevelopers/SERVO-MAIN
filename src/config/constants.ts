// src/config/constants.ts
// Centralized constants for the AdPilot application

// --- API Configuration ---
export const API_BASE_URL =
    (import.meta as any).env?.VITE_FUNCTIONS_BASE_URL ||
    "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

// --- Size Limits ---
export const MAX_CSV_ROWS = 5000;
export const MAX_CSV_SIZE_BYTES = 8_000_000; // 8MB
export const MAX_IMAGE_SIZE_BYTES = 5_000_000; // 5MB
export const MAX_TEXT_SIZE_BYTES = 8_000_000; // 8MB

// --- Timeouts ---
export const API_TIMEOUT_MS = 300_000; // 5 minutes (matches backend multiDimension timeout)
export const AUTH_TIMEOUT_MS = 3000;

// --- Billing Cycle ---
export const BILLING_CYCLE_DAYS = 30;

// --- Feature Flags ---
export const FEATURES = {
    ENABLE_ANALYTICS: true,
    ENABLE_DEBUG_LOGGING: (import.meta as any).env?.DEV === true,
} as const;

// --- Error Messages ---
export const ERROR_MESSAGES = {
    MISSING_FIREBASE_CONFIG: "Missing Firebase configuration. Check .env.local file.",
    CSV_TOO_LARGE: `CSV file too large. Maximum ${MAX_CSV_SIZE_BYTES / 1_000_000}MB allowed.`,
    IMAGE_TOO_LARGE: `Image too large. Maximum ${MAX_IMAGE_SIZE_BYTES / 1_000_000}MB allowed.`,
    CREDIT_LIMIT_REACHED: "Monthly analysis limit reached. Please upgrade your plan.",
    WORKSPACE_NOT_FOUND: "Workspace not found. Please refresh the page.",
    AUTH_REQUIRED: "Authentication required. Please sign in.",
    NETWORK_ERROR: "Network error. Please check your connection and try again.",
} as const;

// --- Supported Currencies ---
export const SUPPORTED_CURRENCIES = [
    "EUR",
    "USD",
    "GBP",
    "AUD",
    "CAD",
    "BRL",
    "INR",
    "JPY",
] as const;

export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];
