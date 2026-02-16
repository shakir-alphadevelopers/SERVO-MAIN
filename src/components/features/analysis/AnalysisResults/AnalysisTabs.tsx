import React from 'react';
import { motion } from 'framer-motion';
import { Target, BarChart3 } from 'lucide-react';

interface AnalysisTabsProps {
    activeTab: 'insights' | 'raw';
    onTabChange: (tab: 'insights' | 'raw') => void;
    language: 'ENG' | 'LV';
}

export const AnalysisTabs: React.FC<AnalysisTabsProps> = ({ activeTab, onTabChange, language }) => {
    const isLV = language === 'LV';

    const tabs = [
        {
            id: 'insights' as const,
            label: isLV ? 'Dziļie Ieskati' : 'Deep Insights',
            icon: Target
        },
        {
            id: 'raw' as const,
            label: isLV ? 'Neapstrādāti Dati' : 'Raw Data',
            icon: BarChart3
        }
    ];

    return (
        <div className="flex items-center justify-center mb-8">
            <div className="inline-flex bg-white rounded-2xl p-2 shadow-lg border border-slate-200">
                {tabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;

                    return (
                        <motion.button
                            key={tab.id}
                            onClick={() => onTabChange(tab.id)}
                            className={`relative px-6 py-3 rounded-xl font-bold text-sm transition-colors ${isActive
                                ? 'text-white'
                                : 'text-slate-600 hover:text-slate-900'
                                }`}
                            whileHover={{ scale: isActive ? 1 : 1.05 }}
                            whileTap={{ scale: 0.95 }}
                        >
                            {/* Animated background */}
                            {isActive && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-xl shadow-md"
                                    transition={{
                                        type: 'spring',
                                        stiffness: 500,
                                        damping: 30
                                    }}
                                />
                            )}

                            {/* Content */}
                            <span className="relative z-10 flex items-center gap-2">
                                <Icon className="w-4 h-4" />
                                {tab.label}
                            </span>
                        </motion.button>
                    );
                })}
            </div>
        </div>
    );
};
