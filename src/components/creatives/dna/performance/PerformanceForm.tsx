import React, { useState, useEffect } from 'react';
import { usePerformanceEditor } from '@/hooks/usePerformanceEditor';
import { StatusBadge } from './StatusBadge';
import { AlertCircle, Loader2 } from 'lucide-react';
import { Button, Input } from '@/components/shared/ui/UIComponents';

interface PerformanceFormProps {
    creativeId: string;
    currentPerformance: {
        impressions: number;
        clicks: number;
        conversions: number;
    };
    onCancel: () => void;
    onSave: () => void;
}

export function PerformanceForm({
    creativeId,
    currentPerformance,
    onCancel,
    onSave
}: PerformanceFormProps) {
    const {
        updatePerformance,
        isSaving
    } = usePerformanceEditor();

    const [impressions, setImpressions] = useState(currentPerformance.impressions || 0);
    const [clicks, setClicks] = useState(currentPerformance.clicks || 0);
    const [conversions, setConversions] = useState(currentPerformance.conversions || 0);

    const [errors, setErrors] = useState<Record<string, string>>({});

    // Real-time calculations
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
    const conversionRate = clicks > 0 ? (conversions / clicks) * 100 : 0;

    const determineStatus = (ctrDecimal: number, conv: number) => {
        if (ctrDecimal > 0.03 && conv > 10) {
            return 'winning';
        } else if ((ctrDecimal >= 0.01 && ctrDecimal <= 0.03) || (conv >= 5 && conv <= 10)) {
            return 'testing';
        } else {
            return 'losing';
        }
    };

    const status = determineStatus(ctr / 100, conversions);

    // Validation
    useEffect(() => {
        const newErrors: Record<string, string> = {};

        if (clicks > impressions) {
            newErrors.clicks = 'Clicks cannot exceed impressions';
        }

        if (conversions > clicks) {
            newErrors.conversions = 'Conversions cannot exceed clicks';
        }

        setErrors(newErrors);
    }, [impressions, clicks, conversions]);

    const isValid = Object.keys(errors).length === 0 &&
        impressions >= 0 &&
        clicks >= 0 &&
        conversions >= 0;

    const hasChanges =
        impressions !== (currentPerformance.impressions || 0) ||
        clicks !== (currentPerformance.clicks || 0) ||
        conversions !== (currentPerformance.conversions || 0);

    const handleSave = async () => {
        if (!isValid || !hasChanges) return;

        const success = await updatePerformance(creativeId, {
            impressions,
            clicks,
            conversions
        });

        if (success) {
            onSave();
        }
    };

    return (
        <div className="space-y-6">
            {/* Input Fields */}
            <div className="space-y-4">
                {/* Impressions */}
                <Input
                    label="Impressions*"
                    id="impressions"
                    type="number"
                    min="0"
                    value={impressions}
                    onChange={(e) => setImpressions(Math.max(0, parseInt(e.target.value) || 0))}
                    error={undefined}
                />

                {/* Clicks */}
                <Input
                    label="Clicks*"
                    id="clicks"
                    type="number"
                    min="0"
                    max={impressions}
                    value={clicks}
                    onChange={(e) => setClicks(Math.max(0, parseInt(e.target.value) || 0))}
                    error={errors.clicks}
                />

                {/* Conversions */}
                <Input
                    label="Conversions*"
                    id="conversions"
                    type="number"
                    min="0"
                    max={clicks}
                    value={conversions}
                    onChange={(e) => setConversions(Math.max(0, parseInt(e.target.value) || 0))}
                    error={errors.conversions}
                />
            </div>

            {/* Calculated Metrics */}
            <div className="border-t border-slate-100 pt-6 space-y-4">
                <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                    Calculated Metrics
                </h4>

                <div className="grid grid-cols-2 gap-4">
                    {/* CTR */}
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                        <p className="text-xs text-slate-500 mb-1 font-medium">CTR (Click-Through Rate)</p>
                        <p className="text-2xl font-black text-slate-900">
                            {ctr.toFixed(2)}%
                        </p>
                    </div>

                    {/* Conversion Rate */}
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                        <p className="text-xs text-slate-500 mb-1 font-medium">Conversion Rate</p>
                        <p className="text-2xl font-black text-slate-900">
                            {conversionRate.toFixed(2)}%
                        </p>
                    </div>
                </div>

                {/* Status Badge */}
                <div className="flex items-center justify-between bg-slate-50 p-4 rounded-xl border border-slate-100">
                    <p className="text-sm font-medium text-slate-600">Performance Status</p>
                    <StatusBadge status={status} size="lg" />
                </div>

                {/* Winning Creative Note */}
                {status === 'winning' && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-start gap-3">
                        <span className="text-xl">🎓</span>
                        <p className="text-sm text-emerald-800 font-medium leading-relaxed">
                            <strong>Excellent!</strong> This creative meets the winning criteria and will be automatically saved to AI training data to improve future generations.
                        </p>
                    </div>
                )}
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
                <Button
                    variant="outline"
                    onClick={onCancel}
                    disabled={isSaving}
                >
                    Cancel
                </Button>

                <Button
                    variant={status === 'winning' ? 'primary' : 'secondary'}
                    onClick={handleSave}
                    disabled={!isValid || !hasChanges || isSaving}
                    className="flex items-center gap-2"
                >
                    {isSaving ? (
                        <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Saving...
                        </>
                    ) : (
                        'Save Performance'
                    )}
                </Button>
            </div>
        </div>
    );
}
