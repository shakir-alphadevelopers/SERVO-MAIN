
import { z } from 'zod';

// ============================================
// ENUMS & PRIMITIVES
// ============================================

export const BudgetLevelSchema = z.enum(['campaign', 'adset']);
export const BudgetOptimizationSchema = z.enum(['CBO', 'ABO']);
export const ActionTypeSchema = z.enum(['PAUSE_AD', 'UNPAUSE_AD', 'ADJUST_BUDGET']);
export const SeveritySchema = z.enum(['critical', 'warning', 'opportunity', 'info']);
export const ConfidenceLabelSchema = z.enum(['high', 'medium', 'low', 'experimental']);
export const TargetTypeSchema = z.enum(['ad', 'adset', 'campaign']);
export const TrendSchema = z.enum(['up', 'down', 'flat']);

// ============================================
// SUB-SCHEMAS
// ============================================

export const ActionContextSchema = z.object({
    ad_account_id: z.string().min(1, "Ad Account ID is required"),
    ad_account_name: z.string().optional(),
    campaign_id: z.string().min(1, "Campaign ID is required in context"),
    campaign_name: z.string().min(1, "Campaign name is required in context"),
    adset_id: z.string().optional(),
    adset_name: z.string().optional(),
    ad_id: z.string().optional(),
    budget_level: BudgetLevelSchema,
    budget_optimization: BudgetOptimizationSchema
});

export const ActionTargetSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    type: TargetTypeSchema,
    campaign_name: z.string().min(1, "Campaign name is required in target"),
    campaign_id: z.string().min(1, "Campaign ID is required in target")
});

export const ActionParamsSchema = z.object({
    new_status: z.enum(['PAUSED', 'ACTIVE']).optional(),
    budget_type: z.enum(['daily', 'lifetime']).optional(),
    current_budget: z.number().optional(),
    new_budget: z.number().optional(),
    min_budget: z.number().optional(), // Expected for sliders
    max_budget: z.number().optional(), // Expected for sliders
    change_percent: z.number().min(-100).max(100).optional(),
    currency: z.string().optional()
});

export const ActionChartDataSchema = z.object({
    type: z.enum(['sparkline', 'bar', 'comparison']),
    title: z.string().optional(),
    values: z.array(z.number()),
    labels: z.array(z.string()),
    trend: TrendSchema.optional(),
    highlight_index: z.number().optional()
});

export const MetricsEvidenceSchema = z.object({
    primary_metric: z.object({
        name: z.string(),
        value: z.number(),
        benchmark: z.number().optional(),
        unit: z.string(),
        trend: TrendSchema,
        trend_percent: z.number().optional()
    }),
    supporting_metrics: z.array(z.object({
        name: z.string(),
        value: z.number(),
        benchmark: z.number().optional(),
        unit: z.string()
    })).optional(),
    time_period: z.string(),
    data_points: z.number().optional()
});

// ============================================
// MAIN ACTION SCHEMA
// ============================================

export const ActionCenterActionSchema = z.object({
    id: z.string(),
    type: ActionTypeSchema,
    severity: SeveritySchema,

    context: ActionContextSchema, // STRICT V2 REQUIREMENT
    target: ActionTargetSchema,
    params: ActionParamsSchema,

    reasoning: z.object({
        primary: z.string(),
        supporting: z.array(z.string())
    }),

    confidence: z.object({
        score: z.number().min(0).max(1),
        label: ConfidenceLabelSchema,
        based_on: z.string()
    }),

    predicted_impact: z.object({
        daily_savings: z.number().optional(),
        daily_cost: z.number().optional(),
        score_change: z.number(),
        description: z.string(),
        projected_metric: z.string().optional(),
        projected_value: z.number().optional(),
        confidence_range: z.object({
            low: z.number(),
            high: z.number()
        }).optional(),
        what_if_nothing: z.object({
            cost_next_7_days: z.number().optional(),
            opportunity_cost: z.string().optional()
        }).optional()
    }),

    chart_data: ActionChartDataSchema.optional(),
    metrics_evidence: MetricsEvidenceSchema, // STRICT V2 REQUIREMENT

    strategic_action_id: z.string().optional(),
    created_at: z.string()
});

// ============================================
// STRATEGIC GRID SCHEMA
// ============================================

export const StrategicActionSchema = z.object({
    id: z.string().optional(), // Often generated on client if missing
    title: z.string(),
    category: z.enum(['Performance Drivers', 'Watch-outs', 'Opportunities']),
    confidence: z.enum(['High', 'Medium', 'Low']),
    projected_impact: z.string().optional(),

    reasoning: z.object({
        observation: z.string(),
        conclusion: z.string(),
        recommendation: z.string()
    }),

    basis: z.string().optional(),

    chart_config: z.object({
        type: z.enum(['pie', 'bar', 'line', 'scatter', 'histogram']),
        title: z.string(),
        data: z.array(z.object({
            name: z.string(),
            value: z.number(),
            color: z.string().optional()
        }))
    }).optional(),

    executable_action_ids: z.array(z.string()).optional() // Link to Suggested Actions
});

// ============================================
// FULL RESPONSE SCHEMA
// ============================================

export const ActionCenterAIResponseSchema = z.object({
    suggested_actions: z.array(ActionCenterActionSchema),
    strategic_to_actions_map: z.record(z.string(), z.array(z.string())).optional(),
    // Strategic grid usually comes from main analysis schema, but we validate specific V2 fields here
    // We can include a partial validation for it if needed
});

// ============================================
// VALIDATION HELPER
// ============================================

export type ValidationResult = {
    success: boolean;
    data?: any;
    error?: string;
    issues?: z.ZodIssue[];
};

export function validateActionCenterResponse(data: any): ValidationResult {
    try {
        const result = ActionCenterAIResponseSchema.parse(data);
        return { success: true, data: result };
    } catch (error) {
        if (error instanceof z.ZodError) {
            return {
                success: false,
                error: "Validation failed",
                issues: error.issues
            };
        }
        return { success: false, error: "Unknown validation error" };
    }
}
