import React from 'react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import CampaignHeader from './components/CampaignHeader';
import SummaryCards from './components/SummaryCards';
import LoadingSpinner from './components/LoadingSpinner';
import ErrorDisplay from './components/ErrorDisplay';
import OverviewTab from './tabs/OverviewTab';
import CreativesTab from './tabs/CreativesTab';
import TextVariantsTab from './tabs/TextVariantsTab';
import InsightsTab from './tabs/InsightsTab';
import { useCampaignDetail } from './hooks/useCampaignDetail';

interface CampaignDetailViewProps {
    workspaceId: string;
    campaignId: string;
    onBack: () => void;
}

export default function CampaignDetailView({ workspaceId, campaignId, onBack }: CampaignDetailViewProps) {
    const { detail, loading, error, refresh } = useCampaignDetail(workspaceId, campaignId);
    const [activeTab, setActiveTab] = React.useState('overview');

    if (loading) {
        return (
            <div className="flex items-center justify-center h-screen">
                <LoadingSpinner size="lg" text="Loading campaign details..." />
            </div>
        );
    }

    if (error || !detail) {
        return (
            <ErrorDisplay
                title="Failed to load campaign"
                message={error || 'Campaign not found'}
                onRetry={refresh}
            />
        );
    }

    return (
        <div className="space-y-6 pb-12">
            {/* Header */}
            <CampaignHeader
                config={detail.config}
                metadata={detail.metadata}
                onBack={onBack}
            />

            {/* Summary Metrics */}
            <SummaryCards performance={detail.performance.overall} />

            {/* Detail Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="mb-6">
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="creatives">Creatives</TabsTrigger>
                    <TabsTrigger value="texts">Text Variants</TabsTrigger>
                    <TabsTrigger value="insights">AI Insights</TabsTrigger>
                </TabsList>

                <TabsContent value="overview">
                    <OverviewTab
                        performance={detail.performance}
                        config={detail.config}
                    />
                </TabsContent>

                <TabsContent value="creatives">
                    <CreativesTab
                        creatives={detail.creatives}
                        performance={detail.performance.by_creative}
                    />
                </TabsContent>

                <TabsContent value="texts">
                    <TextVariantsTab
                        textVariants={detail.text_variants}
                        platform={detail.metadata.platform}
                        performance={detail.performance.by_text_variant}
                    />
                </TabsContent>

                <TabsContent value="insights">
                    <InsightsTab
                        insights={detail.insights}
                        platform={detail.metadata.platform}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
}
