import React from 'react';
import { CreateABTestInput } from '@/types';
import { ValidationErrors } from '@/utils/validation';

interface Props {
    data: Partial<CreateABTestInput>;
    onChange: (updates: Partial<CreateABTestInput>) => void;
    errors: ValidationErrors;
}

export default function Step1_Details({ data, onChange, errors }: Props) {
    return (
        <div className="step-content">
            <h3 className="step-title">Test Details</h3>
            <p className="step-desc">Give your test a clear name and description.</p>

            <div className="form-group">
                <label>Test Name <span className="text-red-500">*</span></label>
                <input
                    type="text"
                    placeholder="e.g. Summer Sale - Headline Variant A vs B"
                    value={data.name || ''}
                    onChange={e => onChange({ name: e.target.value })}
                    className={errors.name ? 'border-red-500' : ''}
                    maxLength={100}
                />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                <div className="char-count">{(data.name?.length || 0)}/100</div>
            </div>

            <div className="form-group">
                <label>Description (Optional)</label>
                <textarea
                    placeholder="What is the goal of this test? What hypothesis are you testing?"
                    value={data.description || ''}
                    onChange={e => onChange({ description: e.target.value })}
                    className={errors.description ? 'border-red-500' : ''}
                    maxLength={500}
                />
                <div className="char-count">{(data.description?.length || 0)}/500</div>
            </div>
        </div>
    );
}
