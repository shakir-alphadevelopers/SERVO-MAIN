
import { AdPilotAnalysis } from '@/types';

// Static demo data for the landing page dashboard
// Replicates the structure of a real analysis result

export const DEMO_METRICS = {
    spend: '€12,450',
    cnt: '14,203',
    cpa: '€18.20',
    roas: '4.2x',
    // Growth rates for badges
    spend_growth: '+12%',
    roas_growth: '+0.8x',
    cpa_trend: '-4%'
};

export const DEMO_CHART_DATA = [
    { name: 'Mon', value: 4000, baseline: 3000 },
    { name: 'Tue', value: 3000, baseline: 3200 },
    { name: 'Wed', value: 2000, baseline: 2800 },
    { name: 'Thu', value: 2780, baseline: 2900 },
    { name: 'Fri', value: 1890, baseline: 2100 },
    { name: 'Sat', value: 2390, baseline: 2400 },
    { name: 'Sun', value: 3490, baseline: 3000 },
];

export const DEMO_INSIGHTS = [
    {
        id: '1',
        title: 'High-Value Creative Pattern',
        observation: 'Video ads with <5s hooks are outperforming static images by 32%.',
        meaning: 'Short-form video is currently the most efficient format for this audience.',
        conclusion: 'Scale video budget',
        projected_impact: 'High Impact',
        confidence: 'High',
        category: 'Performance Drivers',
        chart_config: {
            title: 'Format Performance',
            type: 'bar',
            data: [
                { name: 'Video (<5s)', value: 85, color: '#10b981' },
                { name: 'Static Image', value: 52, color: '#64748b' },
                { name: 'Carousel', value: 64, color: '#64748b' }
            ],
            yAxisLabel: 'Conv. Rate Index'
        }
    },
    {
        id: '2',
        title: 'Audience Saturation Risk',
        observation: 'Frequency for "Broad_Targeting" has exceeded 4.2x this week.',
        meaning: 'Effectiveness is declining as the same users see ads too often.',
        conclusion: 'Expand audience or refresh creative',
        projected_impact: 'Medium Risk',
        confidence: 'High',
        category: 'Watch-outs',
        chart_config: {
            title: 'Frequency vs CPA',
            type: 'line',
            data: [
                { name: 'Wk 1', value: 1.2 },
                { name: 'Wk 2', value: 1.8 },
                { name: 'Wk 3', value: 2.5 },
                { name: 'Wk 4', value: 4.2 }
            ],
            yAxisLabel: 'Frequency'
        }
    }
];
