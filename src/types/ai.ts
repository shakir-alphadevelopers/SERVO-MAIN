// src/types/ai.ts
// Types for AI Memory and Learning system

export interface AIMemory {
    id: string;
    category: AIMemoryCategory;
    preview: string;
    createdAt: Date | null;
}

export type AIMemoryCategory =
    | 'style_preference'
    | 'business_context'
    | 'correction'
    | 'insight'
    | 'pattern';

export interface AIMemorySummary {
    totalRecent: number;
    byCategory: Record<string, number>;
    latestMemory: AIMemory | null;
    memories: AIMemory[];
}

export interface PerformanceStats {
    totalOperations: number;
    successRate: number;
    avgDuration: number;
    errorCount: number;
    actionBreakdown: Record<string, {
        count: number;
        errors: number;
        avgDuration: number;
    }>;
    periodDays?: number;
}

export interface BottleneckAnalysis {
    stats: PerformanceStats;
    warnings: Array<{
        severity: 'high' | 'medium' | 'low';
        metric: string;
        value: number;
        message: string;
        action?: string;
    }>;
    recommendations: string[];
    healthScore: number;
}

export interface LearningEvent {
    type: 'memory_stored' | 'correction' | 'insight_extracted';
    category?: AIMemoryCategory;
    success: boolean;
    timestamp: Date;
}

export interface AILearningState {
    isLearning: boolean;
    lastLearningEvent: LearningEvent | null;
    memorySummary: AIMemorySummary | null;
    performanceHealth: number;
}
