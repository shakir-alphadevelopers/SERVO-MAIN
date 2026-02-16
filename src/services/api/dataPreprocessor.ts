/**
 * Data Preprocessor for AI Analysis
 * 
 * Smart logic to prepare data before sending to Gemini:
 * - If rows < 500: send all data as-is
 * - If rows >= 500: aggregate + detect anomalies + extract trends
 * 
 * This prevents Gemini token limit issues while preserving analytical value.
 */

export interface PreprocessedData {
    /** Data to send to AI (aggregated if needed) */
    rows: any[];
    /** Metadata about preprocessing */
    meta: {
        originalRowCount: number;
        processedRowCount: number;
        wasAggregated: boolean;
        dateRange: { start: string; end: string };
        totalSpend: number;
        totalConversions: number;
        dimensionsIncluded: string[];
        /** 
         * IMPORTANT FOR AI: When true, this data represents ONE dimension view
         * of the same campaign. All dimensions share identical totals.
         * AI should NOT sum totals across dimensions - they represent the same data
         * viewed through different lenses (age, gender, platform, etc.)
         */
        isSameCampaignDimensionalView: boolean;
        /** Which dimension this data represents */
        dimensionType: string;
        /** Human-readable note for AI context */
        aiContextNote: string;
    };
    /** Detected anomalies (significant deviations) */
    anomalies: AnomalyRecord[];
    /** Identified trends */
    trends: TrendRecord[];
    /** Aggregated summaries by dimension */
    dimensionSummaries: Record<string, DimensionSummary[]>;
}

export interface AnomalyRecord {
    date: string;
    dimension: string;
    segment: string;
    metric: string;
    value: number;
    average: number;
    deviationPercent: number;
    type: 'spike' | 'drop';
}

export interface TrendRecord {
    dimension: string;
    segment: string;
    metric: string;
    direction: 'increasing' | 'decreasing' | 'stable';
    changePercent: number;
    period: string;
}

export interface DimensionSummary {
    segment: string;
    spend: number;
    impressions: number;
    clicks: number;
    conversions: number;
    revenue: number;
    ctr: number;
    cpc: number;
    cpa: number;
    roas: number;
    spendShare: number;
}

// Threshold for when to aggregate
const ROW_THRESHOLD = 500;

// Anomaly detection threshold (deviation from mean)
const ANOMALY_THRESHOLD = 2.0; // 2x standard deviation

/**
 * Main preprocessing function
 * Decides whether to aggregate based on row count
 * 
 * @param rawData - Raw data rows
 * @param dimensionKey - Which dimension this data represents (e.g., 'DIM_AGE', 'DIM_TIME')
 * @param isSameCampaign - If true, indicates this is one view of the same campaign data
 */
export function preprocessForAI(
    rawData: any[],
    dimensionKey?: string,
    isSameCampaign: boolean = true
): PreprocessedData {
    const originalRowCount = rawData.length;

    // Extract date range
    const dates = rawData
        .map(r => r['Date Start'] || r['date_start'])
        .filter(Boolean)
        .sort();

    const dateRange = {
        start: dates[0] || 'unknown',
        end: dates[dates.length - 1] || 'unknown'
    };

    // Calculate totals
    const totalSpend = sumField(rawData, ['Amount Spent (EUR)', 'Spend', 'spend']);
    const totalConversions = sumField(rawData, ['Purchases', 'Leads', 'conversions', 'Result indicator']);

    // Detect dimension type from data
    const detectedDimension = dimensionKey || detectDimensionFromData(rawData);

    // Build AI context note
    const aiContextNote = isSameCampaign
        ? `This is the ${detectedDimension} breakdown of campaign data. Total spend (€${totalSpend.toFixed(2)}) and conversions (${totalConversions}) are the SAME across all dimension views - do NOT sum them across dimensions.`
        : `Independent dataset with ${originalRowCount} rows.`;

    // If under threshold, return as-is with basic metadata
    if (originalRowCount < ROW_THRESHOLD) {
        return {
            rows: rawData,
            meta: {
                originalRowCount,
                processedRowCount: originalRowCount,
                wasAggregated: false,
                dateRange,
                totalSpend,
                totalConversions,
                dimensionsIncluded: dimensionKey ? [dimensionKey] : detectDimensions(rawData),
                isSameCampaignDimensionalView: isSameCampaign,
                dimensionType: detectedDimension,
                aiContextNote
            },
            anomalies: detectAnomalies(rawData),
            trends: detectTrends(rawData),
            dimensionSummaries: {}
        };
    }

    // Over threshold - aggregate intelligently
    console.log(`📊 Preprocessing: ${originalRowCount} rows → aggregating for AI`);

    const anomalies = detectAnomalies(rawData);
    const trends = detectTrends(rawData);
    const dimensionSummaries = aggregateByDimensions(rawData);

    // Build smart summary for AI
    const aggregatedRows = buildSmartSummary(rawData, anomalies, trends, dimensionSummaries);

    return {
        rows: aggregatedRows,
        meta: {
            originalRowCount,
            processedRowCount: aggregatedRows.length,
            wasAggregated: true,
            dateRange,
            totalSpend,
            totalConversions,
            dimensionsIncluded: Object.keys(dimensionSummaries),
            isSameCampaignDimensionalView: isSameCampaign,
            dimensionType: detectedDimension,
            aiContextNote
        },
        anomalies,
        trends,
        dimensionSummaries
    };
}

/**
 * Detect anomalies in the data (values far from mean)
 */
function detectAnomalies(data: any[]): AnomalyRecord[] {
    const anomalies: AnomalyRecord[] = [];

    // Group by date
    const byDate = groupBy(data, r => r['Date Start'] || r['date_start'] || 'unknown');

    // Metrics to check for anomalies
    const metricsToCheck = [
        { field: ['Amount Spent (EUR)', 'Spend'], name: 'Spend' },
        { field: ['CPC (all) (EUR)', 'cpc'], name: 'CPC' },
        { field: ['CTR (all)', 'ctr'], name: 'CTR' },
        { field: ['Cost per purchase (EUR)', 'cpa'], name: 'CPA' },
        { field: ['Purchase ROAS (return on ad spend)', 'roas'], name: 'ROAS' }
    ];

    for (const metric of metricsToCheck) {
        const values = data.map(r => getFieldValue(r, metric.field)).filter(v => v > 0);
        if (values.length < 5) continue;

        const mean = values.reduce((a, b) => a + b, 0) / values.length;
        const stdDev = Math.sqrt(
            values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
        );

        if (stdDev === 0) continue;

        // Check each data point
        for (const row of data) {
            const value = getFieldValue(row, metric.field);
            if (value === 0) continue;

            const deviation = (value - mean) / stdDev;

            if (Math.abs(deviation) > ANOMALY_THRESHOLD) {
                const deviationPercent = ((value - mean) / mean) * 100;

                anomalies.push({
                    date: row['Date Start'] || row['date_start'] || 'unknown',
                    dimension: detectRowDimension(row),
                    segment: detectRowSegment(row),
                    metric: metric.name,
                    value: Math.round(value * 100) / 100,
                    average: Math.round(mean * 100) / 100,
                    deviationPercent: Math.round(deviationPercent),
                    type: deviation > 0 ? 'spike' : 'drop'
                });
            }
        }
    }

    // Sort by absolute deviation and take top 20
    return anomalies
        .sort((a, b) => Math.abs(b.deviationPercent) - Math.abs(a.deviationPercent))
        .slice(0, 20);
}

/**
 * Detect trends in the data
 */
function detectTrends(data: any[]): TrendRecord[] {
    const trends: TrendRecord[] = [];

    // Group by date and sort
    const byDate = groupBy(data, r => r['Date Start'] || r['date_start'] || 'unknown');
    const sortedDates = Object.keys(byDate).sort();

    if (sortedDates.length < 7) return trends; // Need at least a week

    // Compare first half vs second half
    const midpoint = Math.floor(sortedDates.length / 2);
    const firstHalfDates = sortedDates.slice(0, midpoint);
    const secondHalfDates = sortedDates.slice(midpoint);

    const firstHalfData = firstHalfDates.flatMap(d => byDate[d]);
    const secondHalfData = secondHalfDates.flatMap(d => byDate[d]);

    // Check key metrics
    const metricsToCheck = [
        { field: ['Amount Spent (EUR)', 'Spend'], name: 'Spend' },
        { field: ['CTR (all)', 'ctr'], name: 'CTR' },
        { field: ['Purchase ROAS (return on ad spend)', 'roas'], name: 'ROAS' },
        { field: ['Purchases', 'conversions'], name: 'Conversions' }
    ];

    // Check by dimension segments
    const dimensions = detectDimensions(data);

    for (const dim of dimensions) {
        const segmentField = getDimensionSegmentField(dim);
        if (!segmentField) continue;

        const segments = [...new Set(data.map(r => r[segmentField]).filter(Boolean))];

        for (const segment of segments.slice(0, 5)) { // Top 5 segments per dimension
            const firstHalfSegment = firstHalfData.filter(r => r[segmentField] === segment);
            const secondHalfSegment = secondHalfData.filter(r => r[segmentField] === segment);

            if (firstHalfSegment.length < 3 || secondHalfSegment.length < 3) continue;

            for (const metric of metricsToCheck) {
                const firstAvg = avgField(firstHalfSegment, metric.field);
                const secondAvg = avgField(secondHalfSegment, metric.field);

                if (firstAvg === 0) continue;

                const changePercent = ((secondAvg - firstAvg) / firstAvg) * 100;

                // Only report significant changes (>15%)
                if (Math.abs(changePercent) > 15) {
                    trends.push({
                        dimension: dim,
                        segment: String(segment),
                        metric: metric.name,
                        direction: changePercent > 0 ? 'increasing' : 'decreasing',
                        changePercent: Math.round(changePercent),
                        period: `${firstHalfDates[0]} to ${secondHalfDates[secondHalfDates.length - 1]}`
                    });
                }
            }
        }
    }

    // Sort by absolute change and take top 15
    return trends
        .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
        .slice(0, 15);
}

/**
 * Aggregate data by detected dimensions
 */
function aggregateByDimensions(data: any[]): Record<string, DimensionSummary[]> {
    const result: Record<string, DimensionSummary[]> = {};
    const totalSpend = sumField(data, ['Amount Spent (EUR)', 'Spend']);

    // Detect and aggregate each dimension
    const dimensionFields: Record<string, string> = {
        'age': 'age',
        'gender': 'gender',
        'publisher_platform': 'publisher_platform',
        'platform_position': 'platform_position',
        'impression_device': 'impression_device',
        'country': 'country',
        'dma': 'dma'
    };

    for (const [dimName, field] of Object.entries(dimensionFields)) {
        const segments = [...new Set(data.map(r => r[field]).filter(Boolean))];
        if (segments.length === 0) continue;

        result[dimName] = segments.map(segment => {
            const segmentData = data.filter(r => r[field] === segment);
            const spend = sumField(segmentData, ['Amount Spent (EUR)', 'Spend']);
            const impressions = sumField(segmentData, ['Impressions', 'impressions']);
            const clicks = sumField(segmentData, ['Clicks (all)', 'clicks']);
            const conversions = sumField(segmentData, ['Purchases', 'Leads', 'conversions']);
            const revenue = sumField(segmentData, ['Purchases conversion value', 'Revenue', 'revenue']);

            return {
                segment: String(segment),
                spend,
                impressions,
                clicks,
                conversions,
                revenue,
                ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
                cpc: clicks > 0 ? spend / clicks : 0,
                cpa: conversions > 0 ? spend / conversions : 0,
                roas: spend > 0 ? revenue / spend : 0,
                spendShare: totalSpend > 0 ? (spend / totalSpend) * 100 : 0
            };
        }).sort((a, b) => b.spend - a.spend);
    }

    return result;
}

/**
 * Build smart summary for AI (max ~200 rows)
 */
function buildSmartSummary(
    rawData: any[],
    anomalies: AnomalyRecord[],
    trends: TrendRecord[],
    dimensionSummaries: Record<string, DimensionSummary[]>
): any[] {
    const summary: any[] = [];

    // 1. Add weekly aggregates (~10-15 rows)
    const weeklyData = aggregateByWeek(rawData);
    weeklyData.forEach(week => {
        summary.push({
            _type: 'weekly_summary',
            week: week.week,
            spend: week.spend,
            impressions: week.impressions,
            clicks: week.clicks,
            conversions: week.conversions,
            revenue: week.revenue,
            ctr: week.ctr,
            cpc: week.cpc,
            cpa: week.cpa,
            roas: week.roas
        });
    });

    // 2. Add dimension summaries (~50-80 rows)
    for (const [dim, segments] of Object.entries(dimensionSummaries)) {
        // Take top 10 segments per dimension
        segments.slice(0, 10).forEach(seg => {
            summary.push({
                _type: 'dimension_summary',
                dimension: dim,
                segment: seg.segment,
                spend: seg.spend,
                impressions: seg.impressions,
                clicks: seg.clicks,
                conversions: seg.conversions,
                revenue: seg.revenue,
                ctr: Math.round(seg.ctr * 100) / 100,
                cpc: Math.round(seg.cpc * 100) / 100,
                cpa: Math.round(seg.cpa * 100) / 100,
                roas: Math.round(seg.roas * 100) / 100,
                spend_share_pct: Math.round(seg.spendShare * 10) / 10
            });
        });
    }

    // 3. Add anomalies (~20 rows)
    anomalies.forEach(anomaly => {
        summary.push({
            _type: 'anomaly',
            date: anomaly.date,
            dimension: anomaly.dimension,
            segment: anomaly.segment,
            metric: anomaly.metric,
            value: anomaly.value,
            average: anomaly.average,
            deviation_pct: anomaly.deviationPercent,
            anomaly_type: anomaly.type
        });
    });

    // 4. Add trends (~15 rows)
    trends.forEach(trend => {
        summary.push({
            _type: 'trend',
            dimension: trend.dimension,
            segment: trend.segment,
            metric: trend.metric,
            direction: trend.direction,
            change_pct: trend.changePercent,
            period: trend.period
        });
    });

    return summary;
}

/**
 * Aggregate data by week
 */
function aggregateByWeek(data: any[]): any[] {
    const byWeek: Record<string, any[]> = {};

    data.forEach(row => {
        const dateStr = row['Date Start'] || row['date_start'];
        if (!dateStr) return;

        const date = new Date(dateStr);
        const weekStart = new Date(date);
        weekStart.setDate(date.getDate() - date.getDay());
        const weekKey = weekStart.toISOString().split('T')[0];

        if (!byWeek[weekKey]) byWeek[weekKey] = [];
        byWeek[weekKey].push(row);
    });

    return Object.entries(byWeek)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([week, rows]) => {
            const spend = sumField(rows, ['Amount Spent (EUR)', 'Spend']);
            const impressions = sumField(rows, ['Impressions', 'impressions']);
            const clicks = sumField(rows, ['Clicks (all)', 'clicks']);
            const conversions = sumField(rows, ['Purchases', 'Leads', 'conversions']);
            const revenue = sumField(rows, ['Purchases conversion value', 'Revenue']);

            return {
                week,
                spend,
                impressions,
                clicks,
                conversions,
                revenue,
                ctr: impressions > 0 ? (clicks / impressions) * 100 : 0,
                cpc: clicks > 0 ? spend / clicks : 0,
                cpa: conversions > 0 ? spend / conversions : 0,
                roas: spend > 0 ? revenue / spend : 0
            };
        });
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function sumField(data: any[], fieldNames: string[]): number {
    return data.reduce((sum, row) => {
        const val = getFieldValue(row, fieldNames);
        return sum + (typeof val === 'number' ? val : parseFloat(val) || 0);
    }, 0);
}

function avgField(data: any[], fieldNames: string[]): number {
    if (data.length === 0) return 0;
    return sumField(data, fieldNames) / data.length;
}

function getFieldValue(row: any, fieldNames: string[]): number {
    for (const field of fieldNames) {
        if (row[field] !== undefined && row[field] !== null) {
            const val = row[field];
            return typeof val === 'number' ? val : parseFloat(val) || 0;
        }
    }
    return 0;
}

function groupBy<T>(array: T[], keyFn: (item: T) => string): Record<string, T[]> {
    return array.reduce((result, item) => {
        const key = keyFn(item);
        if (!result[key]) result[key] = [];
        result[key].push(item);
        return result;
    }, {} as Record<string, T[]>);
}

function detectDimensions(data: any[]): string[] {
    const dimensions: string[] = [];
    const sample = data[0] || {};

    if (sample.age) dimensions.push('age');
    if (sample.gender) dimensions.push('gender');
    if (sample.publisher_platform) dimensions.push('platform');
    if (sample.platform_position) dimensions.push('placement');
    if (sample.impression_device) dimensions.push('device');
    if (sample.country) dimensions.push('country');
    if (sample.dma) dimensions.push('dma');

    return dimensions;
}

function detectRowDimension(row: any): string {
    if (row.age) return 'age';
    if (row.gender) return 'gender';
    if (row.publisher_platform) return 'platform';
    if (row.impression_device) return 'device';
    if (row.country) return 'country';
    return 'time';
}

function detectRowSegment(row: any): string {
    return row.age || row.gender || row.publisher_platform ||
        row.impression_device || row.country || row['Campaign Name'] || 'all';
}

function getDimensionSegmentField(dimension: string): string | null {
    const mapping: Record<string, string> = {
        'age': 'age',
        'gender': 'gender',
        'platform': 'publisher_platform',
        'placement': 'platform_position',
        'device': 'impression_device',
        'country': 'country',
        'dma': 'dma'
    };
    return mapping[dimension] || null;
}

/**
 * Detect dimension type from data structure
 */
function detectDimensionFromData(data: any[]): string {
    if (data.length === 0) return 'unknown';
    const sample = data[0];

    // Check for specific dimension fields
    if (sample.age && sample.gender) return 'DIM_AGE_GENDER';
    if (sample.age) return 'DIM_AGE';
    if (sample.gender) return 'DIM_GENDER';
    if (sample.publisher_platform && sample.platform_position) return 'DIM_PLACEMENT';
    if (sample.publisher_platform && sample.impression_device) return 'DIM_PLATFORM_DEVICE';
    if (sample.publisher_platform) return 'DIM_PLATFORM';
    if (sample.impression_device) return 'DIM_DEVICE';
    if (sample.country) return 'DIM_COUNTRY';
    if (sample.dma) return 'DIM_AUDIENCE_SEGMENTS';
    if (sample.hourly_stats_aggregated_by_advertiser_time_zone) return 'DIM_TIME_OF_DAY';
    if (sample.ad_format_asset) return 'DIM_CREATIVE_RELATION';

    // If has date but no other dimension fields, it's time series
    if (sample['Date Start'] || sample['date_start']) return 'DIM_TIME';

    return 'unknown';
}

export function generateEntityMap(structure: any): Record<string, string> {
    if (!structure?.campaigns) return {};

    const entityMap: Record<string, string> = {};

    structure.campaigns.forEach((c: any) => {
        entityMap[c.id] = c.name;
        if (c.adsets) {
            c.adsets.forEach((as: any) => {
                entityMap[as.id] = as.name;
                if (as.ads) {
                    as.ads.forEach((a: any) => {
                        entityMap[a.id] = a.name;
                    });
                }
            });
        }
    });

    return entityMap;
}

export default preprocessForAI;