export type StorageErrorCode =
    | 'UNAUTHORIZED' // Permission denied
    | 'UPLOAD_FAILED' // Network or storage error
    | 'INVALID_INPUT' // Bad parameters (missing workspaceId, file, etc)
    | 'NOT_FOUND' // File or metadata missing
    | 'QUOTA_EXCEEDED' // Storage full
    | 'UPDATE_FAILED' // Metadata update failed
    | 'DOWNLOAD_FAILED' // Get download URL failed
    | 'DELETE_FAILED' // Delete file failed
    | 'METADATA_FAILED' // Get metadata failed
    | 'RESTORE_FAILED' // Version restore failed
    | 'CANNOT_DELETE_CURRENT'; // Cannot delete current version

export class StorageError extends Error {
    constructor(
        message: string,
        public code: StorageErrorCode,
        public details?: Record<string, any>
    ) {
        super(message);
        this.name = 'StorageError';
    }
}

export function mapFirebaseError(error: any): StorageError {
    if (error instanceof StorageError) return error;

    // Map common Firebase errors
    const code = error.code || 'UNKNOWN';
    const message = error.message || 'Unknown error occurred';

    // ... mapping logic could be expanded
    return new StorageError(message, code as StorageErrorCode, { originalError: error });
}
