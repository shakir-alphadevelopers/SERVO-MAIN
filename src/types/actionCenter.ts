// Action Center V3 Types

export type ActionType = 'PAUSE_AD' | 'UNPAUSE_AD' | 'ADJUST_BUDGET' | 'SCALE_CAMPAIGN';
export type ActionSeverity = 'critical' | 'warning' | 'opportunity' | 'info';
export type ConfidenceLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type TrendDirection = 'up' | 'down' | 'flat';
export type BudgetOptimization = 'CBO' | 'ABO';
export type LearningPhaseStatus = 'ACTIVE' | 'COMPLETED';

export interface Confidence {
    score: number;
    level: ConfidenceLevel;
    reasoning: string;
    data_quality?: {
        impressions: number;
        days_of_data: number;
        trend_consistency: string;
        benchmark_deviation_percent: number;
    };
}

export interface ImpactPrediction {
    expected_outcome: string;
    confidence_interval_low?: string;
    confidence_interval_high?: string;
    time_to_impact_days: string;
    risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
    risk_explanation?: string;
    daily_savings_estimate?: number;
    daily_cost_estimate?: number;
    score_improvement_estimate?: number;
}

export interface ActionContext {
    ad_account_id: string;
    campaign_id: string;
    campaign_name: string;
    adset_id?: string;
    adset_name?: string;
    ad_id?: string;
    ad_name?: string;
    budget_level: 'campaign' | 'adset';
    budget_optimization: BudgetOptimization;
    learning_phase_status: LearningPhaseStatus;
    execution_blocked?: boolean;
    budget_source?: 'structure' | 'file_budget' | 'metrics_spend' | 'estimated_spend' | 'none' | string;
}

export interface MetricEvidence {
    name: string;
    current_value: number;
    benchmark_value?: number;
    unit: string;
    trend: TrendDirection;
    trend_data?: number[];
    trend_labels?: string[];
}

export interface SpecificMetric {
    value: number;
    benchmark?: number;
    unit?: string;
    percent_of_total?: number;
}

export interface MetricsEvidence {
    primary_metric: MetricEvidence;
    supporting_metrics?: MetricEvidence[];
    time_period: string;
    ctr?: SpecificMetric;
    cpc?: SpecificMetric;
    spend?: SpecificMetric;
    dimension_label?: string;
}

export interface ChartData {
    type: 'sparkline' | 'bar' | 'comparison';
    values: number[];
    labels: string[];
    benchmark_line?: number;
    trend?: TrendDirection;
    title?: string;
    highlight_index?: number;
}

export interface BudgetParams {
    current_budget: number;
    new_budget?: number;
    min_budget?: number;
    max_budget?: number;
    change_percent?: number;
    currency?: string;
    budget_type?: 'daily' | 'lifetime';
    change_percentage?: number; // Add alias often used by AI
}

export interface Safeguards {
    requires_confirmation: boolean;
    confirmation_reason?: string;
    blocked: boolean;
    block_reason?: string;
    warnings: string[];
    reversible: boolean;
    revert_action?: {
        type: ActionType;
        params: Record<string, any>;
    };
}

export interface ActionCenterAction {
    id: string;
    type: ActionType;
    severity: ActionSeverity;
    title: string;
    description: string;
    confidence: Confidence;
    impact_prediction: ImpactPrediction;
    // Additive for backward compatibility with existing components
    predicted_impact?: {
        daily_savings?: number;
        daily_cost?: number;
        score_change: number;
        description: string;
    };
    context: ActionContext;
    target?: {
        id: string;
        name: string;
        type: 'ad' | 'adset' | 'campaign';
        campaign_name?: string;
    };
    metrics_evidence: MetricsEvidence;
    chart_data?: ChartData;
    params: BudgetParams | Record<string, any>;
    safeguards: Safeguards;
    strategic_action_id?: string;
}
