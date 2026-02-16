import { useState, useCallback } from 'react';
import { UploadProgress } from '@/types/campaign';

type UploadsState = Record<string, UploadProgress>;

export function useFileUpload() {
    const [uploads, setUploads] = useState<UploadsState>({});

    const startUpload = useCallback((fileName: string) => {
        setUploads(prev => ({
            ...prev,
            [fileName]: {
                fileName,
                progress: 0,
                status: 'uploading'
            }
        }));
    }, []);

    const updateProgress = useCallback((fileName: string, progress: number) => {
        setUploads(prev => ({
            ...prev,
            [fileName]: {
                ...prev[fileName],
                progress
            }
        }));
    }, []);

    const setSuccess = useCallback((fileName: string) => {
        setUploads(prev => ({
            ...prev,
            [fileName]: {
                ...prev[fileName],
                progress: 100,
                status: 'success'
            }
        }));

        // Cleanup after 2 seconds
        setTimeout(() => {
            setUploads(prev => {
                const { [fileName]: _, ...rest } = prev;
                return rest;
            });
        }, 2000);
    }, []);

    const setError = useCallback((fileName: string, error: string) => {
        setUploads(prev => ({
            ...prev,
            [fileName]: {
                ...prev[fileName],
                status: 'error',
                error
            }
        }));
    }, []);

    const clearUpload = useCallback((fileName: string) => {
        setUploads(prev => {
            const { [fileName]: _, ...rest } = prev;
            return rest;
        });
    }, []);

    return {
        uploads,
        startUpload,
        updateProgress,
        setSuccess,
        setError,
        clearUpload
    };
}
