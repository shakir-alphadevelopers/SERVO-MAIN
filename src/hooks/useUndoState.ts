// src/hooks/useUndoState.ts
// Persistent undo state across navigation using localStorage

import { useState, useEffect, useCallback } from 'react';

const STORAGE_KEY = 'adpilot_undo_toast_state';

export interface UndoToastState {
    isVisible: boolean;
    snapshotId: string;
    message: string;
    actionIds?: string[];
    expiresAt: number;  // Unix timestamp
}

export function useUndoState() {
    const [toastState, setToastState] = useState<UndoToastState | null>(null);

    // On mount, check localStorage for active toast
    useEffect(() => {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const state = JSON.parse(stored) as UndoToastState;
                if (state.expiresAt > Date.now()) {
                    setToastState(state);
                } else {
                    // Expired, clean up
                    localStorage.removeItem(STORAGE_KEY);
                }
            }
        } catch (e) {
            console.warn('Failed to load undo state from localStorage:', e);
            localStorage.removeItem(STORAGE_KEY);
        }
    }, []);

    // Save to localStorage when state changes
    useEffect(() => {
        if (toastState) {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(toastState));
            } catch (e) {
                console.warn('Failed to save undo state to localStorage:', e);
            }
        }
    }, [toastState]);

    // Show undo toast
    const showUndoToast = useCallback((
        snapshotId: string,
        message: string,
        duration: number = 30000,
        actionIds?: string[]
    ) => {
        const newState: UndoToastState = {
            isVisible: true,
            snapshotId,
            message,
            actionIds,
            expiresAt: Date.now() + duration
        };
        setToastState(newState);
    }, []);

    // Hide undo toast and clear storage
    const hideUndoToast = useCallback(() => {
        setToastState(null);
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            console.warn('Failed to remove undo state from localStorage:', e);
        }
    }, []);

    // Get remaining time
    const getRemainingTime = useCallback(() => {
        if (!toastState) return 0;
        return Math.max(0, toastState.expiresAt - Date.now());
    }, [toastState]);

    return {
        toastState,
        showUndoToast,
        hideUndoToast,
        getRemainingTime
    };
}

export default useUndoState;
