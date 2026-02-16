
import React from 'react';
import { Percent, TrendingUp, Image as ImageIcon, Palette } from 'lucide-react'; // Ptr as placeholder for percentage icon if needed, or just standard icons
import { InsightsSummary } from '@/types/insights';

export default function SummaryCards({ summary }: { summary: InsightsSummary }) {
    const lift = (summary.avgEngagementLift * 100).toFixed(1);
    const winRate = (summary.overallWinRate * 100).toFixed(1);
    const isPositiveLift = summary.avgEngagementLift >= 0;

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card
                title="Win Rate"
                value={`${winRate}%`}
                subtitle="vs. industry avg"
                icon={TrendingUp}
                trend="+12%" // Mock trend for now
                color="indigo"
            />
            <Card
                title="Engagement Lift"
                value={`${isPositiveLift ? '+' : ''}${lift}%`}
                subtitle="Top performers vs. avg"
                icon={TrendingUp}
                // trend="+5%" 
                color="emerald"
            />
            <Card
                title="Top Color"
                value="Vibrant" // Placeholder name logic usually
                subtitle={summary.topColor}
                icon={Palette}
                rightElement={
                    <div
                        className="w-8 h-8 rounded-full shadow-sm ring-2 ring-white"
                        style={{ backgroundColor: summary.topColor }}
                    />
                }
                color="blue"
            />
            <Card
                title="Analyzed Creatives"
                value={summary.testedCreatives.toString()}
                subtitle={`out of ${summary.totalCreatives} available`}
                icon={ImageIcon}
                color="violet"
            />
        </div>
    );
}

function Card({
    title,
    value,
    subtitle,
    icon: Icon,
    trend,
    color,
    rightElement
}: any) {
    const colors: Record<string, string> = {
        indigo: 'bg-indigo-50 text-indigo-600',
        emerald: 'bg-emerald-50 text-emerald-600',
        blue: 'bg-blue-50 text-blue-600',
        violet: 'bg-violet-50 text-violet-600',
    };

    return (
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between h-full">
            <div className="flex justify-between items-start mb-4">
                <div className={`p-2 rounded-lg ${colors[color] || colors.indigo}`}>
                    <Icon className="w-5 h-5" />
                </div>
                {rightElement}
                {trend && (
                    <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                        {trend}
                    </span>
                )}
            </div>
            <div>
                <h3 className="text-2xl font-bold text-slate-900">{value}</h3>
                <p className="text-sm text-slate-500 font-medium">{title}</p>
                {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
            </div>
        </div>
    );
}
