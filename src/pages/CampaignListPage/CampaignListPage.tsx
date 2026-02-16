import React, { useState, useMemo } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { useCampaigns } from '@/hooks/useCampaigns';
import { useUserProfile } from '@/hooks/useUserProfile';
import { createCampaign, deleteCampaign } from '@/services/campaigns';
import { CampaignFilters as FilterType, CreateCampaignInput } from '@/types/campaign';
import { toast } from 'sonner';

import { CampaignFilters } from './components/CampaignFilters';
import { CampaignCard } from './components/CampaignCard';
import { CreateCampaignModal } from './components/CreateCampaignModal';
import { EmptyState } from './components/EmptyState';
import { LoadingState } from './components/LoadingState';

import './CampaignListPage.scss';

interface CampaignListPageProps {
    onSelectCampaign: (id: string) => void;
}

export const CampaignListPage: React.FC<CampaignListPageProps> = ({ onSelectCampaign }) => {
    const { profile } = useUserProfile();
    const workspaceId = profile?.activeWorkspaceId || profile?.uid || '';

    const { campaigns, loading, error } = useCampaigns(workspaceId);

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [filters, setFilters] = useState<Partial<FilterType>>({});

    // Selection State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isDeleting, setIsDeleting] = useState(false);

    // Client-side Filtering Logic
    const filteredCampaigns = useMemo(() => {
        let result = [...campaigns];

        if (filters.search) {
            const searchLower = filters.search.toLowerCase();
            result = result.filter(c =>
                c.name.toLowerCase().includes(searchLower) ||
                c.description?.toLowerCase().includes(searchLower)
            );
        }

        if (filters.status) {
            result = result.filter(c => c.status === filters.status);
        }

        return result;
    }, [campaigns, filters]);

    const handleCreate = async (input: CreateCampaignInput) => {
        if (!workspaceId || !profile?.uid) return;

        try {
            await createCampaign(workspaceId, profile.uid, input);
            toast.success('Campaign created successfully');
        } catch (err: any) {
            console.error('Failed to create campaign:', err);
            if (err.code === 'permission-denied') {
                toast.error('You do not have permission to create campaigns.');
            } else {
                toast.error('Failed to create campaign. Please try again.');
            }
            throw err;
        }
    };

    // Selection Handlers
    const toggleSelection = (id: string) => {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedIds(newSelected);
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
    };

    const deleteSelected = async () => {
        if (!window.confirm(`Are you sure you want to delete ${selectedIds.size} campaigns? This cannot be undone.`)) {
            return;
        }

        setIsDeleting(true);
        try {
            const promises = Array.from(selectedIds).map(id =>
                deleteCampaign(workspaceId, id)
            );
            await Promise.all(promises);

            toast.success(`Deleted ${selectedIds.size} campaigns`);
            setSelectedIds(new Set());
        } catch (error: any) {
            console.error('Delete failed:', error);
            toast.error('Failed to delete some campaigns. Please try again.');
        } finally {
            setIsDeleting(false);
        }
    };

    // Collect all unique tags for filter suggestions
    const allTags = useMemo(() => {
        const tags = new Set<string>();
        campaigns.forEach(c => c.tags.forEach(t => tags.add(t)));
        return Array.from(tags);
    }, [campaigns]);

    const hasActiveFilters = !!(filters.search || filters.status || (filters.tags?.length));

    // Render Logic
    const renderContent = () => {
        if (error) {
            return (
                <div className="error-state">
                    <p>Failed to load campaigns.</p>
                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#f3f4f6', borderRadius: '8px', fontSize: '12px', textAlign: 'left', fontFamily: 'monospace' }}>
                        <strong>Debug Info:</strong>
                        <div>Workspace ID: {workspaceId || 'undefined'}</div>
                        <div>User ID: {profile?.uid || 'undefined'}</div>
                        <div>Error: {error?.message || 'Unknown'}</div>
                    </div>
                    <button onClick={() => window.location.reload()}>Retry</button>
                </div>
            );
        }

        if (loading && campaigns.length === 0) {
            return <LoadingState />;
        }

        if (campaigns.length === 0 && !loading) {
            return (
                <EmptyState
                    hasFilters={false}
                    onCreate={() => setIsModalOpen(true)}
                />
            );
        }

        if (filteredCampaigns.length === 0) {
            return <EmptyState hasFilters={true} />;
        }

        return (
            <div className={`campaign-grid ${viewMode}`}>
                {filteredCampaigns.map(campaign => (
                    <CampaignCard
                        key={campaign.id}
                        campaign={campaign}
                        onClick={(id) => onSelectCampaign(id)}
                        selectable={true}
                        isSelected={selectedIds.has(campaign.id)}
                        onToggleSelect={toggleSelection}
                    />
                ))}
            </div>
        );
    };

    return (
        <div className="campaign-list-page">
            <header className="page-header">
                <div>
                    <h1>Campaigns</h1>
                    <p>Manage and organize your creative projects</p>
                </div>
                <div className="header-actions">
                    {selectedIds.size > 0 ? (
                        <div className="bulk-actions" style={{ display: 'flex', gap: '12px', alignItems: 'center', background: '#fff', padding: '8px 16px', borderRadius: '12px', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', border: '1px solid #e2e8f0' }}>
                            <span className="text-sm font-medium text-slate-600">{selectedIds.size} Selected</span>
                            <button onClick={deleteSelected} disabled={isDeleting} className="text-red-600 hover:text-red-700 font-medium text-sm flex items-center gap-2">
                                {isDeleting ? 'Deleting...' : <><Trash2 size={16} /> Delete</>}
                            </button>
                            <button onClick={clearSelection} className="text-slate-400 hover:text-slate-600">
                                <X size={16} />
                            </button>
                        </div>
                    ) : (
                        <button className="primary-btn" onClick={() => setIsModalOpen(true)}>
                            <Plus size={20} />
                            New Campaign
                        </button>
                    )}
                </div>
            </header>

            <CampaignFilters
                currentView={viewMode}
                onViewChange={setViewMode}
                onFilterChange={newFilters => setFilters(prev => ({ ...prev, ...newFilters }))}
                availableTags={allTags}
            />

            <main className="page-content">
                {renderContent()}
            </main>

            <CreateCampaignModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSubmit={handleCreate}
            />
        </div>
    );
};

export default CampaignListPage;
