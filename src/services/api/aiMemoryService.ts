// src/services/api/aiMemoryService.ts
// Frontend service for AI Memory and Learning features

import { auth } from '../core/firebase';
import {
    AIMemorySummary,
    PerformanceStats,
    BottleneckAnalysis
} from '../../types/ai';

const BASE_URL = (import.meta as any).env.VITE_FUNCTIONS_BASE_URL ||
    'https://us-central1-gen-lang-client-0164773555.cloudfunctions.net';

/**
 * Get current user's memory summary
 */
export async function getMemorySummary(): Promise<AIMemorySummary> {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const token = await user.getIdToken();

    const response = await fetch(`${BASE_URL}/getMemorySummary`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to get memory summary: ${response.status}`);
    }

    return response.json();
}

/**
 * Submit a correction to help AI learn
 */
export async function submitCorrection(params: {
    originalOutput: string;
    correction: string;
    context: string;
    workspaceId: string;
}): Promise<{ success: boolean; memoryId?: string }> {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const token = await user.getIdToken();

    const response = await fetch(`${BASE_URL}/submitCorrection`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(params),
    });

    if (!response.ok) {
        throw new Error(`Failed to submit correction: ${response.status}`);
    }

    return response.json();
}

/**
 * Get performance statistics
 */
export async function getPerformanceStats(days: number = 7): Promise<PerformanceStats> {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const token = await user.getIdToken();

    const response = await fetch(`${BASE_URL}/getPerformanceStats?days=${days}`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to get performance stats: ${response.status}`);
    }

    return response.json();
}

/**
 * Get bottleneck analysis
 */
export async function getBottleneckAnalysis(): Promise<BottleneckAnalysis> {
    const user = auth.currentUser;
    if (!user) throw new Error('Not authenticated');

    const token = await user.getIdToken();

    const response = await fetch(`${BASE_URL}/getBottleneckAnalysis`, {
        method: 'GET',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Failed to get bottleneck analysis: ${response.status}`);
    }

    return response.json();
}
