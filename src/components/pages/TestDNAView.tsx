import React, { useState } from 'react';
import { CreativeCard } from '@/components/creatives/CreativeCard';
import { AppMode } from '@/types'; // Ensure AppMode is imported if needed for navigation context

// Mock Data for Testing
const MOCK_CREATIVES = [
    {
        id: "test-creative-1",
        name: "Summer Campaign - Variant A",
        thumbnail_url: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        performance_status: 'winning' as const,
        ctr: 0.045,
        conversions: 128
    },
    {
        id: "test-creative-2",
        name: "Winter Sale - Promo Banner",
        thumbnail_url: "https://images.unsplash.com/photo-1483985988355-763728e1935b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        performance_status: 'testing' as const,
        ctr: 0.021,
        conversions: 45
    },
    {
        id: "test-creative-3",
        name: "Product Showcase - Minimal",
        thumbnail_url: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        performance_status: 'losing' as const,
        ctr: 0.008,
        conversions: 12
    },
    {
        id: "test-creative-ai-1",
        name: "AI Generated - Future Tech",
        thumbnail_url: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
        performance_status: 'winning' as const,
        ctr: 0.062,
        conversions: 340
        // This one should trigger AI params in your mock/storage data
    }
];

interface TestDNAViewProps {
    onNavigate: (mode: any) => void;
}

export const TestDNAView: React.FC<TestDNAViewProps> = ({ onNavigate }) => {
    const handleEdit = (id: string) => console.log('Edit', id);
    const handleDelete = (id: string) => console.log('Delete', id);
    const handleDownload = (url: string) => console.log('Download', url);

    return (
        <div className="min-h-screen bg-slate-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="mb-8 p-6 bg-white rounded-[2rem] shadow-sm border border-slate-100">
                    <div className="flex justify-between items-center mb-4">
                        <h1 className="text-3xl font-black text-slate-900">Creative DNA Verification</h1>
                        <button
                            onClick={() => onNavigate('DASHBOARD')}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-bold uppercase tracking-widest transition-colors"
                        >
                            Exit Test Mode
                        </button>
                    </div>
                    <p className="text-slate-500 max-w-2xl">
                        This is a temporary view to verify the new Creative Card and DNA Modal components.
                        Click "View DNA" on any card to test the modal integration.
                    </p>
                    <div className="mt-4 p-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700 font-medium">
                        <strong>Note:</strong> Ensure you have mock data in your StorageService or Firestore for these IDs to see full DNA details,
                        otherwise you will see the "No DNA Available" state (which is also good to test!).
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {MOCK_CREATIVES.map((creative) => (
                        <div key={creative.id} className="h-[320px]">
                            <CreativeCard
                                creative={creative}
                                onEdit={handleEdit}
                                onDelete={handleDelete}
                                onDownload={handleDownload}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
