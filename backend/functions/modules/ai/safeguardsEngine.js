/**
 * Safeguards Engine for Action Center V3
 * Applies safety rules to AI-generated actions
 */

const BUDGET_CHANGE_LIMITS = {
    NO_CONFIRMATION: 25,
    MEDIUM_CONFIDENCE_REQUIRED: 50,
    HIGH_CONFIDENCE_REQUIRED: 100,
    BLOCKED: 100
};

const CONFIDENCE_THRESHOLDS = {
    HIGH: 0.8,
    MEDIUM: 0.5
};

/**
 * Apply safeguards to a single action
 */
function applySafeguards(action, accountContext = {}) {
    const safeguards = {
        requires_confirmation: false,
        confirmation_reason: null,
        blocked: false,
        block_reason: null,
        warnings: [],
        reversible: true,
        revert_action: null
    };

    const confidence = action.confidence?.score || 0;
    const confidenceLevel = action.confidence?.level || 'LOW';

    // Rule 1: CBO/ABO validation
    if (action.type === 'ADJUST_BUDGET') {
        const budgetOptimization = action.context?.budget_optimization;
        const budgetLevel = action.context?.budget_level;

        if (budgetOptimization === 'CBO' && budgetLevel === 'adset') {
            safeguards.blocked = true;
            safeguards.block_reason = 'Cannot adjust ad set budget in CBO campaign. Meta manages budget distribution automatically.';
            return safeguards;
        }
    }

    // Rule 2: Budget change limits
    if (action.type === 'ADJUST_BUDGET' && action.params) {
        const changePercent = Math.abs(action.params.change_percent || 0);

        if (changePercent > BUDGET_CHANGE_LIMITS.BLOCKED) {
            safeguards.blocked = true;
            safeguards.block_reason = `Budget changes over ${BUDGET_CHANGE_LIMITS.BLOCKED}% are not allowed. Use gradual scaling.`;
        } else if (changePercent > BUDGET_CHANGE_LIMITS.HIGH_CONFIDENCE_REQUIRED) {
            if (confidenceLevel !== 'HIGH') {
                safeguards.blocked = true;
                safeguards.block_reason = `Budget changes over ${BUDGET_CHANGE_LIMITS.HIGH_CONFIDENCE_REQUIRED}% require HIGH confidence. Current: ${confidenceLevel}`;
            } else {
                safeguards.requires_confirmation = true;
                safeguards.confirmation_reason = `Large budget change (${changePercent}%)`;
                safeguards.warnings.push('Consider gradual scaling (20-30% increments recommended)');
            }
        } else if (changePercent > BUDGET_CHANGE_LIMITS.MEDIUM_CONFIDENCE_REQUIRED) {
            if (confidenceLevel === 'LOW') {
                safeguards.requires_confirmation = true;
                safeguards.confirmation_reason = `Budget change with low confidence`;
            }
            safeguards.requires_confirmation = true;
            safeguards.confirmation_reason = `Significant budget change (${changePercent}%)`;
        } else if (changePercent > BUDGET_CHANGE_LIMITS.NO_CONFIRMATION) {
            safeguards.requires_confirmation = true;
            safeguards.confirmation_reason = `Budget change exceeds ${BUDGET_CHANGE_LIMITS.NO_CONFIRMATION}%`;
        }

        // Generate revert action
        if (action.params.current_budget) {
            safeguards.revert_action = {
                type: 'ADJUST_BUDGET',
                params: {
                    new_budget: action.params.current_budget,
                    entity_type: action.context?.budget_level || 'campaign',
                    entity_id: action.target?.id || action.context?.campaign_id
                }
            };
        }
    }

    // Rule 3: Learning phase
    const learningStatus = action.context?.learning_phase_status;
    if (learningStatus === 'ACTIVE') {
        safeguards.warnings.push('Campaign in learning phase - changes may reset optimization');

        if (action.type === 'ADJUST_BUDGET') {
            const changePercent = Math.abs(action.params?.change_percent || 0);
            if (changePercent > 15) {
                safeguards.requires_confirmation = true;
                safeguards.confirmation_reason = 'Budget change during learning phase';
                safeguards.warnings.push('Large changes during learning phase may significantly delay optimization');
            }
        }
    }

    // Rule 4: Low confidence warning
    if (confidenceLevel === 'LOW' && action.type !== 'PAUSE_AD') {
        safeguards.warnings.push('Low confidence - limited data available for this recommendation');
        safeguards.requires_confirmation = true;
        safeguards.confirmation_reason = safeguards.confirmation_reason || 'Action based on limited data';
    }

    // Rule 5: CBO budget distribution warning
    if (action.context?.budget_optimization === 'CBO' && action.type === 'ADJUST_BUDGET') {
        safeguards.warnings.push('CBO campaign - Meta will automatically distribute budget across ad sets');
    }

    // Rule 6: Pause action revert
    if (action.type === 'PAUSE_AD') {
        safeguards.revert_action = {
            type: 'UNPAUSE_AD',
            params: {
                entity_type: action.target?.type || 'ad',
                entity_id: action.target?.id
            }
        };
    }

    return safeguards;
}

/**
 * Apply safeguards to all actions in response
 */
function applyAllSafeguards(response, accountContext = {}) {
    if (!response.suggested_actions || !Array.isArray(response.suggested_actions)) {
        return response;
    }

    response.suggested_actions = response.suggested_actions.map(action => {
        const safeguards = applySafeguards(action, accountContext);

        // Merge with existing safeguards (AI might have provided some)
        action.safeguards = {
            ...action.safeguards,
            ...safeguards,
            warnings: [
                ...(action.safeguards?.warnings || []),
                ...safeguards.warnings
            ].filter((w, i, arr) => arr.indexOf(w) === i) // dedupe
        };

        return action;
    });

    // Filter out blocked actions or mark them
    response.suggested_actions = response.suggested_actions.filter(action => {
        if (action.safeguards?.blocked) {
            // Log blocked action
            console.warn('Action blocked by safeguards:', {
                id: action.id,
                type: action.type,
                reason: action.safeguards.block_reason
            });
            // Optionally keep but mark as blocked, or remove entirely
            // return false; // Remove
            return true; // Keep but marked
        }
        return true;
    });

    return response;
}

module.exports = {
    applySafeguards,
    applyAllSafeguards,
    BUDGET_CHANGE_LIMITS,
    CONFIDENCE_THRESHOLDS
};
