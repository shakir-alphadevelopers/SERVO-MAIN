export * from './ab-test';
export * from './actionCenter';
import { ActionCenterAction } from './actionCenter';
export * from './creative';
export * from './bannerCollection';

export type DataRow = Record<string, string | number | boolean | null | any>;

export enum AppMode {
  LANDING = 'LANDING',
  DASHBOARD_HOME = 'DASHBOARD_HOME', // Cervo central hub
  PRICING = 'PRICING', // Upgrade screen
  UPLOAD = 'UPLOAD',
  GENERATE = 'GENERATE',
  SIMULATION_RESULT = 'SIMULATION_RESULT',
  META_SELECT = 'META_SELECT',
  CREATIVE_STUDIO = 'CREATIVE_STUDIO',
  CAMPAIGN_BUILDER = 'CAMPAIGN_BUILDER',
  HISTORY = 'HISTORY', // Deprecated in favor of LIBRARY, kept for backward compat if needed
  LIBRARY = 'LIBRARY', // New Library Mode
  PROFILE = 'PROFILE',
  SAVED_ANALYSIS = 'SAVED_ANALYSIS',
  PERFORMANCE_INTELLIGENCE = 'PERFORMANCE_INTELLIGENCE', // Autonomous data analysis
  // New Pages
  PRIVACY = 'PRIVACY',
  TERMS = 'TERMS',
  SUPPORT = 'SUPPORT',
  ADMIN = 'ADMIN', // Internal use only
  ADMIN_BETA = 'ADMIN_BETA', // Beta Application Management
  LEARNING_HISTORY = 'LEARNING_HISTORY', // AI Memory Management
  STORAGE_TEST = 'STORAGE_TEST', // Dev verification for Storage Service
  SET_DETAIL = 'SET_DETAIL', // Phase 9: Set Detail View
  CAMPAIGN_ANALYTICS = 'CAMPAIGN_ANALYTICS', // Phase 10: Campaign Analytics
  CAMPAIGNS = 'CAMPAIGNS', // Phase 11: Campaign Management
  CAMPAIGN_DETAIL = 'CAMPAIGN_DETAIL', // Phase 12: Campaign Detail
  AB_TESTS = 'AB_TESTS', // Phase 14: A/B Tests
  AI_INSIGHTS = 'AI_INSIGHTS' // Phase 10: AI Insights Dashboard
}
export * from './campaign';

export type AnalysisLanguage = 'ENG' | 'LV';


export enum MetaConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED', // Account Selection
  ANALYZING = 'ANALYZING',
  RESULTS = 'RESULTS'
}


// --- LIBRARY TYPES ---
export interface LibraryItem {
  id: string;
  type: 'CSV' | 'CREATIVE' | 'STRATEGY' | 'PDF' | 'ASSET' | 'BANNER_COLLECTION';
  title: string;
  createdAt: any;
  status: 'processing' | 'completed' | 'failed';
  analysisId?: string;
  pdfUrl?: string;
  thumbnailUrl?: string;
  description?: string;
  data?: AdPilotJson | AuditResult; // Full data for opening analysis
  source?: string;

  // NEW: Collection-specific fields
  isCollection?: boolean;
  collectionData?: any; // Avoiding circular dependency, will be BannerCollection
  itemCount?: number;
  sizes?: any[];
}

// --- SUBSCRIPTION TYPES ---

export enum SubscriptionTier {
  FREE = 'FREE',         // Free
  PRO = 'PRO',           // Freelancer
  ADVANCED = 'ADVANCED'  // Agency
}

export interface PlanFeature {
  name: string;
  included: boolean;
  limit?: string | number;
}

export interface PlanConfig {
  id: SubscriptionTier;
  name: string;
  price: number;
  currency: string;
  description: string;
  features: PlanFeature[];
  color: string;
  badge?: string;
  buttonText: string;
}

// ... (Rest of existing types)

export interface DateRange {
  label: string;
  start: string; // YYYY-MM-DD
  end: string;   // YYYY-MM-DD
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface MetaAdAccount {
  id: string;
  name: string;
  currency: string;
  account_id: string;
}

export interface KeyMetrics {
  // --- CORE BASICS ---
  spend: number;
  revenue: number;
  impressions: number;
  reach: number;
  frequency: number;

  // --- CLICK METRICS ---
  clicks: number; // All Clicks
  linkClicks: number;
  outboundClicks: number; // Traffic to website
  ctr: number; // CTR (All)
  ctrLink: number; // CTR (Link)
  cpc: number; // CPC (All)
  cpcLink: number; // CPC (Link)
  cpm: number;

  // --- SUCCESS KPIs ---
  conversions: number; // Blended
  cpa: number;
  cvr: number; // Conversion Rate (Link Click -> Conv)
  roas: number;

  // Granular Conversions
  purchases: number;
  costPerPurchase: number;
  leads: number;
  costPerLead: number;

  // --- DIAGNOSTICS ---
  landingPageViews: number;
  costPerLandingPageView: number;
  qualityClickRatio: number; // LP Views / Link Clicks (Drop-off rate)
  junkClickSpend: number; // Spend on entities with High CTR but 0 Conv

  // --- VIDEO FATIGUE ---
  videoViews: number; // 3-second
  thruPlays: number;
  videoP25: number;
  videoP50: number;
  videoP75: number;
  videoP95: number;
  videoP100: number;
  avgWatchTime: number;
  hookRate: number; // 3s views / Impressions
  holdRate: number; // ThruPlay / 3s views
}

export interface ScoreExplanation {
  version: string;
  steps: string[];
  inputs: string[];
  weights: Record<string, string>;
  normalization: string;
  data_rules: string[];
  confidence_rule: string;
}

export interface ScoreResult {
  value: number;
  rating: 'Excellent' | 'Good' | 'Average' | 'Critical';
  drivers: string[];
  version: string;
  explanation: ScoreExplanation;
  confidence: 'High' | 'Medium' | 'Low';
  logic_description?: string;
  breakdown: {
    performance: number;
    delivery: number;
    creative: number;
    structure: number;
  };
}

export interface SuggestedEdit {
  edit: string;
  reason: string;
  impact: 'High' | 'Medium' | 'Low';
  effort: 'High' | 'Medium' | 'Low';
  targets: string[];
}

export interface CreativeAuditResult {
  score: number;
  pillars: {
    stopping_power: { score: number; feedback: string };
    messaging_clarity: { score: number; feedback: string };
    brand_recall: { score: number; feedback: string };
    visual_hierarchy: { score: number; feedback: string };
  };
  summary: string;
  key_observations: string[];
  suggested_edits: SuggestedEdit[];
  accessibility_note: string;
}

export interface FocusGroupPersona {
  name: string;
  archetype: string;
  reaction: string;
  purchase_intent: number; // 1-10
  critical_concern: string;
  positive_trigger: string;
}

export interface FocusGroupResult {
  personas: FocusGroupPersona[];
  aggregate_sentiment: string;
  recommended_pivot?: string;
}

export interface ExpertAnalysisPillars {
  observation: string;
  conclusion: string;
  justification: string;
  recommendation: string;
}

export interface DeepDiveDetail {
  chart_config: {
    type: 'bar_chart' | 'line_chart' | 'pie_chart' | 'area_chart' | 'funnel_chart' | 'stacked_bar';
    title: string;
    y_axis_label: string;
    x_axis_label?: string;
    value_format: 'currency' | 'percent' | 'number' | 'float';
    unit_symbol: string;
    data: { label: string; value: number; color?: string; is_benchmark?: boolean }[];
  };
  analysis_text: string;
  expert_pillars: ExpertAnalysisPillars;
  analysis_logic: {
    headline: string;
    formula: string;
    logic: string;
  };
}

export interface AuditPoint {
  title: string;
  text: string;
  impact?: string;
  confidence: 'High' | 'Medium' | 'Low';
  expert_pillars: ExpertAnalysisPillars;
  deep_dive: DeepDiveDetail;
}

export interface DeepDiveGrid {
  performance_drivers: AuditPoint[];
  watch_outs_risks: AuditPoint[];
  strategic_opportunities: AuditPoint[];
}

export interface ExpertVerdict {
  headline: string;
  description: string;
}

export type ActionType = 'PAUSE_AD' | 'ACTIVATE_AD' | 'INCREASE_BUDGET' | 'DECREASE_BUDGET' | 'SET_BUDGET' | 'UPDATE_AD_COPY' | 'CREATE_LOOKALIKE';

export interface ActionChangePreview {
  metric: string;
  current: string | number;
  proposed: string | number;
  diff: string; // e.g., "-€5.00" or "OFF"
}

export interface ActionForecast {
  expected_direction: 'INCREASE' | 'DECREASE' | 'STABILIZE';
  metric: string;
  timeline_days: number;
  confidence_level: 'High' | 'Medium' | 'Low';
  data_points: { day: number; value: number; type: 'historical' | 'projected' | 'uncertainty_upper' | 'uncertainty_lower' }[];
}

export interface SuggestedAction {
  id: string;
  type: ActionType;
  entity_id: string;
  entity_name: string;
  level: 'AD' | 'ADSET' | 'CAMPAIGN';
  value?: number;
  text_content?: string;
  summary: string;
  hypothesis: string;
  evidence: string;
  impact_score: number;
  priority_level: 'P0' | 'P1' | 'P2';
  risk_level: 'High' | 'Medium' | 'Low';
  risk_description: string;
  change_preview: ActionChangePreview[];
  success_kpi: string;
  monitoring_window_days: number;
  forecast?: ActionForecast;
}

export interface ActionExperiment {
  id: string;
  action: SuggestedAction;
  timestamp: string;
  status: 'MONITORING' | 'ON_TRACK' | 'AT_RISK' | 'COMPLETED' | 'FAILED';
  outcome?: 'WIN' | 'LOSS' | 'NEUTRAL';
  snapshot_before: {
    cpa: number;
    roas: number;
    spend: number;
    ctr: number;
  };
  live_metrics?: {
    cpa: number;
    roas: number;
    spend: number;
    ctr: number;
  };
}

export interface AdPilotJson {
  primary_kpi: string;
  key_metrics: KeyMetrics;
  score: ScoreResult;
  suggested_questions: string[];
  detailed_verdict: {
    verdict: ExpertVerdict;
    grid: DeepDiveGrid;
    confidence: 'High' | 'Medium' | 'Low';
  };
  suggested_actions?: SuggestedAction[];
  sources?: GroundingSource[];
}

export interface AnalysisResult {
  markdownReport: string;
  structuredData: AdPilotJson | null;
}

export interface DimensionFile {
  id: string;
  name: string;
  data: DataRow[];
  type: string;
}

export interface MetaAdStructureAd {
  id: string;
  name: string;
  effective_status: string;
}

export interface MetaAdStructureAdSet {
  id: string;
  name: string;
  effective_status: string;
  ads: MetaAdStructureAd[];
}

export interface MetaAdStructureCampaign {
  id: string;
  name: string;
  daily_budget?: string;
  lifetime_budget?: string;
  effective_status: string;
  adsets: MetaAdStructureAdSet[];
}

export interface MetaCampaignStructure {
  campaigns: MetaAdStructureCampaign[];
}

export interface Dataset {
  id?: string;
  name: string;
  files: DimensionFile[];
  source: 'CSV' | 'META' | 'GEN' | 'CREATIVE_ASSET';
  currency?: string;
  campaignStructure?: MetaCampaignStructure; // ✅ Added for AI Context
  comparison?: {
    label: string;
    data: DataRow[];
  };
}

// Deep Insights - Decision-Grade AI Analysis
export interface DeepInsight {
  id: string;
  title: string;
  group: 'DRIVER' | 'RISK' | 'OPPORTUNITY'; // UI-friendly alias for insightType
  insightType: 'DRIVER' | 'RISK' | 'OPPORTUNITY';
  observation: string;      // 2-3 sentences: WHAT the data shows
  conclusion: string;        // 2-3 sentences: WHAT THIS MEANS
  justification: string;     // 2-3 sentences: DATA POINTS supporting conclusion
  recommendation: string;    // 2-3 sentences: CONCRETE ACTION
  projectedImpact: string;   // Human-readable: "+15 Leads", "-18% CPA"
  impactValue: number;       // Numeric for sorting: 15
  impactMetric: 'LEADS' | 'CPA' | 'EUR' | 'ROAS' | 'EFFICIENCY';
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  chartType: 'bar' | 'line' | 'pie';
  chartSpec: {
    xKey: string;
    yKey: string;
    xLabel: string;
    yLabel: string;
    metricName: string;
    unit: string;
    decimals: number;
    series: Array<{ name: string; dataKey: string; color?: string }>;
  };
  chartData: Array<{ name: string; value: number | string;[key: string]: any }>;
  chartReason: string;       // Why this chart supports the insight
}

// Ask AI Response Structure
export interface AskAIResponse {
  answer: string; // Long-form, 3-4 paragraphs
  evidence: Array<{
    dimension: string;
    metric: string;
    value: string | number;
    timeframe?: string;
    sourceKey?: string; // For deep linking to Raw Data
    filterHint?: string; // e.g. "age=25-34"
  }>;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  caveats: string[]; // Limitations, missing data
  nextSteps: string[]; // 3 actionable bullets
}

// Multi-Dimension Analysis Results
export interface MultiDimensionAnalysisResult {
  overallScore: number;
  keyMetrics: {
    totalSpend: number;
    totalConversions: number;
    avgCTR: number;
    avgCPC: number;
    avgROAS: number;
    [key: string]: number;
  };
  deepInsights: DeepInsight[];  // Exactly 9 insights
  dimensionSummaries: Array<{
    dimensionType: string;
    topPerformers: any[];
    bottomPerformers: any[];
    keyMetrics: any;
  }>;
}
export interface SimulationInputs {
  product: string;
  location: string;
  businessType: string;
  goal: string;
  urgency: string;
  customerProfile: string;
  offer: string;
  avgPrice: string;
  budget: number;
  expectedResults: string;
  experience: string;
}

export interface SimulationResult {
  executive_summary: {
    headline: string;
    summary: string;
    strategic_verdict: string;
    expected_outcome_summary: string;
    recommended_mix: { channel: string; priority: number; role: string }[];
  };
  market_intelligence: {
    search_demand: string;
    search_demand_rating: 'Low' | 'Medium' | 'High';
    search_intent_split: { high: number; mid: number; info: number };
    seasonality: string;
    competition_level: string;
    interpretation: string;
    implication: string;
    benchmarks: { name: string; value: string; context: string }[];
    confidence_indicator: string;
  };
  strategic_approach: {
    logic: string;
    funnel_split_justification: string;
    dynamic_adjustment_scenario: string;
    risk_mitigation: string;
    funnel_balance: string;
    confidence_score: string;
  };
  channel_breakdown: {
    channel_name: string;
    budget_share: string;
    role_in_funnel: string;
    strategy: string;
    primary_kpi: string;
    key_risk: string;
    success_30d: string;
  }[];
  forecast: {
    conservative: { conversions: string; cpa: string; roas: string; logic: string; driver: string };
    expected: { conversions: string; cpa: string; roas: string; logic: string; driver: string };
    optimistic: { conversions: string; cpa: string; roas: string; logic: string; driver: string };
  };
  creative_strategy: {
    value_props: string[];
    messaging_by_funnel: { stage: string; angle: string; platform_context: string }[];
    anti_messaging: string[];
    visual_direction: string;
  };
  roadmap: { week: number; title: string; tasks: string[]; success_criteria: string; decision_gate?: string }[];
  syntheticData: DataRow[];
  sources?: GroundingSource[];
}

export interface InsightObject {
  type: 'info' | 'success' | 'warning' | 'error' | string;
  title: string;
  text: string;
}

export interface GenAd {
  headline: string;
  primary_text: string;
  call_to_action: string;
  creative_concept: string;
  image_keyword_for_mock: string;
  generated_asset_url?: string;
  generated_asset_type?: 'IMAGE' | 'VIDEO';
}

export interface GenAdSet {
  name: string;
  targeting_description: string;
  budget_allocation: number;
  ads: GenAd[];
}

export interface GeneratedCampaign {
  campaign_name: string;
  objective: string;
  strategy_rationale: string;
  ad_sets: GenAdSet[];
}

export interface GenerationConfig {
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
  resolution?: '1K' | '2K' | '4K' | '720p' | '1080p';
}

export interface AISDimension {
  name: string;
  score: number;
  available: boolean;
  baseWeight: number;
  normalizedWeight: number;
  excludedReason?: string;
}

export interface AISResult {
  aisScore: number;
  displayScore: number;
  state: 'ok' | 'partial' | 'no-signal';
  dimensions: AISDimension[];
}

// --- AUDIT SEARCH TYPES ---
export interface AuditConfig {
  dateRange: { start: string; end: string; label?: string };
  dataset?: string; // Legacy support
  datasetIds?: string[]; // 'meta_campaigns_last_30d' | 'report_id_...'
  filters?: Record<string, any>;
  auditType: 'QUICK' | 'DEEP';
}

export interface AuditStatus {
  stage: 'idle' | 'loading' | 'complete' | 'error';
  progress: number; // 0-100
  currentStep: string;
  estimatedTime: number; // seconds remaining
}

export interface Finding {
  id: string;
  category: 'CRITICAL' | 'OPPORTUNITY' | 'ANOMALY' | 'DATA_QUALITY' | 'TREND';
  title: string;
  summary: string; // 2-3 sentences
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  confidence: number; // 0-100
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  keyMetrics: Array<{ label: string; value: string; change?: string }>;
  visualization?: {
    type: 'bar' | 'line' | 'pie';
    data: Array<{ name: string; value: number; color?: string }>;
    title: string;
    xAxisLabel?: string;
    yAxisLabel?: string;
  };
  suggestedQuestions: string[];
  dataContext?: string; // e.g., "Based on 15,420 campaign records"
}

export interface AuditFindings {
  critical: Finding[];
  opportunities: Finding[];
  anomalies: Finding[];
  dataQuality: Finding[];
  trends: Finding[];
}

export interface AuditExecutiveSummary {
  recordsAnalyzed: number;
  period: string; // e.g., "Dec 1 - Jan 23, 2026"
  criticalIssues: number;
  opportunities: number;
  dataQualityFlags: number;
  anomalies?: number;
  trends?: number;
}

export interface AuditResult {
  executiveSummary: AuditExecutiveSummary;
  findings: AuditFindings;
  confidence: number; // Overall confidence score 0-100
  creditsUsed: number;
  processingTime: number; // milliseconds
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  visualizations?: any[];
  timestamp: number;
  creditsUsed?: number;
  isError?: boolean;
}

export interface DeepDiveContext {
  findingId: string;
  finding: Finding;
  conversationHistory: ChatMessage[];
}

export interface CreditWarning {
  required: number;
  available: number;
  operation: 'QUICK_AUDIT' | 'DEEP_AUDIT' | 'CHAT_MESSAGE';
}

export interface UploadedFile {
  id: string;
  fileName: string;
  rowCount: number;
  uploadDate: any; // Firestore Timestamp
  columns: string[];
  storagePath?: string;
  downloadURL?: string;
  fileSize?: number;
  type?: 'csv_upload';
  dimensionType?: string;
  status?: 'uploaded' | 'processing' | 'analyzed';
  userId?: string;
}

export interface AdPilotAnalysis {
  integrated_score: number | AISResult; // 0-100 or AIS Object
  score_breakdown: {
    performance: number;
    delivery: number;
    creative: number;
    structure: number;
  };
  executive_verdict: {
    headline: string;
    sub_headline?: string;
    summary: string;
    micro_bridge?: string;
  };
  date_range?: string; // Added for context
  key_metrics: {
    spend: string;
    conversions: string;
    cpa: string;
    ctr: string;
    cpm: string;
    cpc: string;
    roas?: string;  // Optional for backward compatibility
  };
  key_metrics_context?: {
    spend?: string;
    conversions?: string;
    cpa?: string;
    ctr?: string;
    cpm?: string;
    cpc?: string;
  };

  strategic_grid: Array<{
    category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
    title: string;
    thesis?: string;
    impact: string;
    projected_impact?: string;
    confidence: 'High' | 'Medium' | 'Low';
    observation: string;
    meaning?: string;
    conclusion: string;
    recommendation: string;
    tag?: string;
    chart_config: {
      type: 'pie' | 'bar' | 'line' | 'scatter' | 'histogram';
      title: string;
      context_copy?: string;
      xAxisLabel?: string;
      yAxisLabel?: string;
      data: Array<{
        name: string;
        value: number;
        color?: string;
      }>;
    };
    secondary_chart_config?: {
      type: 'pie' | 'bar' | 'line';
      title: string;
      data: Array<{ name: string; value: number }>;
    };
    supporting_signal?: {
      label: string;
      value: string;
      trend: 'up' | 'down' | 'flat';
    };
    // V2: NEW - Link to executable actions
    executable_action_ids?: string[];
  }>;

  suggested_actions?: ActionCenterActionV2[]; // Populated by V2 analysis

  // Legacy (Phase 1) - kept for compatibility
  action_center: Array<{
    title: string;
    hypothesis: string;
    evidence: string;
    risk: 'High' | 'Medium' | 'Low';
  }>;
  trends?: any[]; // Daily metrics for charts
  file_name?: string; // For tracking individual file reports
  deepInsights?: DeepInsight[]; // For rich insights
  truthMetrics?: {  // Backend-calculated ground truth metrics
    spend?: number;
    conversions?: number;
    leads?: number;
    purchases?: number;
    cpa?: number;
    ctr?: number;
    cpm?: number;
    cpc?: number;
    impressions?: number;
    clicks?: number;
    roas?: number;
  };
  _meta?: {
    type?: string;
    reportsCombined?: number;
    processingTimeMs?: number;
    quality?: {
      outputScore: number;
      confidenceScore: number;
      avgInputQuality: number;
      issues: string[];
      confidenceFactors?: Array<{ factor: string; impact: number }>;
      strengths?: string[];
      outputBreakdown?: any;
    };
    statistics?: {
      avgScore: number;
      minScore: number;
      maxScore: number;
      scoreStdDev: number;
    };
    insights?: {
      totalClusters: number;
      crossReportPatterns: number;
      contradictionsFound: number;
      criticalPatterns?: number;
      strongPatterns?: number;
      topPatterns?: Array<{ title: string; frequency: number; strength: string; avgSimilarity: number }>;
    };
    warnings?: string[];
    batchSummary?: any;
    isSameCampaign?: boolean;
    dimensions?: string[];
    marketContext?: {
      industry: string;
      region: string;
      researchAvailable: boolean;
    };
  }; // End of _meta
} // End of AdPilotAnalysis

export interface DataSource {
  type: 'meta' | 'google' | 'tiktok' | 'csv';
  id: string;
  name: string;
  recordCount?: number;
}

export interface AnalysisMetadata {
  id: string;
  name: string;
  createdAt: any; // Firestore Timestamp
  status: 'pending' | 'running' | 'completed' | 'error';
  config: {
    dataSources: DataSource[];
    dateRange: { start: string; end: string };
    auditType: 'QUICK' | 'DEEP';
  };
  results?: {
    executiveSummary: AuditExecutiveSummary;
    findings: AuditFindings;
  };
  chatHistory: ChatMessage[];
  creditsUsed: number;
  recordsAnalyzed: number;
  duration?: number;
}

export interface PerformanceIntelligenceState {
  view: 'NEW_ANALYSIS' | 'HISTORY' | 'ANALYSIS_DETAIL';
  currentAnalysis: AnalysisMetadata | null;
  historyList: AnalysisMetadata[];
  loadingHistory: boolean;
}

// ============================================
// ACTION CENTER TYPES V2 (Phase 2 Enhancement)
// ============================================

/**
 * Budget configuration level
 * CBO = Campaign Budget Optimization (budget at campaign level)
 * ABO = Ad Set Budget Optimization (budget at ad set level)
 */
export type BudgetLevel = 'campaign' | 'adset';
export type BudgetOptimization = 'CBO' | 'ABO';

/**
 * Chart data for sparklines and mini-visualizations
 */
export interface ActionChartData {
  type: 'sparkline' | 'bar' | 'comparison';
  title?: string;
  values: number[];
  labels: string[];
  trend?: 'up' | 'down' | 'flat';
  highlight_index?: number; // Which data point to highlight
}

/**
 * Context linking action to account hierarchy
 * REQUIRED for all actions to prevent ad_account_id errors
 */
export interface ActionContextV2 {
  ad_account_id: string;        // REQUIRED - Meta Ad Account ID
  ad_account_name?: string;     // Human readable
  campaign_id: string;          // REQUIRED - Parent campaign
  campaign_name: string;        // REQUIRED - Human readable
  adset_id?: string;            // If action targets ad set or ad
  adset_name?: string;
  ad_id?: string;               // If action targets specific ad
  budget_level: BudgetLevel;    // Where budget is controlled
  budget_optimization: BudgetOptimization;
}

/**
 * Strategic Action from Dashboard
 * Links high-level insights to executable Action Center items
 */
export interface StrategicAction {
  id: string;
  title: string;
  category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
  confidence: 'High' | 'Medium' | 'Low';
  projected_impact: string;     // e.g., "+15-20 Leads/mo", "-18% CPA"

  reasoning: {
    observation: string;        // WHAT the data shows
    conclusion: string;         // WHAT THIS MEANS
    recommendation: string;     // CONCRETE ACTION (with CAPS for key terms)
  };

  basis: string;                // e.g., "Based on CPC by age group analysis"

  chart_config?: {
    type: 'pie' | 'bar' | 'line';
    title: string;
    data: Array<{ name: string; value: number; color?: string }>;
  };

  // V2: Link to executable actions
  executable_action_ids: string[];  // Array of ActionCenterAction.id values
}

export type ActionCenterActionType = 'PAUSE_AD' | 'UNPAUSE_AD' | 'ADJUST_BUDGET';

export interface ActionCenterActionV2 {
  id: string;
  type: ActionCenterActionType;
  severity: 'critical' | 'warning' | 'opportunity' | 'info';

  // V2: REQUIRED context for account hierarchy
  context: ActionContextV2;

  target: {
    id: string;
    name: string;
    type: 'ad' | 'adset' | 'campaign';
    campaign_name: string;      // V2: Now REQUIRED (was optional)
    campaign_id: string;        // V2: Now REQUIRED (was optional)
  };

  params: {
    new_status?: 'PAUSED' | 'ACTIVE';
    budget_type?: 'daily' | 'lifetime';
    current_budget?: number;
    new_budget?: number;
    min_budget?: number;        // V2: For slider UI
    max_budget?: number;        // V2: For slider UI
    change_percent?: number;    // Capped at ±30
    currency?: string;          // V2: For display
  };

  reasoning: {
    primary: string;
    supporting: string[];
  };

  confidence: {
    score: number;              // 0.0 - 1.0
    label: 'high' | 'medium' | 'low' | 'experimental';
    based_on: string;
  };

  predicted_impact: {
    daily_savings?: number;
    daily_cost?: number;
    score_change: number;
    description: string;
    projected_metric?: string;  // V2: e.g., "ROAS", "CPA"
    projected_value?: number;   // V2: Expected new value
    confidence_range?: {        // V2: For uncertainty display
      low: number;
      high: number;
    };
    what_if_nothing?: {
      cost_next_7_days?: number;
      opportunity_cost?: string;
    };
  };

  // V2: Chart data for sparklines
  chart_data?: ActionChartData;

  // V2: Enhanced metrics evidence (now more structured)
  // V2: Enhanced metrics evidence (now more structured)
  metrics_evidence?: {           // V2: Now REQUIRED (was optional)
    primary_metric?: {
      name: string;             // e.g., "ROAS", "CTR", "CPC"
      value: number;
      benchmark?: number;
      unit: string;             // e.g., "%", "€", "x"
      trend: 'up' | 'down' | 'flat';
      trend_percent?: number;
      trend_data?: number[];
      trend_labels?: string[];
      benchmark_value?: number;
    };
    supporting_metrics?: Array<{
      name: string;
      value: number;
      benchmark?: number;
      unit: string;
    }>;
    time_period?: string;        // e.g., "Last 7 days"
    data_points?: number;       // How many data points analyzed

    // Legacy/XAI Fields
    ctr?: { value: number; benchmark: number; unit: '%' };
    cpc?: { value: number; benchmark: number; unit: '€' };
    cpm?: { value: number; benchmark: number; unit: '€' };
    spend?: { value: number; percent_of_total: number; unit: '€' };
    conversions?: { value: number; benchmark: number };
    roas?: { value: number; benchmark: number };
    impressions?: number;
    clicks?: number;
    dimension?: string;  // e.g., "gender:male", "placement:stories"
    dimension_label?: string; // e.g., "Male Audience", "Instagram Stories"
  };
}

export interface ChangeRecord {
  action_id: string;
  target_id: string;
  target_type: 'ad' | 'adset' | 'campaign';
  target_name: string;
  action_type: string;
  field: string;              // 'status' | 'daily_budget'
  old_value: any;             // Fetched from Meta API before apply
  new_value: any;
  reverted: boolean;
  reverted_at?: number;
}

export interface ActionSnapshot {
  id: string;
  batch_id: string;
  user_id: string;
  ad_account_id: string;
  timestamp: number;
  expires_at: number;         // timestamp + 24 hours
  changes: ChangeRecord[];
  metadata: {
    source: 'ai_recommendation' | 'manual';
    total_actions: number;
    predicted_daily_impact: number;
  };
  status: 'pending' | 'active' | 'reverted' | 'expired';
  results?: {
    action_id: string;
    success: boolean;
    error?: { code: number; message: string };
  }[];
}

export interface ActionHistoryEntry {
  id: string;
  user_id: string;
  ad_account_id: string;
  batch_id: string;
  snapshot_id: string;
  timestamp: number;
  actions: {
    id: string;
    type: ActionCenterActionType;
    target_id: string;
    target_name: string;
  }[];
  was_reverted: boolean;
  reverted_at?: number;
  user_feedback?: {
    rating: 'negative' | 'neutral' | 'positive';
    submitted_at: number;
  };
}


export * from './bannerCollection';

// ============================================
// AI RESPONSE TYPES (for validation)
// ============================================

export interface ActionCenterAIResponse {
  suggested_actions: ActionCenterAction[];
  strategic_to_actions_map: Record<string, string[]>;  // strategic_grid index -> action IDs
  account_context: {
    ad_account_id: string;
    currency: string;
    budget_optimization: BudgetOptimization;
    campaigns_with_cbo: string[];
    campaigns_with_abo: string[];
  };
}


