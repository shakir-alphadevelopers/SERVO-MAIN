import React from 'react';
import { Sparkles, ArrowRight, Clock, CheckCircle } from 'lucide-react';

interface BetaCardProps {
    status: 'none' | 'pending' | 'approved' | 'rejected';
    onApply: () => void;
    className?: string;
}

export const BetaCard: React.FC<BetaCardProps> = ({ status, onApply, className }) => {
    // Config based on status
    const getContent = () => {
        switch (status) {
            case 'approved':
                return {
                    title: "Beta Access Unlocked",
                    desc: "You have full access to all Beta features. Enjoy existing Pilot features and help shape the future.",
                    action: null,
                    icon: <CheckCircle className="w-6 h-6 text-emerald-500" />,
                    bg: "bg-emerald-50/50 border-emerald-100"
                };
            case 'pending':
                return {
                    title: "Application Under Review",
                    desc: "We've received your request. Our team reviews applications weekly. We'll email you as soon as a spot opens up.",
                    action: (
                        <div className="flex items-center gap-2 text-indigo-600 font-black text-xs uppercase tracking-widest bg-indigo-50 px-4 py-2 rounded-lg">
                            <Clock className="w-4 h-4" />
                            In Review
                        </div>
                    ),
                    icon: <Clock className="w-6 h-6 text-indigo-500" />,
                    bg: "bg-indigo-50/30 border-indigo-100"
                };
            case 'rejected':
                return {
                    title: "Beta Access (Limited)",
                    desc: "Didn't make it this time? We open new spots periodically. Feel free to update your application or try again later.",
                    action: (
                        <button
                            onClick={onApply}
                            className="group flex items-center gap-2 text-slate-900 font-black text-xs uppercase tracking-widest hover:text-indigo-600 transition-colors"
                        >
                            Re-apply
                            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </button>
                    ),
                    icon: <Sparkles className="w-6 h-6 text-slate-400" />,
                    bg: "bg-slate-50 border-slate-200"
                };
            default: // none
                return {
                    title: "Private Beta Access",
                    desc: (
                        <ul className="space-y-2 text-xs text-slate-500 font-medium leading-relaxed mt-2 list-disc pl-4">
                            <li>Early access to the latest updates and upcoming features</li>
                            <li>Exclusive beta-only pricing and early adopter benefits during the beta period</li>
                            <li>Direct influence on product direction, features, and overall experience</li>
                            <li>We expect honest feedback and fast bug reports</li>
                            <li>Beta users always receive priority perks and bonuses</li>
                            <li>Limited number of beta spots available</li>
                        </ul>
                    ),
                    action: (
                        <div className="flex flex-col gap-3 w-full">
                            <button
                                onClick={onApply}
                                className="w-full py-3 bg-slate-900 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-indigo-600 shadow-lg hover:shadow-indigo-500/20 transition-all flex items-center justify-center gap-2"
                            >
                                <Sparkles className="w-4 h-4" />
                                Apply for Beta
                            </button>
                            <p className="text-[10px] text-slate-400 font-semibold text-center italic">
                                We'll review your application and get in touch shortly.
                            </p>
                        </div>
                    ),
                    icon: <Sparkles className="w-6 h-6 text-indigo-500" />,
                    bg: "liquid-glass-premium"
                };
        }
    };

    const content = getContent();

    return (
        <div className={`relative p-8 rounded-[2.5rem] border ${content.bg} ${className}`}>

            {status === 'none' && (
                <div className="absolute -top-4 right-8 bg-indigo-500 text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg">
                    Limited Spots
                </div>
            )}

            <div className="flex items-start gap-4 mb-4">
                <div className="p-3 bg-white rounded-2xl shadow-sm">
                    {content.icon}
                </div>
                <div>
                    <h3 className="text-xl font-black text-slate-900 mb-2">{content.title}</h3>
                    <div className="text-sm text-slate-500 font-medium leading-relaxed max-w-lg">
                        {content.desc}
                    </div>
                </div>
            </div>

            {content.action && (
                <div className="mt-6 flex justify-end">
                    {content.action}
                </div>
            )}
        </div>
    );
};
