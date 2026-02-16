
export interface AIInsights {
    summary: InsightsSummary;
    colorPerformance: ColorInsight[];
    compositionPerformance: CompositionInsight[];
    recommendations: Recommendation[];
    metadata: InsightsMetadata;
}

export interface InsightsSummary {
    totalCreatives: number;
    testedCreatives: number;
    overallWinRate: number;          // 0-1 (e.g., 0.68 = 68%)
    avgEngagementLift: number;        // 0-1 (e.g., 0.24 = 24%)
    topColor: string;                 // HEX code
    topColorWinRate: number;
    trendVsPrevious: {
        winRate: number;                // Delta (e.g., +0.12)
        engagementLift: number;
    };
}

export interface ColorInsight {
    hex: string;                      // "#FF5733"
    name?: string;                    // "Vibrant Orange"
    winRate: number;                  // 0-1
    avgCTR: number;                   // 0-1
    testCount: number;
    totalImpressions: number;
    confidence: 'low' | 'medium' | 'high';
}

export interface CompositionInsight {
    type: string;                     // "center_focused" | "rule_of_thirds" etc.
    winRate: number;
    avgCTR: number;
    testCount: number;
    exampleCreativeId: string;        // ID of best performer
    exampleThumbnail: string;         // URL to thumbnail
}

export interface Recommendation {
    id: string;
    category: 'color' | 'layout' | 'copy' | 'imagery';
    title: string;                    // "Try warmer accent colors"
    reasoning: string;                // "Based on 15 tests, warm tones..."
    impact: string;                   // "Potential +15% CTR improvement"
    confidence: 'low' | 'medium' | 'high';
    suggestedAction?: string;         // "Use #FF5733 or similar warm orange"
    dataPoints: {
        testsAnalyzed: number;
        percentageImprovement: number;
    };
}

export interface InsightsMetadata {
    workspaceId: string;
    generatedAt: Date | string; // Allow string for serialization
    analysisVersion: string;          // "1.0"
    filterApplied: 'all' | 'ab_only' | 'winners';
    minSampleSize: number;            // 1000 impressions
}

// Creative metadata structure (for reference in analysis)
export interface CreativeMetadata {
    id: string;
    type: 'image' | 'video';
    source: 'ai_generated' | 'user_upload';
    created_at: string;
    ab_test_id?: string;
    visual_dna: {
        dominant_colors: string[];      // ["#FF5733", "#3498DB"]
        color_distribution?: Record<string, number>;
        composition: string;            // "center_focused" | "rule_of_thirds"
        style: string;                  // "minimal" | "bold" | "elegant"
        text_ratio: number;
        faces_detected: number;
        emotion?: string;
    };
    performance: {
        impressions: number;
        clicks: number;
        ctr: number;
        conversions: number;
        conversion_rate: number;
        status: 'winning' | 'testing' | 'losing';
    };
    content_tags: {
        product?: string;
        audience?: string;
        tone?: string;
        cta?: string;
        theme?: string;
    };
}
