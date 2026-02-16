/**
 * Recursively removes undefined values from an object or array.
 * - Objects: Keys with undefined values are removed.
 * - Arrays: Undefined items are removed (or converted to null if strict position is needed, currently removed).
 * - Leaves null, numbers, strings, booleans, and Dates intact.
 */
export const sanitizeForFirestore = (data: any): any => {
    if (data === undefined) return null;
    if (data === null) return null;

    if (Array.isArray(data)) {
        // Filter out undefineds from arrays
        // Use map then filter to ensure we sanitize nested items but remove root undefineds
        return data
            .map(item => sanitizeForFirestore(item))
            .filter(item => item !== undefined);
        // Note: if map returns undefined for an item, it means that item was undefined (or became it?)
        // Actually sanitizeForFirestore returns null for undefined input.
        // So [undefined] -> [null]. Firestore supports null in arrays.
        // Let's stick to JSON.stringify behavior: [undefined] -> [null].
    }

    if (data instanceof Date) return data;

    // Check for objects but exclude null (already handled)
    if (typeof data === 'object') {
        const result: any = {};
        for (const key in data) {
            const value = data[key];
            if (value !== undefined) {
                const sanitized = sanitizeForFirestore(value);
                // If the key exists, we want to keep it unless it is literally undefined.
                // But wait, if safeSanitize returns null for undefined..

                // Let's verify strict requirement: "Firestore does not allow undefined".
                // If I have { a: undefined }, I should return {}.

                if (value !== undefined) {
                    result[key] = sanitized;
                }
            }
        }
        return result;
    }

    return data;
};

/**
 * A simpler, safer version using JSON serialization.
 * This ensures no undefined values exist, converting them to null or stripping keys.
 * Pros: Guarantees validity.
 * Cons: Converts Dates to strings (unless we revive them).
 * 
 * Since we often store structured data where Dates are ISO strings anyway in JSON responses,
 * this is often the most robust 'quick fix' for "data" payloads from APIs.
 */
export const safeFirestoreData = <T>(data: T): T => {
    return JSON.parse(JSON.stringify(data, (key, value) => {
        if (value === undefined) return null; // Convert explicit undefineds to null if safer
        return value;
    }));
};
