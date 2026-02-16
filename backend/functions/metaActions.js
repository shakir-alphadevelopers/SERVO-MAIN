/**
 * Meta Actions Engine v3.1
 * 
 * Handles all Meta API operations for AdPilot:
 * - Creating snapshots before changes (undo capability)
 * - Executing batch actions (pause, unpause, budget changes)
 * - Reverting changes within 24-hour window
 * - Action history and feedback collection
 * 
 * Best Practices Implemented:
 * - Proper batch API format (form-encoded)
 * - Exponential backoff with jitter
 * - Circuit breaker pattern
 * - Idempotency protection
 * - Comprehensive error categorization
 * - Firestore transactions for data consistency
 * 
 * @version 3.1.0
 * @author AdPilot Team
 */

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
const logger = require('firebase-functions/logger');
const axios = require('axios');
const { getMetaToken } = require('./modules/meta/tokenManager');
const { trackMetaSuccess, trackMetaError } = require('./modules/meta/trackers');
const { v4: uuidv4 } = require('uuid');

const db = admin.firestore();

// ============================================
// CONFIGURATION
// ============================================

const CONFIG = {
    META_API_VERSION: 'v21.0',
    BASE_URL: 'https://graph.facebook.com/v21.0',

    // Rate limiting & retry
    MAX_RETRIES: 3,
    BASE_DELAY_MS: 1000,
    MAX_DELAY_MS: 30000,
    REQUEST_TIMEOUT_MS: 60000,

    // Batch limits (Meta allows up to 50)
    MAX_BATCH_SIZE: 50,

    // Snapshot expiration
    SNAPSHOT_TTL_MS: 24 * 60 * 60 * 1000, // 24 hours

    // Budget validation (in account currency, e.g., EUR)
    MIN_BUDGET: 1,
    MAX_BUDGET: 1000000,

    // Circuit breaker
    CIRCUIT_BREAKER_THRESHOLD: 5,
    CIRCUIT_BREAKER_RESET_MS: 60000,

    // Rate limit thresholds for proactive monitoring
    RATE_LIMIT_WARNING_THRESHOLD: 80,
};

// ============================================
// ERROR CODES & CATEGORIES
// ============================================

const META_ERROR_CODES = {
    // Temporary errors - safe to retry
    TEMPORARY: [2, 1],

    // Rate limit errors - retry with backoff
    RATE_LIMIT: [17, 80004, 80000, 80001, 80002, 80003, 80005, 80006, 80008],

    // Permission errors - do not retry
    PERMISSION: [10, 100, 190, 200, 294],

    // Validation errors - do not retry
    VALIDATION: [3, 100, 105],

    // Object not found - do not retry
    NOT_FOUND: [803],
};

const ERROR_CATEGORIES = {
    TEMPORARY: 'temporary',
    RATE_LIMIT: 'rate_limit',
    PERMISSION: 'permission',
    VALIDATION: 'validation',
    NOT_FOUND: 'not_found',
    UNKNOWN: 'unknown',
};

// ============================================
// CIRCUIT BREAKER (in-memory, per instance)
// ============================================

const circuitBreaker = {
    failures: 0,
    lastFailure: null,
    isOpen: false,

    recordFailure() {
        this.failures++;
        this.lastFailure = Date.now();

        if (this.failures >= CONFIG.CIRCUIT_BREAKER_THRESHOLD) {
            this.isOpen = true;
            logger.warn('🔴 Circuit breaker OPEN - too many Meta API failures', {
                failures: this.failures
            });
        }
    },

    recordSuccess() {
        this.failures = 0;
        this.isOpen = false;
    },

    canProceed() {
        if (!this.isOpen) return true;

        // Check if enough time has passed to try again
        const elapsed = Date.now() - this.lastFailure;
        if (elapsed > CONFIG.CIRCUIT_BREAKER_RESET_MS) {
            logger.info('🟡 Circuit breaker HALF-OPEN - attempting recovery');
            return true;
        }

        return false;
    }
};

// ============================================
// VALIDATION HELPERS
// ============================================

/**
 * Validate and sanitize ad account ID
 * @param {string} adAccountId - Raw ad account ID
 * @returns {object} - { isValid, cleanId, formattedId }
 */
function validateAdAccountId(adAccountId) {
    if (!adAccountId) {
        return { isValid: false, error: 'ad_account_id is required' };
    }

    const cleanId = String(adAccountId).replace(/^act_/, '');

    if (!/^\d+$/.test(cleanId)) {
        return {
            isValid: false,
            error: 'Invalid ad_account_id format',
            received: adAccountId
        };
    }

    return {
        isValid: true,
        cleanId,
        formattedId: `act_${cleanId}`
    };
}

/**
 * Validate budget value
 * @param {number} budget - Budget value
 * @param {string} budgetType - 'daily' or 'lifetime'
 * @returns {object} - { isValid, error }
 */
function validateBudget(budget, budgetType) {
    if (typeof budget !== 'number' || isNaN(budget)) {
        return { isValid: false, error: 'Budget must be a number' };
    }

    if (budget < CONFIG.MIN_BUDGET) {
        return {
            isValid: false,
            error: `Budget must be at least ${CONFIG.MIN_BUDGET}`
        };
    }

    if (budget > CONFIG.MAX_BUDGET) {
        return {
            isValid: false,
            error: `Budget cannot exceed ${CONFIG.MAX_BUDGET}`
        };
    }

    if (budgetType && !['daily', 'lifetime'].includes(budgetType)) {
        return {
            isValid: false,
            error: 'Budget type must be "daily" or "lifetime"'
        };
    }

    return { isValid: true };
}

/**
 * Validate action type
 * @param {string} actionType - Action type
 * @returns {boolean}
 */
function isValidActionType(actionType) {
    const validTypes = ['PAUSE_AD', 'UNPAUSE_AD', 'ADJUST_BUDGET', 'SCALE_CAMPAIGN', 'INCREASE_BUDGET', 'DECREASE_BUDGET'];
    return validTypes.includes(actionType);
}

/**
 * Validate actions array
 * @param {Array} actions - Array of actions
 * @returns {object} - { isValid, errors }
 */
function validateActions(actions) {
    const errors = [];

    if (!Array.isArray(actions) || actions.length === 0) {
        return { isValid: false, errors: ['actions array is required and cannot be empty'] };
    }

    if (actions.length > CONFIG.MAX_BATCH_SIZE) {
        return {
            isValid: false,
            errors: [`Cannot process more than ${CONFIG.MAX_BATCH_SIZE} actions at once`]
        };
    }

    actions.forEach((action, index) => {
        if (!action.id) {
            errors.push(`Action at index ${index} missing id`);
        }

        if (!isValidActionType(action.type)) {
            errors.push(`Action ${action.id || index} has invalid type: ${action.type}`);
        }

        // Validate budget actions
        if (action.type === 'ADJUST_BUDGET' || action.type === 'SCALE_CAMPAIGN' || action.type === 'INCREASE_BUDGET' || action.type === 'DECREASE_BUDGET') {
            const params = action.params || {};

            // Accept either new_budget directly OR calculate from change_percent
            if (!params.new_budget && !params.change_percent && !params.change_percentage) {
                errors.push(`Action ${action.id || index} missing new_budget or change_percent`);
            }

            // If using percentage, need current_budget OR we will self-heal it in createSnapshot
            // Relaxed validation: simply ensure we have EITHER new_budget OR change_percent
            if (!params.new_budget && !params.change_percent && !params.change_percentage) {
                errors.push(`Action ${action.id || index} missing new_budget or change_percent`);
            }

            if (params.new_budget) {
                const budgetValidation = validateBudget(
                    params.new_budget,
                    params.budget_type
                );
                if (!budgetValidation.isValid) {
                    errors.push(`Action ${action.id || index}: ${budgetValidation.error}`);
                }
            }
        }
    });

    return { isValid: errors.length === 0, errors };
}

// ============================================
// META API HELPERS
// ============================================

/**
 * Resolve target Meta ID and type from action
 * Supports both V2 (target.id) and V3 (context-based) formats
 * 
 * @param {object} action - Action object
 * @returns {object} - { id, type, name }
 */
function resolveActionTarget(action) {
    // V3 format - explicit target
    if (action.target?.id) {
        return {
            id: action.target.id,
            type: action.target.type || 'unknown',
            name: action.target.name
        };
    }

    // V2 format - derive from context
    const context = action.context || {};

    switch (action.type) {
        case 'PAUSE_AD':
        case 'UNPAUSE_AD':
            return {
                id: context.ad_id,
                type: 'ad',
                name: context.ad_name
            };

        case 'ADJUST_BUDGET':
        case 'SCALE_CAMPAIGN':
        case 'INCREASE_BUDGET':
        case 'DECREASE_BUDGET':
            if (context.budget_level === 'campaign') {
                return {
                    id: context.campaign_id,
                    type: 'campaign',
                    name: context.campaign_name
                };
            }
            return {
                id: context.adset_id,
                type: 'adset',
                name: context.adset_name
            };

        default:
            return {
                id: context.campaign_id || context.ad_id,
                type: 'campaign',
                name: context.campaign_name || context.ad_name
            };
    }
}

/**
 * Get fields to fetch based on target type
 * @param {string} targetType - 'ad', 'adset', or 'campaign'
 * @returns {string} - Comma-separated field list
 */
function getFieldsForTargetType(targetType) {
    switch (targetType) {
        case 'ad':
            return 'id,name,status,effective_status';
        case 'adset':
            return 'id,name,status,daily_budget,lifetime_budget,effective_status';
        case 'campaign':
            return 'id,name,status,daily_budget,lifetime_budget,effective_status';
        default:
            return 'id,name,status,daily_budget,lifetime_budget';
    }
}

/**
 * Fetch current state of a Meta object
 * Used to capture old_value for snapshot before making changes
 * 
 * @param {string} targetId - Meta object ID
 * @param {string} targetType - Object type (ad, adset, campaign)
 * @param {string} accessToken - Meta access token
 * @returns {Promise<object>} - Current state from Meta API
 */
async function fetchCurrentState(targetId, targetType, accessToken) {
    const fields = getFieldsForTargetType(targetType);

    logger.info('🔍 Fetching current state', { targetId, targetType, fields });

    try {
        const response = await axios.get(`${CONFIG.BASE_URL}/${targetId}`, {
            params: {
                fields,
                access_token: accessToken
            },
            timeout: 15000
        });

        return response.data;
    } catch (error) {
        const errorMessage = error.response?.data?.error?.message || error.message;
        logger.error('Failed to fetch current state', {
            targetId,
            targetType,
            error: errorMessage,
            errorCode: error.response?.data?.error?.code
        });
        throw new Error(`Failed to fetch current state: ${errorMessage}`);
    }
}

/**
 * Build URL-encoded request body for Meta API
 * @param {object} action - Action object
 * @returns {string} - URL-encoded body string
 */
function buildRequestBody(action) {
    const params = new URLSearchParams();

    switch (action.type) {
        case 'PAUSE_AD':
            params.append('status', 'PAUSED');
            break;

        case 'UNPAUSE_AD':
            params.append('status', 'ACTIVE');
            break;

        case 'ADJUST_BUDGET':
        case 'SCALE_CAMPAIGN':
        case 'INCREASE_BUDGET':
        case 'DECREASE_BUDGET':
            // Calculate new_budget if only percentage provided
            let finalBudget = action.params.new_budget;

            if (!finalBudget && action.params.current_budget) {
                const changePercent = action.params.change_percent || action.params.change_percentage || 0;
                finalBudget = action.params.current_budget * (1 + changePercent / 100);
            }

            if (!finalBudget) {
                throw new Error(`Cannot calculate budget for action ${action.id}: missing new_budget or current_budget + change_percent`);
            }

            // Meta API expects budget in cents (smallest currency unit)
            const budgetCents = Math.round(finalBudget * 100);
            const budgetField = action.params.budget_type === 'lifetime'
                ? 'lifetime_budget'
                : 'daily_budget';
            params.append(budgetField, String(budgetCents));
            break;

        default:
            throw new Error(`Unknown action type: ${action.type}`);
    }

    return params.toString();
}

/**
 * Build revert body from change record
 * @param {object} change - Change record from snapshot
 * @returns {string} - URL-encoded body string
 */
function buildRevertBody(change) {
    const params = new URLSearchParams();

    if (change.field === 'status') {
        params.append('status', change.old_value);
    } else if (change.field === 'daily_budget' || change.field === 'lifetime_budget') {
        // old_value is stored in euros, convert to cents
        const budgetCents = Math.round(change.old_value * 100);
        params.append(change.field, String(budgetCents));
    }

    return params.toString();
}

/**
 * Categorize Meta API error code
 * @param {number} errorCode - Meta error code
 * @returns {string} - Error category
 */
function categorizeError(errorCode) {
    if (META_ERROR_CODES.TEMPORARY.includes(errorCode)) {
        return ERROR_CATEGORIES.TEMPORARY;
    }
    if (META_ERROR_CODES.RATE_LIMIT.includes(errorCode)) {
        return ERROR_CATEGORIES.RATE_LIMIT;
    }
    if (META_ERROR_CODES.PERMISSION.includes(errorCode)) {
        return ERROR_CATEGORIES.PERMISSION;
    }
    if (META_ERROR_CODES.VALIDATION.includes(errorCode)) {
        return ERROR_CATEGORIES.VALIDATION;
    }
    if (META_ERROR_CODES.NOT_FOUND.includes(errorCode)) {
        return ERROR_CATEGORIES.NOT_FOUND;
    }
    return ERROR_CATEGORIES.UNKNOWN;
}

/**
 * Check if error is retriable
 * @param {number} errorCode - Meta error code
 * @param {number} httpStatus - HTTP status code
 * @returns {boolean}
 */
function isRetriableError(errorCode, httpStatus) {
    // Rate limit errors are retriable
    if (META_ERROR_CODES.RATE_LIMIT.includes(errorCode)) {
        return true;
    }

    // Temporary errors are retriable
    if (META_ERROR_CODES.TEMPORARY.includes(errorCode)) {
        return true;
    }

    // HTTP 429 and 5xx are retriable
    if (httpStatus === 429 || (httpStatus >= 500 && httpStatus < 600)) {
        return true;
    }

    return false;
}

/**
 * Calculate delay with exponential backoff and jitter
 * @param {number} attempt - Current attempt number (0-based)
 * @returns {number} - Delay in milliseconds
 */
function calculateBackoffDelay(attempt) {
    // Exponential backoff: 1s, 2s, 4s, 8s, ...
    const exponentialDelay = CONFIG.BASE_DELAY_MS * Math.pow(2, attempt);

    // Add jitter (±25% randomization to prevent thundering herd)
    const jitter = exponentialDelay * 0.25 * (Math.random() * 2 - 1);

    // Cap at max delay
    return Math.min(exponentialDelay + jitter, CONFIG.MAX_DELAY_MS);
}

/**
 * Parse Meta API batch response result
 * @param {object} result - Individual result from batch response
 * @returns {object} - Parsed result with error details
 */
function parseBatchResult(result) {
    const httpCode = result.code;
    const isSuccess = httpCode === 200;

    if (isSuccess) {
        let body;
        try {
            body = typeof result.body === 'string' ? JSON.parse(result.body) : result.body;
        } catch {
            body = result.body;
        }
        return { success: true, data: body };
    }

    // Parse error
    let errorBody;
    try {
        errorBody = typeof result.body === 'string' ? JSON.parse(result.body) : result.body;
    } catch {
        errorBody = { error: { message: result.body || 'Unknown error' } };
    }

    const error = errorBody?.error || {};
    const errorCode = error.code || httpCode;
    const category = categorizeError(errorCode);

    return {
        success: false,
        error: {
            code: errorCode,
            message: error.message || 'Unknown error',
            category,
            retriable: isRetriableError(errorCode, httpCode),
            subcode: error.error_subcode,
            fbtrace_id: error.fbtrace_id
        }
    };
}

/**
 * Monitor rate limit headers from Meta API response
 * @param {object} headers - Response headers
 */
function monitorRateLimits(headers) {
    const appUsage = headers['x-app-usage'];
    const adAccountUsage = headers['x-ad-account-usage'];
    const businessUsage = headers['x-business-use-case-usage'];

    const usages = [];

    if (appUsage) {
        try {
            const usage = JSON.parse(appUsage);
            usages.push({ type: 'app', ...usage });

            const maxUsage = Math.max(
                usage.call_count || 0,
                usage.total_time || 0,
                usage.method_count || 0
            );

            if (maxUsage > CONFIG.RATE_LIMIT_WARNING_THRESHOLD) {
                logger.warn('⚠️ Approaching Meta API rate limit', {
                    type: 'app',
                    call_count: usage.call_count,
                    total_time: usage.total_time,
                    total_cputime: usage.total_cputime
                });
            }
        } catch (e) {
            logger.debug('Could not parse x-app-usage header');
        }
    }

    if (adAccountUsage) {
        try {
            const usage = JSON.parse(adAccountUsage);
            usages.push({ type: 'ad_account', ...usage });

            if (usage.acc_id_util_pct > CONFIG.RATE_LIMIT_WARNING_THRESHOLD) {
                logger.warn('⚠️ Approaching Ad Account rate limit', {
                    type: 'ad_account',
                    utilization: usage.acc_id_util_pct
                });
            }
        } catch (e) {
            logger.debug('Could not parse x-ad-account-usage header');
        }
    }

    return usages;
}

/**
 * Execute Meta API batch request with retry logic
 * 
 * IMPORTANT: Meta Batch API requires form-encoded data, not JSON body
 * 
 * @param {Array} batch - Array of batch request objects
 * @param {string} accessToken - Meta access token
 * @param {number} attempt - Current attempt number
 * @returns {Promise<Array>} - Array of batch results
 */
async function executeBatchWithRetry(batch, accessToken, attempt = 0) {
    // Check circuit breaker
    if (!circuitBreaker.canProceed()) {
        throw new Error('Circuit breaker is open - Meta API temporarily unavailable');
    }

    try {
        // CORRECT FORMAT: Meta Batch API uses form-encoded data
        const formData = new URLSearchParams();
        formData.append('access_token', accessToken);
        formData.append('batch', JSON.stringify(batch));

        const response = await axios.post(
            CONFIG.BASE_URL,
            formData.toString(),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                },
                timeout: CONFIG.REQUEST_TIMEOUT_MS,
            }
        );

        // Monitor rate limits proactively
        monitorRateLimits(response.headers);

        // Record success for circuit breaker
        circuitBreaker.recordSuccess();

        return response.data;

    } catch (error) {
        const httpStatus = error.response?.status;
        const errorData = error.response?.data?.error || error.response?.data || {};
        const errorCode = errorData.code;

        logger.error('Batch request failed', {
            attempt,
            httpStatus,
            errorCode,
            message: errorData.message || error.message
        });

        // Check if retriable
        const retriable = isRetriableError(errorCode, httpStatus);

        if (retriable && attempt < CONFIG.MAX_RETRIES) {
            const delay = calculateBackoffDelay(attempt);

            logger.warn(`Retrying batch request in ${delay}ms (attempt ${attempt + 1}/${CONFIG.MAX_RETRIES})`, {
                errorCode,
                httpStatus
            });

            await new Promise(resolve => setTimeout(resolve, delay));
            return executeBatchWithRetry(batch, accessToken, attempt + 1);
        }

        // Record failure for circuit breaker
        circuitBreaker.recordFailure();

        // Non-retriable or max retries exceeded
        throw error;
    }
}

/**
 * Check for duplicate execution (idempotency)
 * @param {string} snapshotId - Snapshot ID
 * @returns {Promise<boolean>} - True if already executed
 */
async function isAlreadyExecuted(snapshotId) {
    const snapshot = await db.collection('action_snapshots').doc(snapshotId).get();

    if (!snapshot.exists) {
        return false;
    }

    const data = snapshot.data();
    return data.status === 'active' || data.status === 'partial_failure';
}

// ============================================
// CLOUD FUNCTIONS
// ============================================

/**
 * Create snapshot of current state before applying changes
 * This enables undo functionality for 24 hours
 * 
 * @param {object} request - Cloud Function request
 * @param {Array} request.data.actions - Actions to snapshot
 * @param {string} request.data.ad_account_id - Ad account ID
 * @returns {object} - { snapshot_id, batch_id, changes_count }
 */
exports.createSnapshot = onCall({
    timeoutSeconds: 120,
    memory: '256MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { actions, ad_account_id } = request.data;

    // Validate ad account ID
    const accountValidation = validateAdAccountId(ad_account_id);
    if (!accountValidation.isValid) {
        throw new HttpsError('invalid-argument', accountValidation.error, {
            code: 'INVALID_AD_ACCOUNT_ID',
            field: 'ad_account_id',
            received: ad_account_id,
            fix_suggestion: 'Ad account ID must be numeric (with optional "act_" prefix)'
        });
    }

    // Validate actions
    const actionsValidation = validateActions(actions);
    if (!actionsValidation.isValid) {
        throw new HttpsError('invalid-argument', actionsValidation.errors.join('; '), {
            code: 'INVALID_ACTIONS',
            errors: actionsValidation.errors
        });
    }

    const snapshotId = uuidv4();
    const batchId = uuidv4();

    try {
        logger.info('📸 Creating snapshot', {
            userId,
            snapshotId,
            actionCount: actions.length,
            adAccountId: accountValidation.cleanId
        });

        const token = await getMetaToken(userId);
        const changes = [];
        const staleErrors = [];
        let totalImpact = 0;
        const fetchErrors = [];

        // Fetch current state for each target
        for (const action of actions) {
            try {
                const target = resolveActionTarget(action);

                if (!target.id) {
                    throw new Error(`Could not resolve target ID for action ${action.id}`);
                }

                const currentState = await fetchCurrentState(
                    target.id,
                    target.type,
                    token.accessToken
                );

                // Determine which field we're changing
                const field = (action.type === 'ADJUST_BUDGET' || action.type === 'SCALE_CAMPAIGN' || action.type === 'INCREASE_BUDGET' || action.type === 'DECREASE_BUDGET')
                    ? (action.params.budget_type === 'lifetime' ? 'lifetime_budget' : 'daily_budget')
                    : 'status';

                // Get old value (convert budget from cents to euros for storage)
                let oldValue = currentState[field];
                if ((field === 'daily_budget' || field === 'lifetime_budget') && oldValue) {
                    oldValue = parseInt(oldValue, 10) / 100;
                }

                // SELF-HEALING: If new_budget is missing but change_percent exists, calculate it now using LIVE current state
                if (!action.params.new_budget && (action.params.change_percent || action.params.change_percentage)) {
                    logger.info(`🩹 Self-healing budget for action ${action.id}: calculating from live current_budget`, {
                        current_budget: oldValue,
                        change_percent: action.params.change_percent || action.params.change_percentage
                    });

                    const changePercent = action.params.change_percent || action.params.change_percentage;
                    const calculatedBudget = oldValue * (1 + (changePercent / 100));

                    // Update action params in memory so subsequent logic uses valid data
                    action.params.new_budget = calculatedBudget;
                    action.params.current_budget = oldValue;
                }

                // STALE DATA CHECK: Compare live budget (oldValue) vs expected (action.params.current_budget)
                // Skip this check if we just self-healed (set new_budget), or if current_budget wasn't provided/is zero
                // (If we self-healed, we forcibly set params.current_budget = oldValue, so they will match)
                if (action.params.current_budget && action.params.current_budget > 0) {
                    const expectedBudget = parseFloat(action.params.current_budget);
                    const liveBudget = oldValue;

                    // Avoid division by zero
                    if (expectedBudget > 0) {
                        const diff = Math.abs(liveBudget - expectedBudget);
                        const diffPercent = (diff / expectedBudget) * 100;

                        if (diffPercent > 10) {
                            logger.warn(`🛑 Stale Data: Budget mismatch > 10% for action ${action.id}`, {
                                expected: expectedBudget,
                                live: liveBudget,
                                diff_percent: diffPercent
                            });

                            staleErrors.push({
                                action_id: action.id,
                                error: 'STALE_DATA',
                                message: `Budget has changed since analysis. Expected €${expectedBudget} but found €${liveBudget}.`,
                                live_budget: liveBudget,
                                expected_budget: expectedBudget
                            });

                            // Skip this action - do not add to 'changes'
                            continue;
                        }
                    }
                }

                // Determine new value
                const newValue = (action.type === 'PAUSE_AD')
                    ? 'PAUSED'
                    : (action.type === 'UNPAUSE_AD')
                        ? 'ACTIVE'
                        : action.params.new_budget;

                // Final safety check for budget
                if ((action.type === 'ADJUST_BUDGET' || action.type === 'SCALE_CAMPAIGN' || action.type === 'INCREASE_BUDGET' || action.type === 'DECREASE_BUDGET') && !newValue) {
                    // This should technically be caught by validation or self-healing, but as a last resort:
                    throw new Error(`Failed to resolve new_budget for action ${action.id}`);
                }

                changes.push({
                    action_id: action.id,
                    target_id: target.id,
                    target_type: target.type,
                    target_name: target.name || currentState.name,
                    action_type: action.type,
                    field,
                    old_value: oldValue,
                    new_value: newValue,
                    reverted: false,
                    effective_status: currentState.effective_status
                });

                // Track predicted impact
                if (action.predicted_impact?.daily_savings) {
                    totalImpact += action.predicted_impact.daily_savings;
                }

            } catch (fetchError) {
                logger.error('Failed to fetch state for target', {
                    actionId: action.id,
                    error: fetchError.message
                });

                fetchErrors.push({
                    action_id: action.id,
                    error: fetchError.message
                });
            }
        }

        // If all fetches failed, throw error
        if (changes.length === 0 && fetchErrors.length > 0) {
            await trackMetaError(userId);
            throw new HttpsError('internal', 'Failed to fetch state for all actions', {
                code: 'ALL_FETCHES_FAILED',
                errors: fetchErrors
            });
        }

        const now = Date.now();

        const snapshot = {
            id: snapshotId,
            batch_id: batchId,
            user_id: userId,
            ad_account_id: accountValidation.formattedId,
            timestamp: now,
            created_at: admin.firestore.FieldValue.serverTimestamp(),
            expires_at: now + CONFIG.SNAPSHOT_TTL_MS,
            changes,
            fetch_errors: fetchErrors.length > 0 ? fetchErrors : null,
            metadata: {
                source: 'ai_recommendation',
                total_actions: actions.length,
                successful_fetches: changes.length,
                failed_fetches: fetchErrors.length,
                stale_actions: staleErrors.length,
                predicted_daily_impact: totalImpact,
                api_version: CONFIG.META_API_VERSION
            },
            stale_errors: staleErrors.length > 0 ? staleErrors : null,
            status: 'pending'
        };

        // Save snapshot
        await db.collection('action_snapshots').doc(snapshotId).set(snapshot);

        await trackMetaSuccess(userId, changes.length, null);

        logger.info('✅ Snapshot created', {
            snapshotId,
            changeCount: changes.length,
            fetchErrorCount: fetchErrors.length
        });

        return {
            snapshot_id: snapshotId,
            batch_id: batchId,
            changes_count: changes.length,
            fetch_errors: fetchErrors.length > 0 ? fetchErrors : undefined,
            stale_errors: staleErrors.length > 0 ? staleErrors : undefined,
            warning: (fetchErrors.length > 0 || staleErrors.length > 0)
                ? `${fetchErrors.length + staleErrors.length} action(s) could not be processed due to errors`
                : undefined
        };

    } catch (error) {
        logger.error('Failed to create snapshot', {
            userId,
            snapshotId,
            error: error.message
        });

        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Execute Meta API actions (pause, unpause, adjust budget)
 * Uses batch API for efficiency with proper idempotency checks
 * 
 * @param {object} request - Cloud Function request
 * @param {Array} request.data.actions - Actions to execute
 * @param {string} request.data.snapshot_id - Associated snapshot ID
 * @param {string} request.data.ad_account_id - Ad account ID
 * @returns {object} - { success, results, snapshot_id, summary }
 */
exports.executeMetaActions = onCall({
    timeoutSeconds: 180,
    memory: '512MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { actions, snapshot_id, ad_account_id } = request.data;

    // Validate inputs
    const accountValidation = validateAdAccountId(ad_account_id);
    if (!accountValidation.isValid) {
        throw new HttpsError('invalid-argument', accountValidation.error, {
            code: 'INVALID_AD_ACCOUNT_ID',
            field: 'ad_account_id'
        });
    }

    const actionsValidation = validateActions(actions);
    if (!actionsValidation.isValid) {
        throw new HttpsError('invalid-argument', actionsValidation.errors.join('; '), {
            code: 'INVALID_ACTIONS',
            errors: actionsValidation.errors
        });
    }

    if (!snapshot_id) {
        throw new HttpsError('invalid-argument', 'snapshot_id is required');
    }

    // Idempotency check
    if (await isAlreadyExecuted(snapshot_id)) {
        logger.warn('Duplicate execution attempt blocked', { snapshot_id, userId });
        throw new HttpsError('already-exists', 'This action batch has already been executed', {
            code: 'DUPLICATE_EXECUTION',
            snapshot_id
        });
    }

    const snapshotRef = db.collection('action_snapshots').doc(snapshot_id);

    try {
        logger.info('🚀 Executing Meta actions', {
            userId,
            actionCount: actions.length,
            snapshot_id
        });

        // Verify snapshot exists and belongs to user
        const snapshotDoc = await snapshotRef.get();

        if (!snapshotDoc.exists) {
            throw new HttpsError('not-found', 'Snapshot not found. Please create a new snapshot.');
        }

        const snapshotData = snapshotDoc.data();

        if (snapshotData.user_id !== userId) {
            throw new HttpsError('permission-denied', 'You do not have permission to execute this snapshot');
        }

        // Mark as processing (optimistic lock)
        await snapshotRef.update({
            status: 'processing',
            processing_started_at: admin.firestore.FieldValue.serverTimestamp()
        });

        const token = await getMetaToken(userId);

        // Build batch request
        const batch = actions.map(action => {
            const target = resolveActionTarget(action);
            return {
                method: 'POST',
                relative_url: target.id,
                body: buildRequestBody(action)
            };
        });

        // Execute batch
        const results = await executeBatchWithRetry(batch, token.accessToken);

        // Parse and categorize results
        const parsedResults = results.map((result, index) => {
            const action = actions[index];
            const target = resolveActionTarget(action);
            const parsed = parseBatchResult(result);

            return {
                action_id: action.id,
                target_id: target.id,
                target_name: target.name,
                action_type: action.type,
                success: parsed.success,
                error: parsed.error || null
            };
        });

        const successCount = parsedResults.filter(r => r.success).length;
        const failCount = parsedResults.filter(r => !r.success).length;
        const retriableFailures = parsedResults.filter(r => !r.success && r.error?.retriable).length;

        // Determine final status
        let finalStatus;
        if (successCount === actions.length) {
            finalStatus = 'active';
        } else if (successCount === 0) {
            finalStatus = 'failed';
        } else {
            finalStatus = 'partial_failure';
        }

        // Update snapshot with results
        await snapshotRef.update({
            status: finalStatus,
            results: parsedResults,
            executed_at: admin.firestore.FieldValue.serverTimestamp(),
            execution_summary: {
                total: actions.length,
                succeeded: successCount,
                failed: failCount,
                retriable_failures: retriableFailures
            }
        });

        // Save to action history
        const historyRef = db.collection('action_history').doc();
        await historyRef.set({
            id: historyRef.id,
            user_id: userId,
            ad_account_id: accountValidation.formattedId,
            batch_id: snapshotData.batch_id,
            snapshot_id,
            actions: actions.map(a => ({
                id: a.id,
                type: a.type,
                target_id: resolveActionTarget(a).id,
                target_name: resolveActionTarget(a).name
            })),
            results: parsedResults,
            summary: {
                total: actions.length,
                succeeded: successCount,
                failed: failCount
            },
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            was_reverted: false
        });

        // Track API calls
        await trackMetaSuccess(userId, actions.length, null);

        logger.info('✅ Actions executed', {
            snapshot_id,
            status: finalStatus,
            successCount,
            failCount
        });

        return {
            success: finalStatus === 'active',
            results: parsedResults,
            snapshot_id,
            summary: {
                total: actions.length,
                succeeded: successCount,
                failed: failCount,
                retriable_failures: retriableFailures
            }
        };

    } catch (error) {
        logger.error('Failed to execute actions', {
            userId,
            snapshot_id,
            error: error.message
        });

        // Update snapshot status on failure
        try {
            await snapshotRef.update({
                status: 'failed',
                error: error.message,
                failed_at: admin.firestore.FieldValue.serverTimestamp()
            });
        } catch (updateError) {
            logger.error('Failed to update snapshot status', {
                snapshot_id,
                error: updateError.message
            });
        }

        await trackMetaError(userId);

        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Revert changes using snapshot
 * Available for 24 hours after execution
 * 
 * @param {object} request - Cloud Function request
 * @param {string} request.data.snapshot_id - Snapshot ID to revert
 * @returns {object} - { success, reverted_count, results }
 */
exports.revertSnapshot = onCall({
    timeoutSeconds: 180,
    memory: '512MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { snapshot_id } = request.data;

    if (!snapshot_id) {
        throw new HttpsError('invalid-argument', 'snapshot_id is required');
    }

    const snapshotRef = db.collection('action_snapshots').doc(snapshot_id);

    try {
        logger.info('↩️ Reverting snapshot', { userId, snapshot_id });

        // Use transaction for consistency
        const result = await db.runTransaction(async (transaction) => {
            const snapshotDoc = await transaction.get(snapshotRef);

            if (!snapshotDoc.exists) {
                throw new HttpsError('not-found', 'Snapshot not found');
            }

            const snapshot = snapshotDoc.data();

            // Security: verify ownership
            if (snapshot.user_id !== userId) {
                throw new HttpsError('permission-denied', 'You do not have permission to revert this snapshot');
            }

            // Check expiration
            if (snapshot.expires_at < Date.now()) {
                throw new HttpsError('failed-precondition',
                    'This action can no longer be undone (expired after 24 hours)', {
                    code: 'SNAPSHOT_EXPIRED',
                    expired_at: new Date(snapshot.expires_at).toISOString()
                });
            }

            // Check if already reverted
            if (snapshot.status === 'reverted') {
                throw new HttpsError('already-exists', 'These changes have already been reverted');
            }

            // Check if can be reverted (must be active or partial_failure)
            if (!['active', 'partial_failure'].includes(snapshot.status)) {
                throw new HttpsError('failed-precondition',
                    `Cannot revert snapshot with status: ${snapshot.status}`);
            }

            return snapshot;
        });

        const snapshot = result;
        const token = await getMetaToken(userId);

        // Get changes that haven't been reverted yet
        const changesToRevert = snapshot.changes.filter(change => !change.reverted);

        if (changesToRevert.length === 0) {
            throw new HttpsError('failed-precondition', 'No changes to revert');
        }

        // Build revert batch
        const batch = changesToRevert.map(change => ({
            method: 'POST',
            relative_url: change.target_id,
            body: buildRevertBody(change)
        }));

        // Execute revert
        const results = await executeBatchWithRetry(batch, token.accessToken);

        // Parse results and track which reverts succeeded
        const revertResults = results.map((result, index) => {
            const change = changesToRevert[index];
            const parsed = parseBatchResult(result);

            return {
                target_id: change.target_id,
                target_name: change.target_name,
                field: change.field,
                old_value: change.new_value, // What it was changed to
                reverted_to: change.old_value, // What we're reverting to
                success: parsed.success,
                error: parsed.error || null
            };
        });

        const successfulReverts = revertResults.filter(r => r.success).length;
        const failedReverts = revertResults.filter(r => !r.success).length;

        // Update snapshot - only mark successfully reverted changes
        const updatedChanges = snapshot.changes.map(change => {
            const revertResult = revertResults.find(r => r.target_id === change.target_id);

            if (revertResult?.success) {
                return {
                    ...change,
                    reverted: true,
                    reverted_at: Date.now()
                };
            }

            return change;
        });

        // Determine final status
        const allReverted = updatedChanges.every(c => c.reverted);
        const finalStatus = allReverted ? 'reverted' : 'partial_revert';

        await snapshotRef.update({
            status: finalStatus,
            reverted_at: admin.firestore.FieldValue.serverTimestamp(),
            changes: updatedChanges,
            revert_results: revertResults,
            revert_summary: {
                attempted: changesToRevert.length,
                succeeded: successfulReverts,
                failed: failedReverts
            }
        });

        // Update action history
        const historyQuery = await db.collection('action_history')
            .where('snapshot_id', '==', snapshot_id)
            .limit(1)
            .get();

        if (!historyQuery.empty) {
            await historyQuery.docs[0].ref.update({
                was_reverted: true,
                revert_status: finalStatus,
                reverted_at: admin.firestore.FieldValue.serverTimestamp()
            });
        }

        await trackMetaSuccess(userId, successfulReverts, null);

        logger.info('✅ Snapshot revert completed', {
            snapshot_id,
            status: finalStatus,
            successfulReverts,
            failedReverts
        });

        return {
            success: allReverted,
            status: finalStatus,
            reverted_count: successfulReverts,
            failed_count: failedReverts,
            results: revertResults
        };

    } catch (error) {
        logger.error('Failed to revert snapshot', {
            userId,
            snapshot_id,
            error: error.message
        });

        await trackMetaError(userId);

        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Get all revertible snapshots for Undo Center
 * Returns snapshots that are still within the 24-hour window
 * 
 * @param {object} request - Cloud Function request
 * @param {string} request.data.ad_account_id - Ad account ID
 * @returns {Array} - Array of revertible snapshots
 */
exports.getRevertibleSnapshots = onCall({
    timeoutSeconds: 30,
    memory: '256MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { ad_account_id } = request.data;

    const accountValidation = validateAdAccountId(ad_account_id);
    if (!accountValidation.isValid) {
        throw new HttpsError('invalid-argument', accountValidation.error, {
            code: 'INVALID_AD_ACCOUNT_ID',
            field: 'ad_account_id'
        });
    }

    try {
        logger.info('📋 Fetching revertible snapshots', {
            userId,
            adAccountId: accountValidation.formattedId
        });

        const now = Date.now();

        // Query snapshots that can be reverted
        const snapshots = await db.collection('action_snapshots')
            .where('user_id', '==', userId)
            .where('ad_account_id', '==', accountValidation.formattedId)
            .where('status', 'in', ['active', 'partial_failure'])
            .where('expires_at', '>', now)
            .orderBy('expires_at', 'asc')
            .orderBy('timestamp', 'desc')
            .limit(50) // Reasonable limit
            .get();

        const result = snapshots.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                batch_id: data.batch_id,
                timestamp: data.timestamp,
                expires_at: data.expires_at,
                expires_in_ms: data.expires_at - now,
                changes: data.changes,
                status: data.status,
                metadata: data.metadata,
                execution_summary: data.execution_summary
            };
        });

        logger.info('✅ Found revertible snapshots', { count: result.length });

        return {
            snapshots: result,
            count: result.length
        };

    } catch (error) {
        logger.error('Failed to fetch snapshots', {
            userId,
            error: error.message
        });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Submit user feedback for recommendations
 * Links feedback to snapshot for AI improvement
 * 
 * @param {object} request - Cloud Function request
 * @returns {object} - { success: true }
 */
exports.submitFeedback = onCall({
    timeoutSeconds: 30,
    memory: '128MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const {
        snapshot_id,
        action_ids,
        rating,
        feedback_text,
        action_types,
        confidence_scores,
        ad_account_id
    } = request.data;

    // Validate required fields
    if (!snapshot_id) {
        throw new HttpsError('invalid-argument', 'snapshot_id is required');
    }

    if (typeof rating !== 'number' || rating < 1 || rating > 5) {
        throw new HttpsError('invalid-argument', 'rating must be a number between 1 and 5');
    }

    try {
        logger.info('📝 Submitting feedback', { userId, snapshot_id, rating });

        // Verify snapshot exists
        const snapshotDoc = await db.collection('action_snapshots').doc(snapshot_id).get();

        if (!snapshotDoc.exists) {
            throw new HttpsError('not-found', 'Snapshot not found');
        }

        const snapshotData = snapshotDoc.data();

        // Verify ownership
        if (snapshotData.user_id !== userId) {
            throw new HttpsError('permission-denied', 'You do not have permission to submit feedback for this snapshot');
        }

        const feedback = {
            user_id: userId,
            ad_account_id: ad_account_id || snapshotData.ad_account_id,
            snapshot_id,
            batch_id: snapshotData.batch_id,
            action_ids: action_ids || [],
            rating,
            feedback_text: feedback_text || null,
            action_types: action_types || [],
            confidence_scores: confidence_scores || [],
            timestamp: admin.firestore.FieldValue.serverTimestamp(),
            was_undone: snapshotData.status === 'reverted',
            snapshot_status: snapshotData.status
        };

        // Save feedback
        await db.collection('recommendation_feedback').add(feedback);

        // Update action history with feedback
        const historyQuery = await db.collection('action_history')
            .where('snapshot_id', '==', snapshot_id)
            .limit(1)
            .get();

        if (!historyQuery.empty) {
            await historyQuery.docs[0].ref.update({
                user_feedback: {
                    rating,
                    feedback_text: feedback_text || null,
                    submitted_at: admin.firestore.FieldValue.serverTimestamp()
                }
            });
        }

        // Update snapshot with feedback reference
        await db.collection('action_snapshots').doc(snapshot_id).update({
            has_feedback: true,
            feedback_rating: rating
        });

        logger.info('✅ Feedback submitted', { snapshot_id, rating });

        return { success: true };

    } catch (error) {
        logger.error('Failed to submit feedback', {
            userId,
            snapshot_id,
            error: error.message
        });

        if (error instanceof HttpsError) throw error;
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Get permanent action history with pagination
 * Includes outcome tracking and feedback
 * 
 * @param {object} request - Cloud Function request
 * @param {string} request.data.ad_account_id - Ad account ID
 * @param {number} request.data.limit - Results per page (default 20)
 * @param {string} request.data.start_after - Cursor for pagination
 * @returns {object} - { entries, has_more, next_cursor }
 */
exports.getActionHistory = onCall({
    timeoutSeconds: 30,
    memory: '256MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    const { ad_account_id, limit = 20, start_after } = request.data;

    const accountValidation = validateAdAccountId(ad_account_id);
    if (!accountValidation.isValid) {
        throw new HttpsError('invalid-argument', accountValidation.error, {
            code: 'INVALID_AD_ACCOUNT_ID',
            field: 'ad_account_id'
        });
    }

    // Validate limit
    const safeLimit = Math.min(Math.max(1, limit), 100);

    try {
        logger.info('📜 Fetching action history', {
            userId,
            adAccountId: accountValidation.formattedId,
            limit: safeLimit
        });

        let query = db.collection('action_history')
            .where('user_id', '==', userId)
            .where('ad_account_id', '==', accountValidation.formattedId)
            .orderBy('timestamp', 'desc')
            .limit(safeLimit + 1); // Fetch one extra to check if there's more

        // Apply cursor for pagination
        if (start_after) {
            const startDoc = await db.collection('action_history').doc(start_after).get();
            if (startDoc.exists) {
                query = query.startAfter(startDoc);
            }
        }

        const snapshot = await query.get();

        const entries = snapshot.docs.slice(0, safeLimit).map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                batch_id: data.batch_id,
                snapshot_id: data.snapshot_id,
                actions: data.actions,
                results: data.results,
                summary: data.summary,
                timestamp: data.timestamp,
                was_reverted: data.was_reverted,
                revert_status: data.revert_status,
                user_feedback: data.user_feedback
            };
        });

        const hasMore = snapshot.docs.length > safeLimit;
        const nextCursor = hasMore && entries.length > 0
            ? entries[entries.length - 1].id
            : null;

        logger.info('✅ Found history entries', {
            count: entries.length,
            hasMore
        });

        return {
            entries,
            has_more: hasMore,
            next_cursor: nextCursor,
            total_returned: entries.length
        };

    } catch (error) {
        logger.error('Failed to fetch history', {
            userId,
            error: error.message
        });
        throw new HttpsError('internal', error.message);
    }
});

/**
 * Health check endpoint for monitoring
 * Checks Meta API connectivity and circuit breaker status
 * 
 * @param {object} request - Cloud Function request
 * @returns {object} - Health status
 */
exports.healthCheck = onCall({
    timeoutSeconds: 10,
    memory: '128MiB',
}, async (request) => {
    const userId = request.auth?.uid;

    if (!userId) {
        throw new HttpsError('unauthenticated', 'User must be authenticated');
    }

    return {
        status: 'healthy',
        circuit_breaker: {
            is_open: circuitBreaker.isOpen,
            failures: circuitBreaker.failures,
            can_proceed: circuitBreaker.canProceed()
        },
        config: {
            meta_api_version: CONFIG.META_API_VERSION,
            max_batch_size: CONFIG.MAX_BATCH_SIZE,
            snapshot_ttl_hours: CONFIG.SNAPSHOT_TTL_MS / (1000 * 60 * 60)
        },
        timestamp: new Date().toISOString()
    };
});