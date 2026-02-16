
import { DataRow, KeyMetrics, ScoreResult, ScoreExplanation, InsightObject } from '../types';

// ============================================================================
// CAMPAIGN OBJECTIVE TYPES
// Meta ODAX Framework (2024-2026)
// ============================================================================

export type CampaignObjective =
    | 'AWARENESS'      // Top Funnel: Reach, Impressions, CPM
    | 'TRAFFIC'        // Mid Funnel: Link Clicks, CPC, CTR
    | 'ENGAGEMENT'     // Mid Funnel: Video Views, ThruPlays, Engagements
    | 'LEADS'          // Bottom Funnel: Leads, Cost Per Lead
    | 'SALES'          // Bottom Funnel: Purchases, ROAS, CPA
    | 'APP_PROMOTION'  // Bottom Funnel: App Installs, CPI
    | 'UNKNOWN';

// ============================================================================
// OBJECTIVE-SPECIFIC SCORING WEIGHTS
// Awareness: Delivery & Creative most important
// Sales: Performance (ROAS/CPA) most important
// ============================================================================

const OBJECTIVE_WEIGHTS: Record<CampaignObjective, { performance: number; delivery: number; creative: number; structure: number }> = {
    AWARENESS: { performance: 0.10, delivery: 0.50, creative: 0.30, structure: 0.10 },
    TRAFFIC: { performance: 0.20, delivery: 0.40, creative: 0.30, structure: 0.10 },
    ENGAGEMENT: { performance: 0.15, delivery: 0.30, creative: 0.45, structure: 0.10 },
    LEADS: { performance: 0.45, delivery: 0.25, creative: 0.20, structure: 0.10 },
    SALES: { performance: 0.50, delivery: 0.20, creative: 0.20, structure: 0.10 },
    APP_PROMOTION: { performance: 0.45, delivery: 0.25, creative: 0.20, structure: 0.10 },
    UNKNOWN: { performance: 0.40, delivery: 0.25, creative: 0.20, structure: 0.15 }
};

// ============================================================================
// OBJECTIVE-SPECIFIC BENCHMARKS
// Different expectations for different campaign types
// ============================================================================

const OBJECTIVE_BENCHMARKS: Record<CampaignObjective, { CTR: number; CPA: number; ROAS: number; CPC: number; CPM: number; FREQ_MAX: number; HOOK_RATE: number; HOLD_RATE: number }> = {
    AWARENESS: { CTR: 0.50, CPA: 0, ROAS: 0, CPC: 0.50, CPM: 5.0, FREQ_MAX: 2.5, HOOK_RATE: 0.25, HOLD_RATE: 0.15 },
    TRAFFIC: { CTR: 1.50, CPA: 0, ROAS: 0, CPC: 0.80, CPM: 10.0, FREQ_MAX: 3.0, HOOK_RATE: 0.30, HOLD_RATE: 0.15 },
    ENGAGEMENT: { CTR: 2.00, CPA: 0, ROAS: 0, CPC: 0.60, CPM: 8.0, FREQ_MAX: 3.0, HOOK_RATE: 0.35, HOLD_RATE: 0.20 },
    LEADS: { CTR: 1.20, CPA: 20, ROAS: 0, CPC: 1.00, CPM: 12.0, FREQ_MAX: 3.5, HOOK_RATE: 0.30, HOLD_RATE: 0.15 },
    SALES: { CTR: 1.50, CPA: 25, ROAS: 3.5, CPC: 1.00, CPM: 15.0, FREQ_MAX: 3.5, HOOK_RATE: 0.30, HOLD_RATE: 0.15 },
    APP_PROMOTION: { CTR: 1.00, CPA: 3, ROAS: 2.0, CPC: 0.50, CPM: 8.0, FREQ_MAX: 4.0, HOOK_RATE: 0.35, HOLD_RATE: 0.20 },
    UNKNOWN: { CTR: 1.50, CPA: 25, ROAS: 3.5, CPC: 1.00, CPM: 15.0, FREQ_MAX: 3.5, HOOK_RATE: 0.30, HOLD_RATE: 0.15 }
};

// ============================================================================
// CAMPAIGN OBJECTIVE DETECTION
// Automatically detects objective based on available metrics
// ============================================================================

export function detectCampaignObjective(
    totals: KeyMetrics,
    columns: string[],
    campaignName?: string
): CampaignObjective {
    // 🔍 First check campaign name for hints (handles edge case: SALES campaign without conversions YET)
    if (campaignName) {
        const name = campaignName.toLowerCase();
        if (name.includes('sale') || name.includes('purchase') || name.includes('conversion') || name.includes('shop')) return 'SALES';
        if (name.includes('lead') || name.includes('form') || name.includes('signup')) return 'LEADS';
        if (name.includes('app') || name.includes('install')) return 'APP_PROMOTION';
        if (name.includes('traffic') || name.includes('click') || name.includes('website')) return 'TRAFFIC';
        if (name.includes('video') || name.includes('engage') || name.includes('view')) return 'ENGAGEMENT';
        if (name.includes('awareness') || name.includes('reach') || name.includes('brand')) return 'AWARENESS';
    }

    // 🔍 Sales: Has purchases or revenue
    if (totals.purchases > 0 || totals.revenue > 0) return 'SALES';

    // 🔍 Leads: Has leads
    if (totals.leads > 0) return 'LEADS';

    // 🔍 Traffic: Has landing page views (more reliable than link click ratio)
    if (totals.landingPageViews > 0) return 'TRAFFIC';

    // 🔍 Engagement: Has video views or thruPlays
    if (totals.thruPlays > 0 || totals.videoP25 > 100) return 'ENGAGEMENT';

    // 🔍 Traffic fallback: High link clicks relative to impressions
    if (totals.linkClicks > 0 && totals.impressions > 0) {
        const linkCtr = (totals.linkClicks / totals.impressions) * 100;
        if (linkCtr > 0.5) return 'TRAFFIC';
    }

    // 🔍 Awareness: High reach/impressions, no conversions
    if (totals.reach > 0 && totals.conversions === 0) return 'AWARENESS';

    // 🔍 Default based on conversions presence
    if (totals.conversions > 0) return 'SALES';

    return 'UNKNOWN';
}

const SCORING_MODEL_V2 = {
    version: "score_model_v4_multi_objective",
    benchmarks: OBJECTIVE_BENCHMARKS.UNKNOWN, // Default benchmarks
    weights: OBJECTIVE_WEIGHTS.UNKNOWN // Default weights
};

const findKey = (columns: string[], patterns: RegExp[]) => {
    if (!columns) return null;
    for (const pattern of patterns) {
        const found = columns.find(col => col && pattern.test(col.trim()));
        if (found) return found;
    }
    return null;
};

const parseNumber = (val: any): number => {
    if (typeof val === 'number') return val;
    if (val === null || val === undefined) return 0;

    let str = String(val).trim();
    if (!str || str === '-') return 0;

    str = str.replace(/[^0-9.,-]/g, '');
    if (!str) return 0;

    const lastComma = str.lastIndexOf(',');
    const lastDot = str.lastIndexOf('.');

    if (lastComma > lastDot) {
        str = str.replace(/\./g, '').replace(',', '.');
    } else {
        str = str.replace(/,/g, '');
    }

    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
};

export const calculateAggregatedMetrics = (data: DataRow[]): { totals: KeyMetrics & Record<string, number>, trends: any[], waste: any, score: ScoreResult, deterministicHeadline: string, insights: InsightObject[] } => {
    const emptyExplanation: ScoreExplanation = {
        version: SCORING_MODEL_V2.version,
        steps: ["Assessment"],
        inputs: [],
        weights: { "Performance": "40%" },
        normalization: "Linear",
        data_rules: [],
        confidence_rule: "Low"
    };

    const emptyMetrics: KeyMetrics = {
        spend: 0, revenue: 0, impressions: 0, reach: 0, frequency: 0,
        clicks: 0, linkClicks: 0, outboundClicks: 0,
        ctr: 0, ctrLink: 0, cpc: 0, cpcLink: 0, cpm: 0,
        conversions: 0, cpa: 0, cvr: 0, roas: 0,
        purchases: 0, costPerPurchase: 0, leads: 0, costPerLead: 0,
        landingPageViews: 0, costPerLandingPageView: 0, qualityClickRatio: 0, junkClickSpend: 0,
        videoViews: 0, thruPlays: 0,
        videoP25: 0, videoP50: 0, videoP75: 0, videoP95: 0, videoP100: 0,
        avgWatchTime: 0, hookRate: 0, holdRate: 0
    };

    const emptyResult = {
        totals: { ...emptyMetrics },
        trends: [],
        waste: { amount: 0, count: 0, percentage: 0, entity: 'entities' },
        score: {
            value: 0, rating: 'Critical' as const, drivers: [], version: SCORING_MODEL_V2.version,
            explanation: emptyExplanation, confidence: 'Low' as const,
            logic_description: "No data",
            breakdown: { performance: 0, delivery: 0, creative: 0, structure: 0 }
        },
        deterministicHeadline: "NO DATA",
        insights: []
    };

    if (!data || !Array.isArray(data) || data.length === 0 || !data[0]) {
        return emptyResult;
    }

    const columns = Object.keys(data[0]);

    // Improved Regex for CSV Robustness
    const spendKey = findKey(columns, [/^amount spent/i, /^spend/i, /^iztērētā summa/i, /^summa/i, /^cost$/i]);
    const impKey = findKey(columns, [/^impressions/i, /^imps/i, /^rādījumi/i, /^views$/i]);
    const reachKey = findKey(columns, [/^reach/i, /^sasniedzamība/i, /^unique users/i]);
    const freqKey = findKey(columns, [/^frequency/i, /^biežums/i]);

    const clicksKey = findKey(columns, [/^clicks \(all\)/i, /^clicks$/i, /^klikšķi/i]);
    const linkClicksKey = findKey(columns, [/^link clicks/i, /^klikšķi uz saites/i, /^inline_link_clicks/i]);
    const outboundClicksKey = findKey(columns, [/^outbound clicks/i, /^outbound_clicks/i]);

    const revKey = findKey(columns, [/purchase.*value/i, /conversion.*value/i, /^total value/i, /reklāmguvumu vērtība/i, /^revenue$/i]);

    // Results logic
    const resultColName = columns.find(c => /^results/i.test(c) && !/cost/i.test(c) && !/rate/i.test(c)) ||
        columns.find(c => /^rezultāti/i.test(c) && !/izmaksas/i.test(c));
    const purchaseColName = columns.find(c => /^purchases/i.test(c) && !/cost/i.test(c) && !/value/i.test(c)) ||
        columns.find(c => /^pirkumi/i.test(c) && !/izmaksas/i.test(c));
    const leadsColName = columns.find(c => /^leads/i.test(c) && !/cost/i.test(c)) ||
        columns.find(c => /^potenciālie/i.test(c));

    const lpvKey = findKey(columns, [/^landing page views/i, /^landing_page_view/i]);

    const videoP25Key = findKey(columns, [/video.*25%/i, /video_p25/i]);
    const videoP50Key = findKey(columns, [/video.*50%/i, /video_p50/i]);
    const videoP75Key = findKey(columns, [/video.*75%/i, /video_p75/i]);
    const videoP95Key = findKey(columns, [/video.*95%/i, /video_p95/i]);
    const videoP100Key = findKey(columns, [/video.*100%/i, /video_p100/i]);
    const thruPlaysKey = findKey(columns, [/thruplay/i, /^video_view/i]);
    const avgWatchKey = findKey(columns, [/average.*video.*time/i, /avg_time_watched/i]);

    let totalSpend = 0, totalImpressions = 0, totalReach = 0, totalFreqAccum = 0;
    let totalClicks = 0, totalLinkClicks = 0, totalOutboundClicks = 0;
    let totalPurchases = 0, totalLeads = 0, totalConversions = 0, totalRevenue = 0;
    let totalLPV = 0;
    let totalVideoP25 = 0, totalVideoP50 = 0, totalVideoP75 = 0, totalVideoP95 = 0, totalVideoP100 = 0, totalThruPlays = 0;
    let totalAvgWatchAccum = 0;
    let junkClickSpend = 0;
    let rowCount = 0;

    // Temporary storage for raw daily sums
    const dailyRaw: Record<string, any> = {};
    const uniqueDates = new Set<string>();

    data.forEach(row => {
        if (!row) return;
        const spend = spendKey ? parseNumber(row[spendKey]) : 0;
        const impressions = impKey ? parseNumber(row[impKey]) : 0;
        const reach = reachKey ? parseNumber(row[reachKey]) : 0;
        const freq = freqKey ? parseNumber(row[freqKey]) : 1;

        const clicks = clicksKey ? parseNumber(row[clicksKey]) : 0;
        const linkClicks = linkClicksKey ? parseNumber(row[linkClicksKey]) : 0;
        const outbound = outboundClicksKey ? parseNumber(row[outboundClicksKey]) : 0;

        const revenue = (revKey && !revKey.toLowerCase().includes('cost')) ? parseNumber(row[revKey]) : 0;
        const purchases = purchaseColName ? parseNumber(row[purchaseColName]) : 0;
        const leads = leadsColName ? parseNumber(row[leadsColName]) : 0;
        const genericResults = resultColName ? parseNumber(row[resultColName]) : 0;
        const lpv = lpvKey ? parseNumber(row[lpvKey]) : 0;

        const v25 = videoP25Key ? parseNumber(row[videoP25Key]) : 0;
        const v50 = videoP50Key ? parseNumber(row[videoP50Key]) : 0;
        const v75 = videoP75Key ? parseNumber(row[videoP75Key]) : 0;
        const v95 = videoP95Key ? parseNumber(row[videoP95Key]) : 0;
        const v100 = videoP100Key ? parseNumber(row[videoP100Key]) : 0;
        const thru = thruPlaysKey ? parseNumber(row[thruPlaysKey]) : 0;
        const watchTime = avgWatchKey ? parseNumber(row[avgWatchKey]) : 0;

        totalSpend += spend;
        totalImpressions += impressions;
        totalReach += reach;
        totalFreqAccum += freq;

        totalClicks += clicks;
        totalLinkClicks += linkClicks;
        totalOutboundClicks += outbound;

        totalRevenue += revenue;
        totalPurchases += purchases;
        totalLeads += leads;
        totalLPV += lpv;

        totalVideoP25 += v25;
        totalVideoP50 += v50;
        totalVideoP75 += v75;
        totalVideoP95 += v95;
        totalVideoP100 += v100;
        totalThruPlays += thru;
        totalAvgWatchAccum += (watchTime * impressions);

        // Smart Conversion Logic
        let rowConversions = 0;
        if (purchases > 0 || leads > 0) {
            rowConversions = purchases + leads;
        } else if (genericResults > 0) {
            rowConversions = genericResults;
        }
        totalConversions += rowConversions;

        if (linkClicks > 10 && rowConversions === 0) {
            junkClickSpend += spend;
        }

        rowCount++;

        // ✅ FIX: Extended date column detection for all Meta Ads export formats
        const dateKey =
            columns.find(k => /^Date\s*Start$/i.test(k)) ||           // "Date Start" (API export)
            columns.find(k => /^Reporting\s*starts?$/i.test(k)) ||    // "Reporting starts" (manual CSV)
            columns.find(k => /^Day$/i.test(k)) ||                    // "Day" (daily dimension)
            columns.find(k => /^date_start$/i.test(k)) ||             // "date_start" (snake_case)
            columns.find(k =>
                (/date|datums|laiks/i.test(k)) &&
                !(/stop|end|ends/i.test(k))
            );
        let dStr = 'Unknown';
        if (dateKey && row[dateKey]) {
            const d = new Date(String(row[dateKey]));
            if (!isNaN(d.getTime())) {
                dStr = d.toISOString().split('T')[0];
                uniqueDates.add(dStr);
            } else {
                // Fallback for some DD.MM.YYYY formats
                const parts = String(row[dateKey]).split('.');
                if (parts.length === 3) {
                    const d2 = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                    if (!isNaN(d2.getTime())) {
                        dStr = d2.toISOString().split('T')[0];
                        uniqueDates.add(dStr);
                    }
                }
            }
        }

        // Aggregate Raw Daily Data
        if (dStr !== 'Unknown') {
            if (!dailyRaw[dStr]) {
                dailyRaw[dStr] = {
                    date: dStr,
                    spend: 0,
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    revenue: 0,
                    linkClicks: 0,
                    leads: 0,
                    purchases: 0,
                    lpv: 0,
                    videoViews: 0
                };
            }
            dailyRaw[dStr].spend += spend;
            dailyRaw[dStr].conversions += rowConversions;
            dailyRaw[dStr].clicks += clicks;
            dailyRaw[dStr].linkClicks += linkClicks;
            dailyRaw[dStr].impressions += impressions;
            dailyRaw[dStr].revenue += revenue;
            dailyRaw[dStr].leads += leads;
            dailyRaw[dStr].purchases += purchases;
            dailyRaw[dStr].lpv += lpv;
            dailyRaw[dStr].videoViews += v25; // using 3s/25% as view proxy
        }
    });

    const totalDays = Math.max(1, uniqueDates.size);
    const avgFreq = rowCount > 0 ? totalFreqAccum / rowCount : 1;
    const avgWatchTime = totalImpressions > 0 ? totalAvgWatchAccum / totalImpressions : 0;

    const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0;
    const ctrLink = totalImpressions > 0 ? (totalLinkClicks / totalImpressions) * 100 : 0;

    const cpa = totalConversions > 0 ? totalSpend / totalConversions : 0;
    const cvr = totalLinkClicks > 0 ? (totalConversions / totalLinkClicks) * 100 : 0;
    const roas = totalSpend > 0 ? totalRevenue / totalSpend : 0;

    const cpc = totalClicks > 0 ? totalSpend / totalClicks : 0;
    const cpcLink = totalLinkClicks > 0 ? totalSpend / totalLinkClicks : 0;
    const cpm = totalImpressions > 0 ? (totalSpend / totalImpressions) * 1000 : 0;

    const costPerPurchase = totalPurchases > 0 ? totalSpend / totalPurchases : 0;
    const costPerLead = totalLeads > 0 ? totalSpend / totalLeads : 0;
    const costPerLPV = totalLPV > 0 ? totalSpend / totalLPV : 0;

    const hookRate = totalImpressions > 0 ? (totalVideoP25 / totalImpressions) * 100 : 0;
    const holdRate = totalVideoP25 > 0 ? (totalThruPlays / totalVideoP25) * 100 : 0;
    const qualityClickRatio = totalLinkClicks > 0 ? (totalLPV / totalLinkClicks) * 100 : 0;

    // --- SYNTHETIC METRICS (Derived for CSV Fallback) ---
    const spendPerDay = totalSpend / totalDays;
    const impressionsPerEuro = totalSpend > 0 ? totalImpressions / totalSpend : 0;
    const clicksPerEuro = totalSpend > 0 ? totalClicks / totalSpend : 0;
    const conversionsPerDay = totalConversions / totalDays;
    const revenuePerClick = totalClicks > 0 ? totalRevenue / totalClicks : 0;

    // --- BUILD TOTALS OBJECT FOR OBJECTIVE DETECTION ---
    const totalsForDetection: KeyMetrics = {
        spend: totalSpend, revenue: totalRevenue,
        impressions: totalImpressions, reach: totalReach, frequency: avgFreq,
        clicks: totalClicks, linkClicks: totalLinkClicks, outboundClicks: totalOutboundClicks,
        ctr, ctrLink, cpc, cpcLink, cpm,
        conversions: totalConversions, cpa, cvr, roas,
        purchases: totalPurchases, costPerPurchase, leads: totalLeads, costPerLead,
        landingPageViews: totalLPV, costPerLandingPageView: costPerLPV,
        qualityClickRatio, junkClickSpend,
        videoViews: totalVideoP25, thruPlays: totalThruPlays,
        videoP25: totalVideoP25, videoP50: totalVideoP50, videoP75: totalVideoP75,
        videoP95: totalVideoP95, videoP100: totalVideoP100,
        avgWatchTime, hookRate, holdRate
    };

    // --- DETECT CAMPAIGN OBJECTIVE ---
    const objective = detectCampaignObjective(totalsForDetection, columns);
    const benchmarks = OBJECTIVE_BENCHMARKS[objective];
    const weights = OBJECTIVE_WEIGHTS[objective];

    console.log('📊 Campaign Objective Detected:', objective, {
        conversions: totalConversions,
        leads: totalLeads,
        purchases: totalPurchases,
        lpv: totalLPV,
        thruPlays: totalThruPlays,
        reach: totalReach
    });

    // --- OBJECTIVE-AWARE PERFORMANCE SCORING ---
    let perfScore = 50; // Base score

    switch (objective) {
        case 'AWARENESS':
            // Score based on CPM efficiency and reach efficiency
            const awarenessReachRatio = totalReach > 0 && totalImpressions > 0
                ? (totalReach / totalImpressions) * 100
                : 50;
            const cpmScore = cpm > 0 ? Math.min(100, Math.max(20, (benchmarks.CPM / cpm) * 80)) : 50;
            const reachScore = Math.min(100, awarenessReachRatio * 1.5);
            perfScore = (cpmScore * 0.6 + reachScore * 0.4);
            break;

        case 'TRAFFIC':
            // Score based on CTR and CPC
            const trafficCtrScore = ctrLink > 0 ? Math.min(100, Math.max(20, (ctrLink / benchmarks.CTR) * 80)) : 30;
            const trafficCpcScore = cpc > 0 ? Math.min(100, Math.max(20, (benchmarks.CPC / cpc) * 80)) : 30;
            const lpvRatio = totalLPV > 0 && totalLinkClicks > 0
                ? Math.min(100, (totalLPV / totalLinkClicks) * 100)
                : 50;
            perfScore = (trafficCtrScore * 0.4 + trafficCpcScore * 0.3 + lpvRatio * 0.3);
            break;

        case 'ENGAGEMENT':
            // Score based on video metrics and engagement
            const engageHookScore = hookRate > 0
                ? Math.min(100, Math.max(20, (hookRate / (benchmarks.HOOK_RATE * 100)) * 80))
                : 40;
            const engageHoldScore = holdRate > 0
                ? Math.min(100, Math.max(20, (holdRate / (benchmarks.HOLD_RATE * 100)) * 80))
                : 40;
            const engageCtrScore = ctr > 0 ? Math.min(100, (ctr / benchmarks.CTR) * 80) : 30;
            perfScore = (engageHookScore * 0.35 + engageHoldScore * 0.35 + engageCtrScore * 0.30);
            break;

        case 'LEADS':
            // Score based on CPL (Cost Per Lead)
            if (totalLeads > 0) {
                perfScore = Math.min(100, Math.max(20, (benchmarks.CPA / costPerLead) * 90));
            } else {
                // Fallback for leads campaigns without leads yet
                perfScore = ctrLink > benchmarks.CTR ? 50 : 30;
            }
            break;

        case 'APP_PROMOTION':
            // Score based on CPI (Cost Per Install = CPA for apps) and CTR
            if (totalConversions > 0) {
                const cpiScore = Math.min(100, Math.max(20, (benchmarks.CPA / cpa) * 90));
                const appCtrScore = ctr > 0 ? Math.min(100, (ctr / benchmarks.CTR) * 80) : 40;
                perfScore = (cpiScore * 0.7 + appCtrScore * 0.3);
            } else {
                perfScore = ctr > benchmarks.CTR ? 50 : 30;
            }
            break;

        case 'SALES':
        default:
            // Original logic for conversion campaigns
            if (totalConversions > 0) {
                perfScore = Math.min(100, Math.max(20, (benchmarks.CPA / cpa) * 90));
                if (roas > 0) {
                    const roasScore = Math.min(100, (roas / benchmarks.ROAS) * 100);
                    perfScore = (perfScore + roasScore) / 2;
                }
            } else {
                // SALES campaign without conversions YET - give fair score based on engagement
                perfScore = ctrLink > benchmarks.CTR ? 45 : 30;
            }
            break;
    }

    // --- OBJECTIVE-AWARE DELIVERY SCORING ---
    let deliveryScore = Math.min(100, Math.max(20,
        (benchmarks.CPM / Math.max(0.01, cpm)) * 50 + (ctrLink / Math.max(0.01, benchmarks.CTR)) * 50
    ));
    if (avgFreq > benchmarks.FREQ_MAX) deliveryScore *= 0.85;

    // --- CREATIVE SCORING (Similar for all objectives) ---
    let creativeScore = Math.min(100, Math.max(20, (ctrLink / Math.max(0.01, benchmarks.CTR)) * 100));
    if (totalVideoP25 > 100) {
        const hookFactor = Math.min(1.2, hookRate / (benchmarks.HOOK_RATE * 100));
        creativeScore = (creativeScore + (hookFactor * 80)) / 2;
    }

    // --- OBJECTIVE-AWARE STRUCTURE SCORING ---
    let structureScore = 60; // Base fair score for all objectives

    if (objective === 'SALES' || objective === 'LEADS' || objective === 'APP_PROMOTION') {
        // Conversion-focused objectives: score based on conversions
        structureScore = totalConversions > 20 ? 95 : totalConversions > 5 ? 75 : totalConversions > 0 ? 55 : 45;
        // Reduced penalty for high spend without conversions
        if (totalSpend > 2000 && totalConversions < 2) structureScore -= 15;
    } else {
        // Awareness/Traffic/Engagement: score based on reach efficiency
        const reachEfficiency = totalReach > 0 && totalSpend > 0
            ? (totalReach / totalSpend) * 10
            : 50;
        structureScore = Math.min(90, Math.max(40, reachEfficiency));
    }

    // --- FINAL SCORE WITH OBJECTIVE-SPECIFIC WEIGHTS ---
    let finalBaseScore = Math.round(
        (perfScore * weights.performance) +
        (deliveryScore * weights.delivery) +
        (creativeScore * weights.creative) +
        (structureScore * weights.structure)
    );

    // Ensure minimum score of 15 for any campaign with spend
    if (totalSpend > 0 && finalBaseScore < 15) finalBaseScore = 15;

    // --- CONFIDENCE BASED ON DATA VOLUME (not just conversions) ---
    let confidence: 'High' | 'Medium' | 'Low' = 'Low';
    if (objective === 'AWARENESS' || objective === 'TRAFFIC' || objective === 'ENGAGEMENT') {
        // For non-conversion objectives, use impressions/reach for confidence
        confidence = totalImpressions > 10000 ? 'High' : totalImpressions > 1000 ? 'Medium' : 'Low';
    } else {
        // For conversion objectives, use conversions
        confidence = totalConversions > 15 ? 'High' : totalConversions > 5 ? 'Medium' : 'Low';
    }

    // --- CALCULATE DERIVED DAILY METRICS ---
    const trendArray = Object.values(dailyRaw)
        .map((d: any) => ({
            ...d,
            // Calculate Derived Metrics PER DAY so graph isn't 0
            ctr: d.impressions > 0 ? (d.clicks / d.impressions) * 100 : 0,
            ctrLink: d.impressions > 0 ? (d.linkClicks / d.impressions) * 100 : 0,

            cpc: d.clicks > 0 ? d.spend / d.clicks : 0,
            cpcLink: d.linkClicks > 0 ? d.spend / d.linkClicks : 0,

            cpa: d.conversions > 0 ? d.spend / d.conversions : 0,
            costPerLead: d.leads > 0 ? d.spend / d.leads : 0,
            costPerPurchase: d.purchases > 0 ? d.spend / d.purchases : 0,
            costPerLandingPageView: d.lpv > 0 ? d.spend / d.lpv : 0,

            roas: d.spend > 0 ? d.revenue / d.spend : 0,
            cpm: d.impressions > 0 ? (d.spend / d.impressions) * 1000 : 0
        }))
        .sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return {
        totals: {
            spend: totalSpend, revenue: totalRevenue,
            impressions: totalImpressions, reach: totalReach, frequency: avgFreq,
            clicks: totalClicks, linkClicks: totalLinkClicks, outboundClicks: totalOutboundClicks,
            ctr, ctrLink, cpc, cpcLink, cpm,
            conversions: totalConversions, cpa, cvr, roas,
            purchases: totalPurchases, costPerPurchase, leads: totalLeads, costPerLead,
            landingPageViews: totalLPV, costPerLandingPageView: costPerLPV,
            qualityClickRatio, junkClickSpend,
            videoViews: totalVideoP25,
            thruPlays: totalThruPlays,
            videoP25: totalVideoP25, videoP50: totalVideoP50, videoP75: totalVideoP75, videoP95: totalVideoP95, videoP100: totalVideoP100,
            avgWatchTime, hookRate, holdRate,
            // Add Synthetic to totals
            spendPerDay, impressionsPerEuro, clicksPerEuro, conversionsPerDay, revenuePerClick
        },
        trends: trendArray,
        waste: { amount: junkClickSpend, count: 0, percentage: totalSpend > 0 ? (junkClickSpend / totalSpend) * 100 : 0, entity: 'ads' },
        score: {
            value: finalBaseScore,
            rating: (finalBaseScore > 85 ? 'Excellent' : finalBaseScore > 70 ? 'Good' : finalBaseScore > 40 ? 'Average' : 'Critical'),
            drivers: [],
            version: SCORING_MODEL_V2.version,
            explanation: emptyExplanation,
            confidence,
            logic_description: "Score calculated deterministically based on account averages and 4-pillar weighting model.",
            breakdown: {
                performance: perfScore,
                delivery: deliveryScore,
                creative: creativeScore,
                structure: structureScore
            }
        },
        deterministicHeadline: "INTEGRATED AUDIT COMPLETE",
        insights: []
    };
};
