/// <reference types="vite/client" />
interface AnalyticsEvent {
    event: string;
    properties?: Record<string, any>;
    userId?: string;
    timestamp: number;
}

class Analytics {
    private static instance: Analytics;
    private userId: string | null = null;
    private sessionId: string;
    private FUNCTIONS_BASE: string;

    private constructor() {
        this.sessionId = `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
        this.FUNCTIONS_BASE = (import.meta as any).env?.VITE_FUNCTIONS_BASE_URL ||
            "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net";
    }

    static getInstance(): Analytics {
        if (!Analytics.instance) {
            Analytics.instance = new Analytics();
        }
        return Analytics.instance;
    }

    setUser(userId: string) {
        this.userId = userId;
    }

    track(event: string, properties?: Record<string, any>) {
        const data: AnalyticsEvent = {
            event,
            properties: {
                ...properties,
                sessionId: this.sessionId,
                url: window.location.href,
                userAgent: navigator.userAgent
            },
            userId: this.userId || undefined,
            timestamp: Date.now()
        };

        this.send(data);

        if (import.meta.env.DEV) {
            console.log('[Analytics]', event, properties);
        }
    }

    trackError(error: Error, context?: Record<string, any>) {
        this.track('error', {
            message: error.message,
            stack: error.stack?.substring(0, 500), // Truncate stack
            name: error.name,
            ...context
        });
    }

    trackPerformance(metric: string, duration: number, metadata?: Record<string, any>) {
        this.track('performance', {
            metric,
            duration,
            ...metadata
        });
    }

    trackFeature(feature: string, action: string, metadata?: Record<string, any>) {
        this.track('feature_usage', {
            feature,
            action,
            ...metadata
        });
    }

    private async send(data: AnalyticsEvent) {
        try {
            await fetch(`${this.FUNCTIONS_BASE}/recordAnalytics`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data),
                keepalive: true
            });
        } catch (err) {
            // Silent fail
            if (import.meta.env.DEV) {
                console.warn('Analytics send failed', err);
            }
        }
    }
}

export const analytics = Analytics.getInstance();

export function withPerformanceTracking<T>(
    metricName: string,
    fn: () => Promise<T>,
    metadata?: Record<string, any>
): Promise<T> {
    const start = performance.now();

    return fn()
        .then(result => {
            analytics.trackPerformance(metricName, performance.now() - start, metadata);
            return result;
        })
        .catch(error => {
            analytics.trackPerformance(metricName, performance.now() - start, {
                ...metadata,
                failed: true
            });
            throw error;
        });
}

// ============================================
// ACTION CENTER EVENTS
// ============================================

export const ACTION_CENTER_EVENTS = {
    // Lifecycle
    ACTION_CENTER_OPENED: 'action_center_opened',
    ACTION_CENTER_CLOSED: 'action_center_closed',

    // Onboarding
    ONBOARDING_COMPLETED: 'onboarding_completed',
    TOOLTIP_VIEWED: 'tooltip_viewed',

    // Actions
    ACTION_EXPANDED: 'action_expanded',
    ACTION_SELECTED: 'action_selected',
    ACTION_DISMISSED: 'action_dismissed',
    ACTION_APPLY_CLICKED: 'action_apply_clicked',

    // Batch operations
    BATCH_APPLY_STARTED: 'batch_apply_started',
    BATCH_APPLY_SUCCESS: 'batch_apply_success',
    BATCH_APPLY_FAILURE: 'batch_apply_failure',
    BATCH_APPLY_PARTIAL: 'batch_apply_partial',

    // Undo
    UNDO_CLICKED: 'undo_clicked',
    UNDO_SUCCESS: 'undo_success',

    // Feedback
    FEEDBACK_SUBMITTED: 'feedback_submitted',

    // History
    HISTORY_OPENED: 'history_opened',

    // Filters
    FILTER_CHANGED: 'filter_changed',
    SEARCH_USED: 'search_used'
} as const;

export type ActionCenterEventName = typeof ACTION_CENTER_EVENTS[keyof typeof ACTION_CENTER_EVENTS];

