import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import CampaignCard from './components/CampaignCard';
import FilterBar from './components/FilterBar';
import SearchInput from './components/SearchInput';
import EmptyState from './components/EmptyState';
import LoadingSpinner from './components/LoadingSpinner';
import ErrorDisplay from './components/ErrorDisplay';
import ImportCampaignModal from './import/ImportCampaignModal';
import { useCampaigns } from './hooks/useCampaigns';
import { useFilters } from './hooks/useFilters';

interface CampaignListViewProps {
    workspaceId: string;
    onCampaignSelect: (campaignId: string) => void;
}

export default function CampaignListView({
    workspaceId,
    onCampaignSelect
}: CampaignListViewProps) {
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);

    const { campaigns, loading, error, refresh } = useCampaigns(workspaceId);

    const {
        searchQuery,
        setSearchQuery,
        selectedPlatform,
        setSelectedPlatform,
        selectedStatus,
        setSelectedStatus,
        filteredCampaigns
    } = useFilters(campaigns);

    const handleImportSuccess = () => {
        setIsImportModalOpen(false);
        refresh();
    };

    // Show loading state
    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <LoadingSpinner size="lg" text="Loading campaigns..." />
            </div>
        );
    }

    // Show error state
    if (error) {
        return (
            <ErrorDisplay
                title="Failed to load campaigns"
                message={error}
                onRetry={refresh}
            />
        );
    }

    // Show empty state
    if (campaigns.length === 0) {
        return (
            <>
                <EmptyState
                    icon={Plus}
                    title="No campaigns yet"
                    description="Import your first campaign to start analyzing performance"
                    actionLabel="Import Campaign"
                    onAction={() => setIsImportModalOpen(true)}
                />

                <ImportCampaignModal
                    workspaceId={workspaceId}
                    isOpen={isImportModalOpen}
                    onClose={() => setIsImportModalOpen(false)}
                    onSuccess={handleImportSuccess}
                />
            </>
        );
    }

    return (
        <div className="space-y-6">
            {/* Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-6">
                    <div className="text-sm font-medium text-gray-600">Total Campaigns</div>
                    <div className="text-3xl font-bold mt-2">{campaigns.length}</div>
                </Card>

                <Card className="p-6">
                    <div className="text-sm font-medium text-gray-600">Active</div>
                    <div className="text-3xl font-bold mt-2 text-green-600">
                        {campaigns.filter(c => c.status === 'active').length}
                    </div>
                </Card>

                <Card className="p-6">
                    <div className="text-sm font-medium text-gray-600">Avg ROAS</div>
                    <div className="text-3xl font-bold mt-2 text-blue-600">
                        {campaigns.length > 0
                            ? (campaigns.reduce((sum, c) => sum + (c.performance.roas || 0), 0) / campaigns.length).toFixed(2)
                            : '0.00'}x
                    </div>
                </Card>

                <Card className="p-6">
                    <div className="text-sm font-medium text-gray-600">Total Spend</div>
                    <div className="text-3xl font-bold mt-2">
                        ${campaigns.reduce((sum, c) => sum + (c.performance.spend || 0), 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </div>
                </Card>
            </div>

            {/* Filters & Search */}
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                    <SearchInput
                        value={searchQuery}
                        onChange={setSearchQuery}
                        placeholder="Search campaigns..."
                    />
                </div>

                <FilterBar
                    selectedPlatform={selectedPlatform}
                    onPlatformChange={setSelectedPlatform}
                    selectedStatus={selectedStatus}
                    onStatusChange={setSelectedStatus}
                />

                <Button
                    onClick={() => setIsImportModalOpen(true)}
                    className="gap-2"
                >
                    <Plus className="w-4 h-4" />
                    Import Campaign
                </Button>
            </div>

            {/* Campaign Grid */}
            {filteredCampaigns.length === 0 ? (
                <Card className="p-12 text-center">
                    <p className="text-gray-600">
                        No campaigns match your filters
                    </p>
                    <Button
                        variant="link"
                        onClick={() => {
                            setSearchQuery('');
                            setSelectedPlatform(null);
                            setSelectedStatus(null);
                        }}
                        className="mt-2"
                    >
                        Clear filters
                    </Button>
                </Card>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                    {filteredCampaigns.map(campaign => (
                        <CampaignCard
                            key={campaign.id}
                            campaign={campaign}
                            onClick={() => onCampaignSelect(campaign.id)}
                        />
                    ))}
                </div>
            )}

            {/* Import Modal */}
            <ImportCampaignModal
                workspaceId={workspaceId}
                isOpen={isImportModalOpen}
                onClose={() => setIsImportModalOpen(false)}
                onSuccess={handleImportSuccess}
            />
        </div>
    );
}
