import React from 'react';
import { CreateABTestInput, ABTestMetric } from '@/types';
import { METRIC_INFO } from '@/constants/ab-tests';
import { ValidationErrors } from '@/utils/validation';
import { TrendingUp, Target, MousePointer2 } from 'lucide-react';

interface Props {
    data: Partial<CreateABTestInput>;
    onChange: (updates: Partial<CreateABTestInput>) => void;
    errors: ValidationErrors;
}

export default function Step3_Metric({ data, onChange, errors }: Props) {

    const getIcon = (metric: ABTestMetric) => {
        switch (metric) {
            case ABTestMetric.CTR: return <MousePointer2 size={24} />;
            case ABTestMetric.CONVERSIONS: return <Target size={24} />;
            default: return <TrendingUp size={24} />;
        }
    };

    return (
        <div className="step-content">
            <h3 className="step-title">Success Metric</h3>
            <p className="step-desc">What is the primary goal of this test?</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.values(ABTestMetric).map((metric) => {
                    const info = METRIC_INFO[metric];
                    const isSelected = data.metric === metric;

                    return (
                        <div
                            key={metric}
                            className={`p-4 rounded-xl border-2 transition-all cursor-pointer hover:shadow-md ${isSelected ? 'border-indigo-600 bg-indigo-50' : 'border-gray-200 bg-white hover:border-indigo-200'}`}
                            onClick={() => onChange({ metric })}
                        >
                            <div className="flex items-start justify-between mb-2">
                                <div className={`p-2 rounded-lg ${isSelected ? 'bg-indigo-200 text-indigo-700' : 'bg-gray-100 text-gray-500'}`}>
                                    {getIcon(metric)}
                                </div>
                                {info.recommended && (
                                    <span className="text-[10px] font-bold bg-green-100 text-green-700 px-2 py-1 rounded-full uppercase">Recommended</span>
                                )}
                            </div>
                            <h4 className={`font-bold ${isSelected ? 'text-indigo-900' : 'text-gray-900'}`}>{info.name}</h4>
                            <p className="text-xs text-gray-500 mt-1">{info.description}</p>
                            <div className="mt-3 text-[10px] font-semibold text-gray-400 uppercase tracking-wide">
                                Best for: {info.bestFor}
                            </div>
                        </div>
                    );
                })}
            </div>
            {errors.metric && <p className="text-red-500 mt-4 text-sm font-medium">{errors.metric}</p>}
        </div>
    );
}
