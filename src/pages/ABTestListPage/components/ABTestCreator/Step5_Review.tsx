import React from 'react';
import { CreateABTestInput } from '@/types';
import { METRIC_INFO } from '@/constants/ab-tests';
import { formatDateRange, calculateDuration } from '@/utils/dateHelpers';
import { CheckCircle2 } from 'lucide-react';

interface Props {
    data: Partial<CreateABTestInput>;
}

export default function Step5_Review({ data }: Props) {
    const metricInfo = data.metric ? METRIC_INFO[data.metric] : null;
    const duration = data.startDate && data.endDate ? calculateDuration(data.startDate, data.endDate) : 0;

    return (
        <div className="step-content">
            <h3 className="step-title">Review & Launch</h3>
            <p className="step-desc">Double check your test configuration before starting.</p>

            <div className="bg-gray-50 rounded-2xl p-6 border border-gray-100">
                <div className="mb-6 pb-6 border-b border-gray-200">
                    <h4 className="text-lg font-bold text-gray-900 mb-1">{data.name}</h4>
                    <p className="text-gray-500 text-sm">{data.description || 'No description'}</p>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-6">
                    <div>
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Variants</span>
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                            <div className="w-2 h-2 rounded-full bg-indigo-500"></div> Variant A (ID: {data.variantAId?.slice(0, 6)}...)
                        </div>
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mt-1">
                            <div className="w-2 h-2 rounded-full bg-purple-500"></div> Variant B (ID: {data.variantBId?.slice(0, 6)}...)
                        </div>
                    </div>

                    <div>
                        <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Metric</span>
                        <div className="text-sm font-bold text-gray-900">{metricInfo?.name || data.metric}</div>
                        <div className="text-xs text-gray-500 mt-1">{metricInfo?.description}</div>
                    </div>
                </div>

                <div>
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">Schedule</span>
                    <div className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-200">
                        <div>
                            <div className="text-sm font-bold text-gray-900">
                                {data.startDate && data.endDate ? formatDateRange(data.startDate, data.endDate) : '-'}
                            </div>
                        </div>
                        <div className="text-xs font-bold bg-green-100 text-green-700 px-3 py-1 rounded-full uppercase">
                            {duration} Days
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-8 flex items-start gap-3 bg-indigo-50 p-4 rounded-xl text-indigo-800 text-sm">
                <CheckCircle2 size={20} className="mt-0.5 shrink-0" />
                <p>
                    Your test is ready to launch. It will start collecting data immediately on the start date.
                    Ensure your campaigns are active.
                </p>
            </div>
        </div>
    );
}
