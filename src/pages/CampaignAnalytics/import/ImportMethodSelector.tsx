import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, FileText, Globe } from 'lucide-react';
import type { AdPlatform } from '@/services/storage/types';

interface ImportMethodSelectorProps {
    platform: AdPlatform;
    onSelect: (method: 'csv' | 'api') => void;
    onBack: () => void;
}

export default function ImportMethodSelector({ platform, onSelect, onBack }: ImportMethodSelectorProps) {
    return (
        <div className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
                <Button variant="ghost" size="sm" onClick={onBack} className="-ml-3 gap-1">
                    <ArrowLeft className="w-4 h-4" /> Back
                </Button>
            </div>

            <p className="text-sm text-gray-600">
                How would you like to import data from {platform.charAt(0).toUpperCase() + platform.slice(1)}?
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card
                    className="cursor-pointer hover:border-indigo-500 hover:shadow-md transition-all border-2 border-slate-200"
                    onClick={() => onSelect('csv')}
                >
                    <div className="p-6">
                        <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center mb-4 text-2xl">
                            <FileText className="w-6 h-6 text-green-600" />
                        </div>
                        <h3 className="font-semibold text-lg mb-1">Upload CSV</h3>
                        <p className="text-sm text-gray-600">
                            Import a performance report exported directly from Ads Manager.
                        </p>
                    </div>
                </Card>

                <Card
                    className="cursor-pointer hover:border-indigo-500 hover:shadow-md transition-all border-2 border-slate-200 opacity-60 hover:opacity-80"
                    onClick={() => onSelect('api')}
                >
                    <div className="p-6">
                        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 text-2xl">
                            <Globe className="w-6 h-6 text-blue-600" />
                        </div>
                        <h3 className="font-semibold text-lg mb-1">Connect API</h3>
                        <p className="text-sm text-gray-600">
                            Sync directly with {platform.charAt(0).toUpperCase() + platform.slice(1)} API.
                        </p>
                        <span className="inline-block mt-2 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
                            Coming in Phase 10.2
                        </span>
                    </div>
                </Card>
            </div>
        </div>
    );
}
