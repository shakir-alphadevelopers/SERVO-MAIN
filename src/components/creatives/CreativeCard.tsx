import React, { useState } from 'react';
import { Button, Badge } from '@/components/shared/ui/UIComponents';
import { Dna, TrendingUp, MousePointer, Eye, MoreHorizontal, Download, Trash2, Edit } from 'lucide-react';
import { DNAModal } from './dna/DNAModal';
import { showToast } from '@/utils/toast';

interface CreativeCardProps {
    creative: {
        id: string;
        thumbnail_url: string;
        name: string;
        performance_status?: 'winning' | 'testing' | 'losing';
        ctr?: number;
        conversions?: number;
        // Optional additional details for full display
        impressions?: number;
        clicks?: number;
    };
    onDelete?: (id: string) => void;
    onEdit?: (id: string) => void;
    onDownload?: (url: string) => void;
    onPreview?: (url: string) => void;
}

export function CreativeCard({ creative, onDelete, onEdit, onDownload, onPreview }: CreativeCardProps) {
    const [showDNAModal, setShowDNAModal] = useState(false);

    const getStatusBadge = () => {
        switch (creative.performance_status) {
            case 'winning':
                return <Badge variant="success" size="sm" glow>🏆 Winning</Badge>;
            case 'losing':
                return <Badge variant="danger" size="sm">📉 Losing</Badge>;
            case 'testing':
                return <Badge variant="warning" size="sm">⚡ Testing</Badge>;
            default:
                return null;
        }
    };

    return (
        <>
            <div className="group bg-white rounded-3xl border border-slate-100 shadow-sm hover:shadow-xl transition-all duration-300 overflow-hidden hover-lift flex flex-col h-full">
                {/* Thumbnail Area */}
                <div
                    className="aspect-video relative bg-slate-100 overflow-hidden cursor-pointer"
                    onClick={() => setShowDNAModal(true)}
                >
                    <img
                        src={creative.thumbnail_url}
                        alt={creative.name}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        loading="lazy"
                    />

                    {/* Status Badge Overlay */}
                    <div className="absolute top-3 right-3 z-10">
                        {getStatusBadge()}
                    </div>

                    {/* Quick Actions Overlay */}
                    <div className="absolute inset-0 bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center gap-2">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (onPreview) onPreview(creative.thumbnail_url);
                                else window.open(creative.thumbnail_url, '_blank');
                            }}
                            className="shadow-lg transform translate-y-4 group-hover:translate-y-0 transition-transform duration-300"
                        >
                            <Eye className="w-4 h-4 mr-2" /> View
                        </Button>
                    </div>
                </div>

                {/* Content Area */}
                <div className="p-5 flex flex-col flex-1">
                    <div className="flex justify-between items-start mb-3">
                        <h3 className="font-bold text-slate-900 text-sm line-clamp-2 leading-snug flex-1 mr-2" title={creative.name}>
                            {creative.name}
                        </h3>
                        {/* Simple Menu Trigger (mockup for now if needed, or kept simple) */}
                        <button className="text-slate-300 hover:text-slate-600 transition-colors">
                            <MoreHorizontal className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Quick Stats Grid */}
                    <div className="grid grid-cols-2 gap-3 mb-4 mt-auto">
                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                            <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                                <TrendingUp className="w-3 h-3" /> CTR
                            </div>
                            <div className="font-black text-slate-700 text-sm">
                                {creative.ctr ? `${(creative.ctr * 100).toFixed(2)}%` : '--'}
                            </div>
                        </div>
                        <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                            <div className="flex items-center gap-1.5 text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                                <MousePointer className="w-3 h-3" /> Conv.
                            </div>
                            <div className="font-black text-slate-700 text-sm">
                                {creative.conversions ?? '--'}
                            </div>
                        </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-4 border-t border-slate-50 flex items-center justify-between text-slate-300">
                        <div className="flex gap-1">
                            {onEdit && (
                                <button onClick={() => onEdit(creative.id)} className="p-1.5 hover:bg-slate-50 hover:text-indigo-600 rounded-lg transition-colors" title="Edit">
                                    <Edit className="w-3.5 h-3.5" />
                                </button>
                            )}
                            {onDownload && (
                                <button onClick={() => onDownload(creative.thumbnail_url)} className="p-1.5 hover:bg-slate-50 hover:text-indigo-600 rounded-lg transition-colors" title="Download">
                                    <Download className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {onDelete && (
                            <button onClick={() => onDelete(creative.id)} className="p-1.5 hover:bg-rose-50 hover:text-rose-500 rounded-lg transition-colors" title="Delete">
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* DNA Modal Portal */}
            {showDNAModal && (
                <DNAModal
                    // Fallback: If ID is not an asset ID (e.g. random firestore ID), try to extract from URL
                    creativeId={
                        // Try to find 'asset_TIMESTAMP' pattern in url or id
                        creative.id.startsWith('asset_') ? creative.id :
                            (creative.thumbnail_url?.match(/asset_\d+/) || [])[0] || creative.id
                    }
                    onClose={() => setShowDNAModal(false)}
                    isOpen={showDNAModal}
                />
            )}
        </>
    );
}
