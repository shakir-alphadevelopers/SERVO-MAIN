import React from 'react';
import { CreateABTestInput } from '@/types';
import { ValidationErrors } from '@/utils/validation';
import { getDateRangePresets, calculateDuration, isValidDateRange } from '@/utils/dateHelpers';
import { Calendar } from 'lucide-react';
import { format } from 'date-fns';

interface Props {
    data: Partial<CreateABTestInput>;
    onChange: (updates: Partial<CreateABTestInput>) => void;
    errors: ValidationErrors;
}

export default function Step4_Duration({ data, onChange, errors }: Props) {
    const presets = getDateRangePresets();

    const handlePreset = (presetKey: string) => {
        // @ts-ignore
        const preset = presets[presetKey];
        if (preset) {
            onChange({
                startDate: preset.startDate,
                endDate: preset.endDate
            });
        }
    };

    // Convert Date objects to YYYY-MM-DD for input
    const startDateStr = data.startDate ? format(data.startDate, 'yyyy-MM-dd') : '';
    const endDateStr = data.endDate ? format(data.endDate, 'yyyy-MM-dd') : '';

    const handleDateChange = (field: 'startDate' | 'endDate', value: string) => {
        if (!value) return;
        const date = new Date(value);
        onChange({ [field]: date });
    };

    const currentDuration = data.startDate && data.endDate ? calculateDuration(data.startDate, data.endDate) : 0;

    return (
        <div className="step-content">
            <h3 className="step-title">Test Duration</h3>
            <p className="step-desc">How long should this test run?</p>

            <div className="flex gap-3 mb-8">
                {Object.entries(presets).map(([key, preset]) => (
                    <button
                        key={key}
                        className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg text-sm font-medium text-gray-700 transition-colors"
                        onClick={() => handlePreset(key)}
                    >
                        {preset.label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-2 gap-6">
                <div className="form-group">
                    <label>Start Date</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-3 text-gray-400" size={16} />
                        <input
                            type="date"
                            value={startDateStr}
                            onChange={(e) => handleDateChange('startDate', e.target.value)}
                            className={`pl-10 ${errors.startDate ? 'border-red-500' : ''}`}
                        />
                    </div>
                    {errors.startDate && <p className="text-xs text-red-500 mt-1">{errors.startDate}</p>}
                </div>

                <div className="form-group">
                    <label>End Date</label>
                    <div className="relative">
                        <Calendar className="absolute left-3 top-3 text-gray-400" size={16} />
                        <input
                            type="date"
                            value={endDateStr}
                            onChange={(e) => handleDateChange('endDate', e.target.value)}
                            className={`pl-10 ${errors.endDate ? 'border-red-500' : ''}`}
                            min={startDateStr} // Ensure end date can't be before start (native constraint)
                        />
                    </div>
                    {errors.endDate && <p className="text-xs text-red-500 mt-1">{errors.endDate}</p>}
                </div>
            </div>

            {errors.dateRange && <p className="text-center text-red-500 font-medium">{errors.dateRange}</p>}
            {errors.duration && <p className="text-center text-amber-600 font-medium">{errors.duration}</p>}

            {currentDuration > 0 && !errors.dateRange && (
                <div className="text-center mt-4">
                    <span className="inline-block px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold uppercase">
                        Duration: {currentDuration} Days
                    </span>
                </div>
            )}
        </div>
    );
}
