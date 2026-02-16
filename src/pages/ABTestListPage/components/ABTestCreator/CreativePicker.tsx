import React from 'react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { useCreatives } from '@/hooks/useCreatives';
import { Loader2, Check } from 'lucide-react';

interface Props {
    selectedId?: string;
    excludeId?: string;
    onSelect: (creativeId: string) => void;
}

export default function CreativePicker({ selectedId, excludeId, onSelect }: Props) {
    const { workspaceId } = useWorkspace();
    const { creatives, loading, error } = useCreatives(workspaceId || '');

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8">
                <Loader2 className="animate-spin text-indigo-500" size={24} />
            </div>
        );
    }

    if (error) {
        return <div className="text-red-500 p-4">Failed to load creatives.</div>;
    }

    if (creatives.length === 0) {
        return (
            <div className="text-center p-8 text-slate-500 bg-slate-50 rounded-lg">
                No creatives found. Please upload some creatives in the Library first.
            </div>
        );
    }

    return (
        <div className="creative-picker-grid">
            {creatives.map(creative => {
                const isSelected = selectedId === creative.id;
                const isDisabled = excludeId === creative.id;

                return (
                    <div
                        key={creative.id}
                        className={`creative-item ${isSelected ? 'selected' : ''} ${isDisabled ? 'disabled' : ''}`}
                        onClick={() => !isDisabled && onSelect(creative.id)}
                    >
                        <div className="thumb" style={{ backgroundImage: `url(${creative.thumbnail})` }}>
                            {isSelected && (
                                <div className="check-overlay">
                                    <div className="check-circle"><Check size={16} /></div>
                                </div>
                            )}
                        </div>
                        <div className="meta" title={creative.name}>
                            {creative.name}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
