import React, { useState, useMemo } from 'react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { useABTests } from '@/hooks/useABTests';
import { ABTestStatus, ABTestFilters as Filters } from '@/types';

import ABTestCard from './components/ABTestCard';
import ABTestFilters from './components/ABTestFilters';
import ABTestCreator from './components/ABTestCreator/ABTestCreator';
import EmptyState from './components/EmptyState';
import LoadingState from './components/LoadingState';

import './ABTestListPage.scss';

export default function ABTestListPage() {
    const { workspaceId } = useWorkspace();
    // Safe default to avoid hook crash if workspaceId is null (though logic handles it)
    const { tests, loading, error } = useABTests(workspaceId || '');

    const [showCreator, setShowCreator] = useState(false);
    const [filters, setFilters] = useState<Filters>({});

    // Filter tests
    const filteredTests = useMemo(() => {
        let filtered = tests;

        if (filters.status) {
            filtered = filtered.filter(test => test.status === filters.status);
        }

        if (filters.campaignId) {
            filtered = filtered.filter(test => test.campaignId === filters.campaignId);
        }

        if (filters.search) {
            const searchLower = filters.search.toLowerCase();
            filtered = filtered.filter(test =>
                test.name.toLowerCase().includes(searchLower) ||
                test.description?.toLowerCase().includes(searchLower)
            );
        }

        return filtered;
    }, [tests, filters]);

    // Separate active and completed
    const activeTests = filteredTests.filter(test =>
        test.status === ABTestStatus.RUNNING || test.status === ABTestStatus.DRAFT
    );

    const completedTests = filteredTests.filter(test =>
        test.status === ABTestStatus.COMPLETED || test.status === ABTestStatus.CANCELLED
    );

    const hasActiveFilters = !!(filters.status || filters.campaignId || filters.search);

    if (loading) {
        return <LoadingState />;
    }

    if (error) {
        return (
            <div className="error-state">
                <p>Failed to load tests</p>
                <button onClick={() => window.location.reload()}>Retry</button>
            </div>
        );
    }

    return (
        <div className="ab-test-list-page">
            <header className="page-header">
                <div className="header-left">
                    <h1>A/B Tests</h1>
                    <p className="summary">
                        {activeTests.length} active • {completedTests.length} completed
                    </p>
                </div>

                <button
                    className="btn-primary create-test-btn"
                    onClick={() => setShowCreator(true)}
                >
                    <span className="icon">+</span>
                    Create New Test
                </button>
            </header>

            <ABTestFilters
                filters={filters}
                onChange={setFilters}
                hasActiveFilters={hasActiveFilters}
            />

            {tests.length === 0 && !hasActiveFilters ? (
                <EmptyState onCreateTest={() => setShowCreator(true)} />
            ) : filteredTests.length === 0 ? (
                <EmptyState
                    variant="no-results"
                    onClearFilters={() => setFilters({})}
                />
            ) : (
                <>
                    {activeTests.length > 0 && (
                        <section className="tests-section">
                            <h2>Active Tests ({activeTests.length})</h2>
                            <div className="tests-grid">
                                {activeTests.map(test => (
                                    <ABTestCard key={test.id} test={test} />
                                ))}
                            </div>
                        </section>
                    )}

                    {completedTests.length > 0 && (
                        <section className="tests-section">
                            <h2>Completed Tests ({completedTests.length})</h2>
                            <div className="tests-grid">
                                {completedTests.map(test => (
                                    <ABTestCard key={test.id} test={test} />
                                ))}
                            </div>
                        </section>
                    )}
                </>
            )}

            {showCreator && (
                <ABTestCreator onClose={() => setShowCreator(false)} />
            )}
        </div>
    );
}
