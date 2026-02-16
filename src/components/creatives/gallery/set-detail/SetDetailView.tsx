import { useEffect } from 'react';
import { useSetPerformance } from '@/hooks/useSetPerformance';
import { SetHeader } from './SetHeader';
import { PerformanceSummary } from './PerformanceSummary';
import { SizeComparison } from './SizeComparison';
import { BannersGrid } from './BannersGrid';
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/shared/ui/UIComponents';

interface SetDetailViewProps {
    onBack: () => void;
    setId: string;
}

export function SetDetailView({ onBack, setId }: SetDetailViewProps) {
    const {
        set,
        aggregatePerformance,
        isLoading,
        error,
        loadSet
    } = useSetPerformance();

    useEffect(() => {
        if (setId) {
            loadSet(setId);
        }
    }, [setId, loadSet]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center py-24 min-h-[50vh]">
                <Loader2 className="w-12 h-12 animate-spin text-gray-400" />
            </div>
        );
    }

    if (error || !set || !aggregatePerformance) {
        return (
            <div className="flex flex-col items-center justify-center py-24 min-h-[50vh]">
                <AlertCircle className="w-16 h-16 text-red-400 mb-4" />
                <h2 className="text-xl font-bold text-gray-900 mb-2">
                    Unable to Load Set
                </h2>
                <p className="text-gray-500 mb-6">
                    {error || 'The requested banner set could not be found.'}
                </p>
                <Button
                    onClick={onBack}
                    variant="secondary"
                >
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Gallery
                </Button>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 py-8 animate-in fade-in duration-300">
            {/* Back button */}
            <Button
                variant="ghost"
                onClick={onBack}
                className="mb-6 hover:bg-transparent hover:text-indigo-600 pl-0"
            >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Gallery
            </Button>

            {/* Set Header */}
            <SetHeader set={set} />

            {/* Performance Summary */}
            <div className="mt-8">
                <PerformanceSummary performance={aggregatePerformance} />
            </div>

            {/* Size Comparison */}
            {aggregatePerformance.rankedBanners.length > 1 && (
                <div className="mt-8">
                    <SizeComparison performance={aggregatePerformance} />
                </div>
            )}

            {/* All Banners Grid */}
            <div className="mt-8 mb-12">
                <BannersGrid banners={set.banners} />
            </div>
        </div>
    );
}
