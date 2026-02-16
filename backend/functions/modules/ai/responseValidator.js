/**
 * V3 Response Validator for Action Center
 */

const ACTION_TYPES = ['PAUSE_AD', 'UNPAUSE_AD', 'ADJUST_BUDGET', 'SCALE_CAMPAIGN'];
const SEVERITY_LEVELS = ['critical', 'warning', 'opportunity', 'info'];
const CONFIDENCE_LEVELS = ['HIGH', 'MEDIUM', 'LOW'];

/**
 * Validate single action against V3 schema
 */
function validateAction(action, index) {
    const issues = [];
    const prefix = `Action[${index}]`;

    // Required fields
    if (!action.id) issues.push(`${prefix}: Missing id`);
    if (!action.type || !ACTION_TYPES.includes(action.type)) {
        issues.push(`${prefix}: Invalid type "${action.type}"`);
    }
    if (!action.severity || !SEVERITY_LEVELS.includes(action.severity)) {
        issues.push(`${prefix}: Invalid severity "${action.severity}"`);
    }

    // Context validation (CRITICAL)
    if (!action.context) {
        issues.push(`${prefix}: Missing context object`);
    } else {
        if (!action.context.ad_account_id) {
            issues.push(`${prefix}: Missing context.ad_account_id`);
        }
        if (!action.context.campaign_id) {
            issues.push(`${prefix}: Missing context.campaign_id`);
        }
        if (!action.context.budget_optimization) {
            issues.push(`${prefix}: Missing context.budget_optimization`);
        }
    }

    // Confidence validation
    if (!action.confidence) {
        issues.push(`${prefix}: Missing confidence object`);
    } else {
        if (typeof action.confidence.score !== 'number') {
            issues.push(`${prefix}: confidence.score must be a number`);
        }
        if (!CONFIDENCE_LEVELS.includes(action.confidence.level)) {
            issues.push(`${prefix}: Invalid confidence.level "${action.confidence.level}"`);
        }
    }

    // Metrics evidence validation
    if (!action.metrics_evidence?.primary_metric) {
        issues.push(`${prefix}: Missing metrics_evidence.primary_metric`);
    }

    // Budget action specific validation
    if (action.type === 'ADJUST_BUDGET') {
        if (!action.params?.current_budget && action.params?.current_budget !== 0) {
            issues.push(`${prefix}: ADJUST_BUDGET missing params.current_budget`);
        }
        if (!action.params?.new_budget && action.params?.new_budget !== 0) {
            issues.push(`${prefix}: ADJUST_BUDGET missing params.new_budget`);
        }
    }

    return issues;
}

/**
 * Validate full response
 */
function validateActionCenterResponse(response) {
    const issues = [];

    if (!response) {
        return { success: false, issues: ['Response is null or undefined'] };
    }

    // Validate suggested_actions
    if (response.suggested_actions) {
        if (!Array.isArray(response.suggested_actions)) {
            issues.push('suggested_actions must be an array');
        } else {
            response.suggested_actions.forEach((action, index) => {
                const actionIssues = validateAction(action, index);
                issues.push(...actionIssues);
            });
        }
    }

    // Validate strategic_grid linkage
    if (response.strategic_grid && response.suggested_actions) {
        const actionIds = new Set(response.suggested_actions.map(a => a.id));

        response.strategic_grid.forEach((grid, index) => {
            if (grid.executable_action_ids) {
                grid.executable_action_ids.forEach(actionId => {
                    if (!actionIds.has(actionId)) {
                        issues.push(`strategic_grid[${index}] references non-existent action: ${actionId}`);
                    }
                });
            }
        });
    }

    return {
        success: issues.length === 0,
        issues,
        actionCount: response.suggested_actions?.length || 0,
        validActions: response.suggested_actions?.filter((_, i) =>
            validateAction(response.suggested_actions[i], i).length === 0
        ).length || 0
    };
}

/**
 * Calculate confidence score if missing
 */
function calculateConfidenceScore(dataQuality) {
    if (!dataQuality) return { score: 0.3, level: 'LOW' };

    let score = 0;

    // Impressions (25%)
    const imp = dataQuality.impressions || 0;
    if (imp > 5000) score += 25;
    else if (imp > 1000) score += 20;
    else if (imp > 500) score += 15;
    else if (imp > 100) score += 10;
    else score += 5;

    // Days (25%)
    const days = dataQuality.days_of_data || 0;
    if (days > 14) score += 25;
    else if (days > 7) score += 20;
    else if (days > 3) score += 15;
    else score += 5;

    // Trend (20%)
    const trend = dataQuality.trend_consistency;
    if (trend === 'stable') score += 20;
    else if (trend === 'mixed') score += 10;
    else score += 5;

    // Benchmark deviation (15%)
    const deviation = dataQuality.benchmark_deviation_percent || 0;
    if (deviation > 30) score += 15;
    else if (deviation > 10) score += 10;
    else score += 5;

    // Statistical significance (15%)
    score += 10; // Default middle value if not provided

    const normalizedScore = score / 100;
    let level = 'LOW';
    if (normalizedScore >= 0.8) level = 'HIGH';
    else if (normalizedScore >= 0.5) level = 'MEDIUM';

    return { score: normalizedScore, level };
}

module.exports = {
    validateActionCenterResponse,
    validateAction,
    calculateConfidenceScore
};
