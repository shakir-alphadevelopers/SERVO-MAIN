import React from 'react';
import { X } from 'lucide-react';
import { DeepInsight } from '@/types';
import { BarChart } from './DeepInsights/BarChart';
import { LineChart } from './DeepInsights/LineChart';
import { PieChart } from './DeepInsights/PieChart';

interface InsightModalProps {
    insight: DeepInsight | null;
    isOpen: boolean;
    onClose: () => void;
    language: 'ENG' | 'LV';
}

export const InsightModal: React.FC<InsightModalProps> = ({
    insight,
    isOpen,
    onClose,
    language
}) => {
    if (!isOpen || !insight) return null;

    const isLV = language === 'LV';
    const t = {
        observation: isLV ? 'NOVĒROJUMS' : 'OBSERVATION',
        conclusion: isLV ? 'SECINĀJUMS' : 'CONCLUSION',
        justification: isLV ? 'PAMATOJUMS' : 'JUSTIFICATION',
        recommendation: isLV ? 'IETEIKUMS' : 'RECOMMENDATION',
        projectedImpact: isLV ? 'Prognozētais ietekme' : 'Projected Impact',
        confidence: isLV ? 'Pārliecība' : 'Confidence',
        close: isLV ? 'Aizvērt' : 'Close'
    };

    // Color coding by insightType
    const typeColors = {
        DRIVER: 'from-emerald-500 to-green-600',
        RISK: 'from-rose-500 to-red-600',
        OPPORTUNITY: 'from-blue-500 to-indigo-600'
    };

    const typeBadgeColors = {
        DRIVER: 'bg-emerald-100 text-emerald-800',
        RISK: 'bg-rose-100 text-rose-800',
        OPPORTUNITY: 'bg-blue-100 text-blue-800'
    };

    const confidenceColors = {
        HIGH: 'bg-green-100 text-green-800',
        MEDIUM: 'bg-yellow-100 text-yellow-800',
        LOW: 'bg-orange-100 text-orange-800'
    };

    // Render appropriate chart
    const renderChart = () => {
        const chartProps = {
            data: insight.chartData.map(d => ({ ...d, value: typeof d.value === 'number' ? d.value : parseFloat(String(d.value)) || 0 })),
            height: 400
        };

        switch (insight.chartType) {
            case 'bar':
                return <BarChart {...chartProps} />;
            case 'line':
                return <LineChart {...chartProps} />;
            case 'pie':
                return <PieChart {...chartProps} />;
            default:
                return null;
        }
    };

    // Close on ESC key
    React.useEffect(() => {
        const handleEsc = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        if (isOpen) {
            document.addEventListener('keydown', handleEsc);
            document.body.style.overflow = 'hidden';
        }
        return () => {
            document.removeEventListener('keydown', handleEsc);
            document.body.style.overflow = 'unset';
        };
    }, [isOpen, onClose]);

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 animate-in fade-in duration-200"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
                <div
                    className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-y-auto pointer-events-auto animate-in zoom-in-95 duration-300"
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Header */}
                    <div className={`relative bg-gradient-to-r ${typeColors[insight.insightType]} p-8 text-white rounded-t-3xl`}>
                        <button
                            onClick={onClose}
                            className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-full transition-all"
                            aria-label={t.close}
                        >
                            <X className="w-6 h-6" />
                        </button>

                        <div className="flex items-start gap-4 mb-4">
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${typeBadgeColors[insight.insightType]} bg-white/90`}>
                                {insight.insightType}
                            </span>
                            <span className={`px-3 py-1 rounded-full text-xs font-bold ${confidenceColors[insight.confidence]} bg-white/90`}>
                                {t.confidence}: {insight.confidence}
                            </span>
                        </div>

                        <h2 className="text-3xl font-black mb-3">
                            {insight.title}
                        </h2>

                        <div className="flex items-center gap-2">
                            <span className="text-2xl font-black">
                                {insight.projectedImpact}
                            </span>
                            <span className="text-sm opacity-90">
                                {t.projectedImpact}
                            </span>
                        </div>
                    </div>

                    {/* Content */}
                    <div className="p-8 space-y-8">
                        {/* Chart */}
                        <div className="bg-slate-50 rounded-2xl p-6">
                            {renderChart()}
                            <p className="text-xs text-slate-600 mt-4 italic">
                                {insight.chartReason}
                            </p>
                        </div>

                        {/* 4 Sections */}
                        <div className="space-y-6">
                            {/* Observation */}
                            <div className="border-l-4 border-blue-500 pl-6">
                                <h3 className="text-sm font-black text-blue-600 uppercase tracking-wider mb-2">
                                    📊 {t.observation}
                                </h3>
                                <p className="text-slate-700 leading-relaxed">
                                    {insight.observation}
                                </p>
                            </div>

                            {/* Conclusion */}
                            <div className="border-l-4 border-purple-500 pl-6">
                                <h3 className="text-sm font-black text-purple-600 uppercase tracking-wider mb-2">
                                    💡 {t.conclusion}
                                </h3>
                                <p className="text-slate-700 leading-relaxed">
                                    {insight.conclusion}
                                </p>
                            </div>

                            {/* Justification */}
                            <div className="border-l-4 border-emerald-500 pl-6">
                                <h3 className="text-sm font-black text-emerald-600 uppercase tracking-wider mb-2">
                                    ✅ {t.justification}
                                </h3>
                                <p className="text-slate-700 leading-relaxed">
                                    {insight.justification}
                                </p>
                            </div>

                            {/* Recommendation */}
                            <div className="border-l-4 border-orange-500 pl-6 bg-orange-50 -ml-6 pl-6 py-4 rounded-r-xl">
                                <h3 className="text-sm font-black text-orange-600 uppercase tracking-wider mb-2">
                                    🚀 {t.recommendation}
                                </h3>
                                <p className="text-slate-800 leading-relaxed font-medium">
                                    {insight.recommendation}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};
