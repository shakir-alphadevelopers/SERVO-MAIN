// backend/functions/modules/shared/telemetry.js
// Enterprise-grade observability: structured logging, tracing, and performance metrics
// Enables full request tracing and performance monitoring

const logger = require("firebase-functions/logger");
const crypto = require("crypto");

// ============================================================================
// TRACE CONTEXT - Request tracing across function calls
// ============================================================================

/**
 * Create a new trace context for a request
 * @param {Object} req - HTTP request object
 * @returns {Object} Trace context
 */
function createTraceContext(req) {
    const traceId = req.headers["x-cloud-trace-context"]?.split("/")[0]
        || req.headers["x-request-id"]
        || crypto.randomUUID();

    const spanId = crypto.randomBytes(8).toString("hex");

    return {
        traceId,
        spanId,
        parentSpanId: null,
        startTime: Date.now(),
        spans: [],
        metrics: {},
        errors: [],
    };
}

/**
 * Create a child span for sub-operations
 * @param {Object} ctx - Parent trace context
 * @param {string} operationName - Name of the operation
 * @returns {Object} Span object
 */
function startSpan(ctx, operationName) {
    const span = {
        spanId: crypto.randomBytes(8).toString("hex"),
        parentSpanId: ctx.spanId,
        operationName,
        startTime: Date.now(),
        endTime: null,
        duration: null,
        status: "running",
        attributes: {},
        events: [],
    };

    ctx.spans.push(span);
    return span;
}

/**
 * End a span and calculate duration
 * @param {Object} span - Span to end
 * @param {string} status - Final status (success, error, timeout)
 */
function endSpan(span, status = "success") {
    span.endTime = Date.now();
    span.duration = span.endTime - span.startTime;
    span.status = status;
}

/**
 * Add an attribute to a span
 * @param {Object} span - Target span
 * @param {string} key - Attribute key
 * @param {any} value - Attribute value
 */
function addSpanAttribute(span, key, value) {
    span.attributes[key] = value;
}

/**
 * Add an event to a span timeline
 * @param {Object} span - Target span
 * @param {string} name - Event name
 * @param {Object} data - Event data
 */
function addSpanEvent(span, name, data = {}) {
    span.events.push({
        name,
        timestamp: Date.now(),
        data,
    });
}

// ============================================================================
// STRUCTURED LOGGING - Consistent log format for analysis
// ============================================================================

const LOG_LEVELS = {
    DEBUG: 0,
    INFO: 1,
    WARN: 2,
    ERROR: 3,
    FATAL: 4,
};

/**
 * Create a structured log entry
 * @param {Object} ctx - Trace context
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {Object} data - Additional data
 */
function log(ctx, level, message, data = {}) {
    const entry = {
        timestamp: new Date().toISOString(),
        level,
        message,
        traceId: ctx?.traceId,
        spanId: ctx?.spanId,
        service: "adpilot-functions",
        ...data,
    };

    // Remove undefined values
    Object.keys(entry).forEach(k => entry[k] === undefined && delete entry[k]);

    switch (level) {
        case "DEBUG":
            logger.debug(entry);
            break;
        case "INFO":
            logger.info(entry);
            break;
        case "WARN":
            logger.warn(entry);
            break;
        case "ERROR":
        case "FATAL":
            logger.error(entry);
            break;
        default:
            logger.info(entry);
    }

    return entry;
}

// Convenience methods
const logDebug = (ctx, message, data) => log(ctx, "DEBUG", message, data);
const logInfo = (ctx, message, data) => log(ctx, "INFO", message, data);
const logWarn = (ctx, message, data) => log(ctx, "WARN", message, data);
const logError = (ctx, message, data) => log(ctx, "ERROR", message, data);

// ============================================================================
// PERFORMANCE METRICS - Track execution times and resource usage
// ============================================================================

/**
 * Record a metric value
 * @param {Object} ctx - Trace context
 * @param {string} name - Metric name
 * @param {number} value - Metric value
 * @param {string} unit - Unit of measurement
 */
function recordMetric(ctx, name, value, unit = "ms") {
    if (!ctx.metrics[name]) {
        ctx.metrics[name] = [];
    }
    ctx.metrics[name].push({ value, unit, timestamp: Date.now() });
}

/**
 * Measure async operation duration
 * @param {Object} ctx - Trace context
 * @param {string} operationName - Operation name
 * @param {Function} fn - Async function to measure
 * @returns {Promise<any>} Function result
 */
async function measureAsync(ctx, operationName, fn) {
    const span = startSpan(ctx, operationName);
    const start = process.hrtime.bigint();

    try {
        const result = await fn();
        const duration = Number(process.hrtime.bigint() - start) / 1_000_000; // ms

        endSpan(span, "success");
        recordMetric(ctx, `${operationName}.duration`, duration, "ms");

        addSpanAttribute(span, "duration_ms", duration);

        return result;
    } catch (error) {
        const duration = Number(process.hrtime.bigint() - start) / 1_000_000;

        endSpan(span, "error");
        recordMetric(ctx, `${operationName}.duration`, duration, "ms");
        recordMetric(ctx, `${operationName}.errors`, 1, "count");

        addSpanAttribute(span, "error", error.message);
        ctx.errors.push({
            operation: operationName,
            error: error.message,
            stack: error.stack,
            timestamp: Date.now(),
        });

        throw error;
    }
}

/**
 * Generate performance report from trace context
 * @param {Object} ctx - Trace context
 * @returns {Object} Performance report
 */
function generatePerformanceReport(ctx) {
    const totalDuration = Date.now() - ctx.startTime;

    const spanSummary = ctx.spans.map(span => ({
        operation: span.operationName,
        duration: span.duration,
        status: span.status,
        events: span.events.length,
    }));

    const metricSummary = {};
    for (const [name, values] of Object.entries(ctx.metrics)) {
        const nums = values.map(v => v.value);
        metricSummary[name] = {
            count: nums.length,
            total: nums.reduce((a, b) => a + b, 0),
            avg: nums.reduce((a, b) => a + b, 0) / nums.length,
            min: Math.min(...nums),
            max: Math.max(...nums),
            unit: values[0]?.unit,
        };
    }

    return {
        traceId: ctx.traceId,
        totalDuration,
        spanCount: ctx.spans.length,
        errorCount: ctx.errors.length,
        spans: spanSummary,
        metrics: metricSummary,
        errors: ctx.errors,
    };
}

// ============================================================================
// REQUEST LIFECYCLE TRACKING
// ============================================================================

/**
 * Middleware to attach telemetry to request
 * @param {Object} req - HTTP request
 * @returns {Object} Trace context attached to request
 */
function initializeTelemetry(req) {
    const ctx = createTraceContext(req);
    req.telemetry = ctx;

    logInfo(ctx, "request.start", {
        method: req.method,
        path: req.path || req.url,
        userAgent: req.headers["user-agent"]?.slice(0, 100),
        contentLength: req.headers["content-length"],
    });

    return ctx;
}

/**
 * Finalize telemetry and generate report
 * @param {Object} ctx - Trace context
 * @param {number} statusCode - HTTP status code
 * @returns {Object} Final performance report
 */
function finalizeTelemetry(ctx, statusCode) {
    const report = generatePerformanceReport(ctx);

    const logLevel = statusCode >= 500 ? "ERROR"
        : statusCode >= 400 ? "WARN"
            : "INFO";

    log(ctx, logLevel, "request.complete", {
        statusCode,
        duration: report.totalDuration,
        spanCount: report.spanCount,
        errorCount: report.errorCount,
        // Include top 3 slowest operations
        slowestOps: report.spans
            .filter(s => s.duration)
            .sort((a, b) => b.duration - a.duration)
            .slice(0, 3)
            .map(s => `${s.operation}:${s.duration}ms`),
    });

    return report;
}

// ============================================================================
// EXPORTS
// ============================================================================

module.exports = {
    // Trace context
    createTraceContext,
    startSpan,
    endSpan,
    addSpanAttribute,
    addSpanEvent,

    // Logging
    log,
    logDebug,
    logInfo,
    logWarn,
    logError,
    LOG_LEVELS,

    // Metrics
    recordMetric,
    measureAsync,
    generatePerformanceReport,

    // Request lifecycle
    initializeTelemetry,
    finalizeTelemetry,
};
