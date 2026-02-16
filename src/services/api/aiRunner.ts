// src/services/api/aiRunner.ts
// Centralized AI request runner with deduplication and error handling

import { API_BASE_URL, API_TIMEOUT_MS } from "@/config/constants";
import { getAuth } from "firebase/auth";

type Json = Record<string, unknown>;

/**
 * Custom error class for AI service errors
 */
export class AiServiceError extends Error {
    constructor(
        message: string,
        public readonly statusCode: number,
        public readonly endpoint: string,
        public readonly details?: unknown
    ) {
        super(message);
        this.name = "AiServiceError";
    }
}

// In-flight request deduplication map
const inFlightRequests = new Map<string, Promise<unknown>>();

/**
 * Generate cache key for request deduplication
 */
const getCacheKey = (path: string, body: Json): string => {
    return `${path}:${JSON.stringify(body)}`;
};

/**
 * Get Firebase ID token for authenticated requests
 */
async function getAuthToken(): Promise<string | null> {
    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) {
        return null;
    }

    try {
        return await user.getIdToken();
    } catch (error) {
        console.error("Failed to get ID token:", error);
        return null;
    }
}

/**
 * Execute the actual fetch request with timeout and authentication
 */
async function executeRequest<T>(path: string, body: Json): Promise<T> {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${API_BASE_URL}${normalizedPath}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        // ✅ SECURE: Get Firebase ID token and include in Authorization header
        const token = await getAuthToken();

        const headers: Record<string, string> = {
            "Content-Type": "application/json",
        };

        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        const res = await fetch(url, {
            method: "POST",
            headers,
            body: JSON.stringify(body),
            signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (!res.ok) {
            const errorText = await res.text().catch(() => "Unknown error");
            throw new AiServiceError(
                `Request failed: ${res.status} ${errorText}`,
                res.status,
                path,
                errorText
            );
        }

        return (await res.json()) as T;
    } catch (error) {
        clearTimeout(timeoutId);

        if (error instanceof AiServiceError) {
            throw error;
        }

        if (error instanceof Error && error.name === "AbortError") {
            throw new AiServiceError(
                `Request timed out after ${API_TIMEOUT_MS / 1000}s`,
                408,
                path
            );
        }

        throw new AiServiceError(
            error instanceof Error ? error.message : "Unknown error",
            500,
            path,
            error
        );
    }
}

/**
 * Shared runner for executing AI requests against Firebase Functions.
 * Features:
 * - Request deduplication (prevents duplicate in-flight requests)
 * - Automatic timeout handling
 * - Typed error responses
 *
 * @param path - The endpoint path (e.g., "/geminiAnalyze")
 * @param body - The JSON payload to send
 * @returns Promise<T> - Typed response from the server
 */
export async function runAiQuery<T>(path: string, body: Json): Promise<T> {
    const cacheKey = getCacheKey(path, body);

    // Return existing request if in-flight (prevents duplicate calls)
    const existingRequest = inFlightRequests.get(cacheKey);
    if (existingRequest) {
        return existingRequest as Promise<T>;
    }

    const request = executeRequest<T>(path, body);
    inFlightRequests.set(cacheKey, request);

    try {
        return await request;
    } finally {
        inFlightRequests.delete(cacheKey);
    }
}
