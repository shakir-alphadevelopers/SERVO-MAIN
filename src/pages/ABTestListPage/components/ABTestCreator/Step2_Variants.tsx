import React, { useState } from 'react';
import { CreateABTestInput } from '@/types';
import { ValidationErrors } from '@/utils/validation';
import { ArrowLeftRight, X } from 'lucide-react';
import CreativePicker from './CreativePicker';
import { useWorkspace } from '@/hooks/useWorkspace';
import { getCreative } from '@/services/creatives/getCreatives';
// Note: We might want to pass full objects to parent instead of just IDs to avoid re-fetching 
// for preview, but strictly for input state we assume IDs.
// For UI, we might need a small helper to get creative details or pass them up.
// For now, let's just use the IDs and fetch/display if selected.
// ACTUALLY: The picker shows previews. Step 2 shows what is selected.

// To show selected previews without re-fetching, 
// we can rely on the creative picker OR fetch them here.
// But better UX: Picker is a modal or inline?
// Design: Two boxes "Variant A" and "Variant B". Click to open picker.

interface Props {
    data: Partial<CreateABTestInput>;
    onChange: (updates: Partial<CreateABTestInput>) => void;
    errors: ValidationErrors;
}

export default function Step2_Variants({ data, onChange, errors }: Props) {
    const [activeSlot, setActiveSlot] = useState<'A' | 'B' | null>(null);

    const handleSelect = (creativeId: string) => {
        if (activeSlot === 'A') {
            onChange({ variantAId: creativeId });
        } else if (activeSlot === 'B') {
            onChange({ variantBId: creativeId });
        }
        setActiveSlot(null);
    };

    const handleSwap = () => {
        onChange({
            variantAId: data.variantBId,
            variantBId: data.variantAId
        });
    };

    return (
        <div className="step-content">
            <h3 className="step-title">Choose Variants</h3>
            <p className="step-desc">Select two different creatives to test against each other.</p>

            {errors.variants && (
                <div className="bg-red-50 text-red-600 p-3 rounded-lg text-sm mb-4 border border-red-100">
                    {errors.variants}
                </div>
            )}

            <div className="flex items-center gap-4 mb-6">
                <div className="flex-1">
                    <label className="mb-2 block text-sm font-bold text-gray-700">Variant A</label>
                    <div
                        className={`border-2 border-dashed rounded-xl p-4 h-48 flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors ${data.variantAId ? 'border-solid border-indigo-200 bg-indigo-50' : 'border-gray-200'}`}
                        onClick={() => setActiveSlot('A')}
                    >
                        {data.variantAId ? (
                            <div className="text-center">
                                <div className="text-indigo-600 font-bold mb-1">Selected</div>
                                <div className="text-xs text-gray-500">{data.variantAId}</div>
                                {/* Ideally we show thumbnail here. */}
                            </div>
                        ) : (
                            <div className="text-gray-400 font-medium">+ Select Creative</div>
                        )}
                    </div>
                    {errors.variantA && <p className="text-xs text-red-500 mt-1">{errors.variantA}</p>}
                </div>

                <button
                    className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600"
                    onClick={handleSwap}
                    title="Swap Variants"
                >
                    <ArrowLeftRight size={20} />
                </button>

                <div className="flex-1">
                    <label className="mb-2 block text-sm font-bold text-gray-700">Variant B</label>
                    <div
                        className={`border-2 border-dashed rounded-xl p-4 h-48 flex items-center justify-center cursor-pointer hover:bg-gray-50 transition-colors ${data.variantBId ? 'border-solid border-indigo-200 bg-indigo-50' : 'border-gray-200'}`}
                        onClick={() => setActiveSlot('B')}
                    >
                        {data.variantBId ? (
                            <div className="text-center">
                                <div className="text-indigo-600 font-bold mb-1">Selected</div>
                                <div className="text-xs text-gray-500">{data.variantBId}</div>
                            </div>
                        ) : (
                            <div className="text-gray-400 font-medium">+ Select Creative</div>
                        )}
                    </div>
                    {errors.variantB && <p className="text-xs text-red-500 mt-1">{errors.variantB}</p>}
                </div>
            </div>

            {activeSlot && (
                <div className="fixed inset-0 z-[150] bg-black/50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl w-full max-w-3xl h-[80vh] flex flex-col shadow-2xl overflow-hidden">
                        <div className="p-4 border-b flex justify-between items-center bg-gray-50">
                            <h3 className="font-bold">Select Variant {activeSlot}</h3>
                            <button onClick={() => setActiveSlot(null)}><X size={20} className="text-gray-500" /></button>
                        </div>
                        <div className="p-6 overflow-y-auto flex-1 bg-white">
                            <CreativePicker
                                selectedId={activeSlot === 'A' ? data.variantAId : data.variantBId}
                                excludeId={activeSlot === 'A' ? data.variantBId : data.variantAId}
                                onSelect={handleSelect}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
