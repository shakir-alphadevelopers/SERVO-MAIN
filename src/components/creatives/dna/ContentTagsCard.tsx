import React from 'react';
import { Badge } from '@/components/shared/ui/UIComponents';
import { Briefcase, Users, Zap, Target, Sun, Tag } from 'lucide-react';
import { CreativeDNA } from '@/services/storage/types';

interface ContentTagsCardProps {
    dna: CreativeDNA;
}

export function ContentTagsCard({ dna }: ContentTagsCardProps) {
    // Use either content_tags or fallbacks (some fields might be undefined)
    const tags = dna.content_tags;

    if (!tags) {
        return (
            <div className="text-center py-8 text-slate-500">
                Content tags not analyzed for this creative.
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                    <Tag className="w-5 h-5 text-indigo-500" />
                    Content Tags
                </h3>
            </div>

            <div className="grid gap-4">
                {tags.product && (
                    <TagRow
                        icon={<Briefcase className="w-5 h-5 text-blue-500" />}
                        label="Product"
                        value={tags.product}
                    />
                )}

                {tags.audience && (
                    <TagRow
                        icon={<Users className="w-5 h-5 text-purple-500" />}
                        label="Target Audience"
                        value={tags.audience}
                    />
                )}

                {tags.tone && (
                    <TagRow
                        icon={<Zap className="w-5 h-5 text-amber-500" />}
                        label="Tone of Voice"
                        value={tags.tone}
                    />
                )}

                {tags.cta && (
                    <TagRow
                        icon={<Target className="w-5 h-5 text-rose-500" />}
                        label="Call to Action"
                        value={tags.cta}
                    />
                )}

                {tags.theme && (
                    <TagRow
                        icon={<Sun className="w-5 h-5 text-orange-500" />}
                        label="Visual Theme"
                        value={tags.theme}
                    />
                )}

                {tags.keywords && tags.keywords.length > 0 && (
                    <div className="pt-4 border-t border-slate-100">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">
                            Detected Keywords
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {tags.keywords.map((keyword, i) => (
                                <Badge key={i} variant="default" size="sm">
                                    {keyword}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

// Helper component
function TagRow({
    icon,
    label,
    value
}: {
    icon: React.ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-2xl hover:bg-white hover:border-slate-200 hover:shadow-sm transition-all">
            <div className="p-2 bg-white rounded-xl shadow-sm">
                {icon}
            </div>
            <div className="flex-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">{label}</p>
                <p className="text-sm font-bold text-slate-900">{value}</p>
            </div>
        </div>
    );
}
