// services/chatService.ts
// AI Copilot Chat Service

import { runAiQuery } from './aiRunner';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export interface AnalysisContext {
    overallScore?: number;
    executiveVerdict?: string;
    keyMetrics?: Record<string, any>;
    deepInsights?: Array<{
        title: string;
        confidence: string;
        projectedImpact: string;
    }>;
    csvSummary?: string;
    campaignType?: string;
}

export interface ChatRequest {
    messages: ChatMessage[];
    analysisContext?: AnalysisContext;
}

export interface ChatResponse {
    id: string;
    role: 'assistant';
    content: string;
}

/**
 * Send chat message to AI Copilot backend
 */
export async function sendChatMessage(
    messages: ChatMessage[],
    analysisContext?: AnalysisContext
): Promise<ChatResponse> {
    try {
        const response = await runAiQuery<ChatResponse>('/chat', {
            messages,
            analysisContext
        });

        return response;
    } catch (error: any) {
        console.error('Chat service error:', error);
        throw new Error(error.message || 'Failed to send chat message');
    }
}

/**
 * Build analysis context from current dashboard state
 */
export function buildAnalysisContext(analysisResults: any): AnalysisContext {
    if (!analysisResults) {
        return {};
    }

    const {
        overallScore,
        executiveVerdict,
        keyMetrics,
        deepInsights,
        originalDimensions
    } = analysisResults;

    // Build CSV summary
    const csvSummary = originalDimensions
        ?.map((dim: any) => `${dim.dimensionType}: ${dim.rowCount} rows`)
        .join(', ') || 'No CSV data';

    // Detect campaign type from data
    const campaignType = detectCampaignType(originalDimensions);

    return {
        overallScore: overallScore?.score,
        executiveVerdict,
        keyMetrics: keyMetrics ? {
            totalSpend: keyMetrics.totalSpend,
            totalConversions: keyMetrics.totalConversions,
            avgCTR: keyMetrics.avgCTR,
            avgCPC: keyMetrics.avgCPC,
            roas: keyMetrics.roas,
            mobileShare: keyMetrics.mobileShare
        } : undefined,
        deepInsights: deepInsights?.map((insight: any) => ({
            title: insight.title,
            confidence: insight.confidence,
            projectedImpact: insight.projectedImpact
        })),
        csvSummary,
        campaignType
    };
}

/**
 * Detect campaign type from CSV data
 */
function detectCampaignType(dimensions: any[]): string {
    if (!dimensions || dimensions.length === 0) return 'Unknown';

    const csvText = dimensions[0]?.csvText || '';
    const lowerText = csvText.toLowerCase();

    if (lowerText.includes('leads')) return 'Lead Generation';
    if (lowerText.includes('conversion')) return 'Conversion';
    if (lowerText.includes('awareness')) return 'Brand Awareness';
    if (lowerText.includes('traffic')) return 'Traffic';

    return 'Performance Marketing';
}
