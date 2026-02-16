import React, { useState } from 'react';
import CampaignListView from './CampaignListView';
import CampaignDetailView from './CampaignDetailView';

// Hardcoded workspace for now, or passed from App
const WORKSPACE_ID = 'kevinsdanks';

export default function CampaignAnalyticsPage() {
    const [currentView, setCurrentView] = useState<'list' | 'detail'>('list');
    const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(null);

    const handleCampaignSelect = (campaignId: string) => {
        setSelectedCampaignId(campaignId);
        setCurrentView('detail');
    };

    const handleBackToList = () => {
        setSelectedCampaignId(null);
        setCurrentView('list');
    };

    return (
        <div className="min-h-screen bg-slate-50 p-6 lg:p-8">
            {currentView === 'list' && (
                <>
                    <div className="mb-8">
                        <h1 className="text-2xl font-bold text-gray-900">Campaign Analytics</h1>
                        <p className="text-gray-600 mt-1">
                            Analyze performance across Meta, Google, TikTok, and LinkedIn
                        </p>
                    </div>

                    <CampaignListView
                        workspaceId={WORKSPACE_ID}
                        onCampaignSelect={handleCampaignSelect}
                    />
                </>
            )}

            {currentView === 'detail' && selectedCampaignId && (
                <CampaignDetailView
                    workspaceId={WORKSPACE_ID}
                    campaignId={selectedCampaignId}
                    onBack={handleBackToList}
                />
            )}
        </div>
    );
}
