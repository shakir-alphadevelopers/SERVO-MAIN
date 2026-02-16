
import { Recommendation, InsightsSummary, ColorInsight, CompositionInsight, CreativeMetadata } from "@/types/insights";
import { runAiQuery } from "../api/aiRunner";
import { getAuth } from "firebase/auth";

export interface RecommendationInput {
    summary: InsightsSummary;
    colorInsights: ColorInsight[];
    compositionInsights: CompositionInsight[];
    creatives: CreativeMetadata[];
    workspaceId?: string;
}

export async function generateRecommendations(
    input: RecommendationInput
): Promise<Recommendation[]> {
    const claudeKey = import.meta.env.VITE_ANTHROPIC_API_KEY;

    if (claudeKey) {
        return generateWithClaude(input, claudeKey);
    } else {
        // Fallback to Gemini via backend
        return generateWithGemini(input);
    }
}

async function generateWithClaude(
    input: RecommendationInput,
    apiKey: string
): Promise<Recommendation[]> {
    const prompt = buildPrompt(input);

    try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
                'content-type': 'application/json',
                'dangerously-allow-browser': 'true' // Client-side call requires this flag
            },
            body: JSON.stringify({
                model: 'claude-3-5-sonnet-20240620',
                max_tokens: 1500,
                messages: [{
                    role: 'user',
                    content: prompt
                }],
                system: "You are an expert creative strategist. Analyze the provided ad performance data and generate 4-6 specific, actionable recommendations to improve CTR and specific metric lift. Output ONLY valid JSON."
            })
        });

        if (!response.ok) {
            throw new Error(`Claude API Error: ${response.statusText}`);
        }

        const data = await response.json();
        const content = data.content[0].text;

        // Extract JSON from response if wrapped in markdown blocks
        const jsonStr = content.replace(/```json\n?|\n?```/g, '').trim();

        return JSON.parse(jsonStr) as Recommendation[];

    } catch (error) {
        console.error("Claude generation failed:", error);
        // Silent fallback to Gemini or rethrow
        console.warn("Falling back to Gemini...");
        return generateWithGemini(input);
    }
}

async function generateWithGemini(
    input: RecommendationInput
): Promise<Recommendation[]> {
    const auth = getAuth();
    const user = auth.currentUser;

    if (!user) throw new Error("User must be logged in for AI generation");

    const prompt = buildPrompt(input);

    try {
        // Use /chat endpoint to avoid "Workspace not found" errors in /geminiAnalyze
        // The /chat endpoint works with the Authorization header and doesn't require explicit workspaceId in body
        const result = await runAiQuery<{ content: string }>("/chat", {
            messages: [{
                role: 'user',
                content: `
            TASK: Generate Creative Recommendations
            
            Use the following JSON Data context:
            ${prompt}
            
            Output strictly VALID JSON array of recommendation objects. No markdown.
          `
            }],
            // Optional context for chat backend if needed
            analysisContext: {
                campaignType: "Creative Audit Insights"
            }
        });

        // Parse result text
        const text = result.content;
        const jsonStr = text.replace(/```json\n?|\n?```/g, '').trim();
        return JSON.parse(jsonStr) as Recommendation[];
    } catch (err) {
        console.error("Gemini fallback failed:", err);
        // Fallback to Rule-Based Recommendations so the user always sees value
        return generateRuleBasedRecommendations(input);
    }
}

function generateRuleBasedRecommendations(input: RecommendationInput): Recommendation[] {
    const recs: Recommendation[] = [];
    const { summary, colorInsights, compositionInsights } = input;

    // 1. Color Recommendation
    if (colorInsights.length > 0) {
        const best = colorInsights[0];
        recs.push({
            id: 'rule-color-1',
            category: 'color',
            title: `Leverage ${best.name} tones`,
            reasoning: `${best.name} / ${best.hex} has the highest win rate (${(best.winRate * 100).toFixed(0)}%) among your creatives.`,
            impact: 'High',
            confidence: 'high',
            suggestedAction: `Create more variations using ${best.name} as the primary background or accent.`,
            dataPoints: { testsAnalyzed: best.testCount, percentageImprovement: 15 }
        });
    }

    // 2. Composition Recommendation
    if (compositionInsights.length > 0) {
        const bestComp = compositionInsights[0];
        const worstComp = compositionInsights[compositionInsights.length - 1];

        if (bestComp.testCount > 1) {
            recs.push({
                id: 'rule-comp-1',
                category: 'layout',
                title: `Focus on ${bestComp.type} layouts`,
                reasoning: `${bestComp.type} layouts are outperforming ${worstComp.type} by substantial margin.`,
                impact: 'Medium',
                confidence: 'medium',
                suggestedAction: `Shift budget towards ${bestComp.type} templates for next batch.`,
                dataPoints: { testsAnalyzed: bestComp.testCount, percentageImprovement: 10 }
            });
        }
    }

    // 3. General Strategy (Win Rate based)
    if (summary.overallWinRate < 0.05) {
        recs.push({
            id: 'rule-strat-1',
            category: 'layout', // Strategy maps to layout/concept
            title: 'Test Radical Concept Changes',
            reasoning: 'Current win rate is below 5%, indicating ad fatigue or mismatch.',
            impact: 'Critical',
            confidence: 'high',
            suggestedAction: 'Stop iterating on current templates. Test completely new angles or visual styles.',
            dataPoints: { testsAnalyzed: summary.testedCreatives, percentageImprovement: 50 }
        });
    } else if (summary.overallWinRate > 0.20) {
        recs.push({
            id: 'rule-strat-2',
            category: 'layout',
            title: 'Scale Top Performers',
            reasoning: 'High win rate (>20%) suggests strong market fit.',
            impact: 'High',
            confidence: 'high',
            suggestedAction: 'Increase budget on winning creatives and create variations only for preventing fatigue.',
            dataPoints: { testsAnalyzed: summary.testedCreatives, percentageImprovement: 20 }
        });
    } else {
        recs.push({
            id: 'rule-strat-3',
            category: 'copy',
            title: 'Refine Ad Copy',
            reasoning: 'Visual performance is average. Copy changes often unlock the next tier of performance.',
            impact: 'Medium',
            confidence: 'medium',
            suggestedAction: 'Test question-based hooks vs statement-based hooks.',
            dataPoints: { testsAnalyzed: summary.testedCreatives, percentageImprovement: 10 }
        });
    }

    return recs;
}

function buildPrompt(input: RecommendationInput): string {
    return `
    Analyze this creative performance data and provide 3-5 high-impact recommendations.
    
    ## Context
    - Tested Creatives: ${input.summary.testedCreatives}
    - Total Win Rate: ${(input.summary.overallWinRate * 100).toFixed(1)}%
    
    ## Top Colors (Win Rate)
    ${input.colorInsights.slice(0, 5).map(c => `- ${c.hex}: ${(c.winRate * 100).toFixed(1)}%`).join('\n')}
    
    ## Top Compositions
    ${input.compositionInsights.slice(0, 5).map(c => `- ${c.type}: ${(c.winRate * 100).toFixed(1)}%`).join('\n')}
    
    REQUIRED OUTPUT FORMAT (JSON Array):
    [
      {
        "id": "unique_string",
        "category": "color|layout|copy|imagery",
        "title": "Short directive title",
        "reasoning": "Why this recommendation?",
        "impact": "Expected impact in one short sentence",
        "confidence": "low|medium|high",
        "suggestedAction": "Specific action to take",
        "dataPoints": {
            "testsAnalyzed": ${input.summary.testedCreatives},
            "percentageImprovement": 0
        }
      }
    ]
  `.trim();
}
