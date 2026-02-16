
import type { AnalysisLanguage, AdPilotAnalysis, DeepInsight } from '@/types';
import { auth } from '@/services/core/firebase';
import { parseCSV } from '@/utils/csvHelper';
import { calculateAggregatedMetrics } from '@/utils/analyticsHelper';

// Use environment variable or default to the cloud function URL
const FUNCTIONS_BASE =
  (import.meta as any).env?.VITE_FUNCTIONS_BASE_URL ||
  "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";

type Json = Record<string, any>;

// Define V2 Analysis Types for API usage
export interface ChartSpec {
  xKey: string;
  yKey: string;
  xLabel: string;
  yLabel: string;
  metricName: string;
  unit: string;
  decimals: number;
  series: Array<{
    name: string;
    dataKey: string;
    color?: string;
  }>;
}

export interface KeyMetricsApi {
  spend: number | string;
  totalConversions: number | string;
  cpa?: number | string;
  roas?: number | string;
  ctr?: number | string;
  cpc?: number | string;
  cpm?: number | string;
  avgCtr?: number | string;
  avgCpc?: number | string;
}

export interface AnalysisResultV2 {
  _reasoning?: string;
  overallScore: number;
  executiveVerdict: string;
  executive_verdict?: {
    headline: string;
    sub_headline: string;
    summary: string;
    micro_bridge: string;
  };
  keyMetrics: KeyMetricsApi;
  key_metrics_context?: {
    spend?: string;
    conversions?: string;
    cpa?: string;
    ctr?: string;
    cpm?: string;
    cpc?: string;
  };
  deepInsights: DeepInsight[];
  executive_summary?: string; // Fallback field often returned by AI on partial success
  csvSummary?: string;
  truthMetrics?: any;
  _meta?: any;
}

// Helper for authenticated requests
async function postJson<T>(endpoint: string, data: Json): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Must be logged in to use AI services");
  }

  const token = await user.getIdToken();
  const response = await fetch(`${FUNCTIONS_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`API Error (${response.status}): ${errorText}`);
  }

  return response.json();
}

/**
 * Core function to call the V2 Cloud Function
 */
export async function analyzeCsvWithGemini(args: {
  csvText: string;
  analysisType: string;
  language: AnalysisLanguage;
  workspaceId: string;
}): Promise<AnalysisResultV2> {
  if (!args.workspaceId) {
    throw new Error("Workspace ID is required.");
  }
  return postJson<AnalysisResultV2>("/geminiAnalyzeCsv", {
    csvText: args.csvText,
    analysisType: args.analysisType,
    language: args.language,
    workspaceId: args.workspaceId
  });
}

/**
 * FULL AUDIT ORCHESTRATOR
 * Merges local deterministic math (score, metrics) with Cloud AI (Verdict, Insights)
 * Returns the legacy AdPilotAnalysis format expected by the UI.
 */

/**
 * LOCAL AUDIT (Fast, Deterministic)
 * Calculates scores and metrics immediately without waiting for AI.
 */
export function calculateLocalAudit(csvText: string): AdPilotAnalysis {
  console.log("🚀 calculateLocalAudit START");
  const { data: parsedData } = parseCSV(csvText);
  if (parsedData.length === 0) throw new Error("No valid data found in CSV");

  const localMetrics = calculateAggregatedMetrics(parsedData);
  return mapMetricsToAnalysis(localMetrics);
}

/**
 * HELPER: Map calculated metrics to the UI Model
 */
function mapMetricsToAnalysis(localMetrics: any): AdPilotAnalysis {
  const totals = localMetrics.totals;
  const score = localMetrics.score;

  // Format currency/percent helper
  const fmt = (n: number, type: 'currency' | 'percent' | 'number') => {
    if (type === 'currency') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' }).format(n);
    if (type === 'percent') return new Intl.NumberFormat('en-US', { style: 'percent', minimumFractionDigits: 2 }).format(n / 100);
    return new Intl.NumberFormat('en-US').format(n); // default number
  };

  const finalAnalysis: AdPilotAnalysis = {
    integrated_score: score.value,
    score_breakdown: {
      performance: score.breakdown.performance,
      delivery: score.breakdown.delivery,
      creative: score.breakdown.creative,
      structure: score.breakdown.structure
    },
    executive_verdict: {
      headline: "AI Analysis in Progress...",
      sub_headline: "Calculating performance metrics...",
      summary: "Our AI is currently reviewing 50+ data points to generate your executive verdict. Please wait...",
      micro_bridge: "Analyzing data..."
    },
    key_metrics: {
      spend: fmt(totals.spend, 'currency'),
      cpa: fmt(totals.cpa, 'currency'),
      roas: fmt(totals.roas, 'number') + 'x',
      conversions: fmt(totals.conversions, 'number'),
      ctr: fmt(totals.ctr || 0, 'percent'),
      cpm: fmt(totals.cpm || 0, 'currency'),
      cpc: fmt(totals.cpc || 0, 'currency')
    },
    strategic_grid: [], // Empty initially
    trends: localMetrics.trends || [],
    action_center: []
  };

  return finalAnalysis;
}

/**
 * MERGE AI RESULT
 * Combines the local analysis with the async AI result
 */
export function mergeAiResult(localAnalysis: AdPilotAnalysis, aiResult: AnalysisResultV2): AdPilotAnalysis {

  if (!aiResult) return localAnalysis;

  const safeDeepInsights = Array.isArray(aiResult.deepInsights) ? aiResult.deepInsights : [];

  const mapCategory = (type: string): 'Performance Drivers' | 'Watch-outs' | 'Opportunities' => {
    if (!type) return 'Opportunities';
    const t = String(type).toUpperCase();
    if (t === 'DRIVER' || t === 'PERFORMANCE DRIVERS') return 'Performance Drivers';
    if (t === 'RISK' || t === 'WATCH-OUTS') return 'Watch-outs';
    return 'Opportunities';
  };

  // Capitalize confidence
  const cap = (s: string) => {
    if (!s) return "Medium";
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() as 'High' | 'Medium' | 'Low';
  };

  const mappedGrid = safeDeepInsights.map(insight => ({
    category: mapCategory(insight.insightType),
    title: insight.title || "Insight",
    impact: insight.projectedImpact || "Medium",
    confidence: cap(insight.confidence),
    observation: insight.observation || "",
    conclusion: insight.conclusion || "",
    recommendation: insight.recommendation || "",
    chart_config: insight.chartSpec ? {
      type: (insight.chartType || 'bar') as 'bar' | 'pie' | 'line',
      title: insight.chartSpec.metricName || "Chart",
      data: (insight.chartData || []).map((d: any) => ({
        name: d.name || "",
        value: d.value || 0,
        color: d.color
      }))
    } : { type: 'bar' as const, title: '', data: [] }
  }));

  // Handle Verdict
  let headline = "Audit Complete";
  let summary = "Analysis completed based on the provided metrics.";

  if (typeof aiResult.executiveVerdict === 'string') {
    headline = aiResult.executiveVerdict.split('.')[0];
    summary = aiResult.executiveVerdict;
  } else if (aiResult.executive_summary && typeof aiResult.executive_summary === 'string') {
    headline = aiResult.executive_summary.split('.')[0];
    summary = aiResult.executive_summary;
  }

  return {
    ...localAnalysis,
    executive_verdict: {
      headline: (aiResult.executive_verdict?.headline) || headline,
      sub_headline: (aiResult.executive_verdict?.sub_headline) || "Analysis complete",
      summary: (aiResult.executive_verdict?.summary) || summary,
      micro_bridge: (aiResult.executive_verdict?.micro_bridge) || "Efficiency & Scale"
    },
    key_metrics_context: aiResult.key_metrics_context,
    strategic_grid: mappedGrid
  };
}

/**
 * FULL AUDIT ORCHESTRATOR (Backward Compatible / One-Shot)
 */
export async function analyzeFullAudit(args: {
  csvText: string;
  metricsCsvText?: string;
  language: AnalysisLanguage;
  workspaceId: string;
}): Promise<AdPilotAnalysis> {
  console.log("🚀 analyzeFullAudit V2 START");

  // 1. Local Calculation
  const mathText = args.metricsCsvText || args.csvText;
  const localAnalysis = calculateLocalAudit(mathText);

  // 2. Cloud AI Analysis
  try {
    const aiResult = await analyzeCsvWithGemini({
      csvText: args.csvText,
      analysisType: 'FULL_AUDIT',
      language: args.language,
      workspaceId: args.workspaceId
    });

    // 3. Merge
    return mergeAiResult(localAnalysis, aiResult);

  } catch (err) {
    console.error("AI Analysis Failed, returning local metrics", err);
    // Return local metrics with error message in verdict
    return {
      ...localAnalysis,
      executive_verdict: {
        headline: "Analysis Partial",
        sub_headline: "Check your local metrics below.",
        summary: "AI analysis could not be completed, but your metrics are accurate.",
        micro_bridge: "Data incomplete"
      }
    };
  }
}

// Keep the existing multi-dimension function
export async function analyzeMultiDimensionCsv(args: any) {
  return postJson<any>("/geminiAnalyzeMultiDimension", args);
}

/**
 * SYNTHESIZE REPORTS
 * Calls the backend to merge multiple analysis reports into one using Smart Synthesis.
 * Supports same-campaign dimensional analysis.
 */
export interface SynthesisPayload {
  reports: any[];  // Accept raw results with potential errors
  creative?: boolean;
  isSameCampaign?: boolean;
  dimensions?: string[];
  enableSearch?: boolean;
  region?: string;
}

export async function synthesizeReports(args: SynthesisPayload): Promise<any> {
  return postJson("/geminiSynthesizeReport", {
    reports: args.reports,
    options: {
      creative: args.creative ?? true,
      isSameCampaign: args.isSameCampaign,
      dimensions: args.dimensions,
      enableSearch: args.enableSearch ?? true, // Default to true if not specified
      region: args.region
    }
  });
}

