import React, { useState } from 'react';
import { Badge, Button } from '@/components/shared/ui/UIComponents';
import { Cpu, ChevronDown, ChevronUp, Copy, Sparkles, Sliders } from 'lucide-react';
import { CreativeDNA } from '@/services/storage/types';
import { showToast } from '@/utils/toast';

interface AIParametersCardProps {
    dna: CreativeDNA;
}

export function AIParametersCard({ dna }: AIParametersCardProps) {
    const [isPromptExpanded, setIsPromptExpanded] = useState(false);

    // Guard clause: Only show for AI generated content with params
    if (dna.source !== 'ai_generated' || !dna.ai_params) {
        return null;
    }

    const ai = dna.ai_params;

    const handleCopy = () => {
        navigator.clipboard.writeText(ai.prompt);
        showToast.success('Prompt copied to clipboard');
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div>
                <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-indigo-500" />
                    AI Generation Parameters
                </h3>
            </div>

            {/* Model Info */}
            <div className="flex items-center gap-4 p-4 bg-indigo-50 border border-indigo-100 rounded-2xl">
                <div className="p-2 bg-indigo-100 text-indigo-600 rounded-xl">
                    <Sparkles className="w-5 h-5" />
                </div>
                <div>
                    <p className="text-[10px] font-bold text-indigo-400 uppercase tracking-widest mb-0.5">Generation Model</p>
                    <p className="text-sm font-black text-indigo-900">{ai.model}</p>
                </div>
            </div>

            {/* Prompt */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Prompt Engineering</p>
                    <div className="flex gap-2">
                        <button
                            onClick={handleCopy}
                            className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 transition-colors"
                        >
                            <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                            onClick={() => setIsPromptExpanded(!isPromptExpanded)}
                            className="text-xs font-bold text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors"
                        >
                            {isPromptExpanded ? (
                                <>Collapse <ChevronUp className="w-3 h-3" /></>
                            ) : (
                                <>Expand <ChevronDown className="w-3 h-3" /></>
                            )}
                        </button>
                    </div>
                </div>

                <div className={`
             relative bg-slate-900 text-slate-300 rounded-2xl p-6 font-mono text-xs leading-relaxed border border-slate-800 shadow-inner
             transition-all duration-300 ease-in-out
             ${isPromptExpanded ? 'max-h-[500px] overflow-y-auto' : 'max-h-[120px] overflow-hidden'}
        `}>
                    {/* Gradient Overlay when collapsed */}
                    {!isPromptExpanded && (
                        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-900 to-transparent pointer-events-none" />
                    )}
                    {ai.prompt}
                </div>
            </div>

            {/* Settings Grid */}
            {ai.settings && Object.keys(ai.settings).length > 0 && (
                <div className="pt-6 border-t border-slate-100">
                    <div className="flex items-center gap-2 mb-4">
                        <Sliders className="w-4 h-4 text-slate-400" />
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                            Technical Settings
                        </p>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {Object.entries(ai.settings).map(([key, value]) => (
                            <div key={key} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">{key}</span>
                                <span className="font-mono text-xs text-slate-900 font-bold block truncate" title={String(value)}>
                                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
