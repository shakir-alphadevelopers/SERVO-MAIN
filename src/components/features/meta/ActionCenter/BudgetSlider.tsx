import React, { useState } from 'react';
import { BudgetParams } from '@/types/actionCenter';

interface BudgetSliderProps {
    params: BudgetParams;
    onChange: (newBudget: number) => void;
    disabled?: boolean;
}

export const BudgetSlider: React.FC<BudgetSliderProps> = ({
    params,
    onChange,
    disabled = false
}) => {
    const { current_budget, new_budget, min_budget, max_budget, currency } = params;
    const [value, setValue] = useState(new_budget);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue = parseFloat(e.target.value);
        setValue(newValue);
        onChange(newValue);
    };

    const changePercent = Math.round(((value - current_budget) / current_budget) * 100);
    const changeColor = changePercent > 0 ? 'text-green-600' : changePercent < 0 ? 'text-red-600' : 'text-gray-600';

    return (
        <div className="space-y-2">
            <div className="flex justify-between text-sm">
                <span className="text-gray-500">Budget adjustment</span>
                <span className={`font-medium ${changeColor}`}>
                    {changePercent > 0 ? '+' : ''}{changePercent}%
                </span>
            </div>

            <input
                type="range"
                min={min_budget}
                max={max_budget}
                value={value}
                onChange={handleChange}
                disabled={disabled}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600 disabled:opacity-50"
            />

            <div className="flex justify-between text-xs text-gray-500">
                <span>{currency}{min_budget}</span>
                <span className="font-medium text-gray-900">{currency}{value}</span>
                <span>{currency}{max_budget}</span>
            </div>

            <div className="flex justify-between text-xs">
                <span className="text-gray-400">Current: {currency}{current_budget}</span>
                <span className="text-blue-600">New: {currency}{value}</span>
            </div>
        </div>
    );
};
