import React from 'react';
import { Badge } from '@/components/shared/ui/UIComponents';
import { Eye, Palette, Layout, Type, Users, Smile } from 'lucide-react';
import { CreativeDNA } from '@/services/storage/types';

interface VisualAnalysisCardProps {
    dna: CreativeDNA;
}

export function VisualAnalysisCard({ dna }: VisualAnalysisCardProps) {
    const visual = dna.visual_dna;

    if (!visual) {
        return (
            <div className="text-center py-8 text-slate-500">
                Visual analysis data not available
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Eye className="w-5 h-5 text-indigo-500" />
                    Visual Analysis
                </h3>
            </div>

            {/* Dominant Colors */}
            {visual.dominant_colors && visual.dominant_colors.length > 0 && (
                <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <Palette className="w-4 h-4" />
                        Dominant Colors
                    </h4>
                    <div className="flex gap-3">
                        {visual.dominant_colors.map((color, i) => (
                            <div key={i} className="text-center group">
                                <div
                                    className="w-16 h-16 rounded-2xl border border-slate-200 shadow-sm mb-2 transition-transform group-hover:scale-105"
                                    style={{ backgroundColor: color }}
                                />
                                <p className="text-[10px] font-mono text-slate-500 uppercase">
                                    {color}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Composition & Style */}
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <Layout className="w-4 h-4" />
                        Composition
                    </h4>
                    <div className="flex flex-wrap gap-2">
                        <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold capitalize">
                            {visual.composition?.replace(/_/g, ' ') || 'Unknown'}
                        </span>
                    </div>
                </div>

                <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <Type className="w-4 h-4" />
                        Style
                    </h4>
                    <div className="flex flex-wrap gap-2">
                        <span className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold capitalize">
                            {visual.style || 'Unknown'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Text Ratio */}
            {visual.text_ratio !== undefined && (
                <div>
                    <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-3">
                        Text Density
                    </h4>
                    <div className="flex items-center gap-4">
                        <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
                            <div
                                className="bg-indigo-500 h-3 rounded-full transition-all"
                                style={{ width: `${visual.text_ratio * 100}%` }}
                            />
                        </div>
                        <span className="text-sm font-black text-slate-700">
                            {(visual.text_ratio * 100).toFixed(0)}%
                        </span>
                    </div>
                </div>
            )}

            {/* Faces & Emotion */}
            {visual.faces_detected !== undefined && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                    <div>
                        <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                            <Users className="w-4 h-4" />
                            Faces Detected
                        </h4>
                        <p className="text-2xl font-black text-slate-900">
                            {visual.faces_detected}
                        </p>
                    </div>

                    {visual.emotion && (
                        <div>
                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 flex items-center gap-2">
                                <Smile className="w-4 h-4" />
                                Key Emotion
                            </h4>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold capitalize">
                                {visual.emotion}
                            </span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
