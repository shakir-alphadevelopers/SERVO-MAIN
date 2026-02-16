import React from 'react';
import { SizeBadge } from '@/components/creatives/upload/SizeBadge';
import { Button } from '@/components/shared/ui/UIComponents';
import { Trophy, TrendingDown, Eye } from 'lucide-react';
import { AggregatePerformance } from '@/hooks/useSetPerformance';
import { StatusBadge } from '@/components/creatives/dna/performance/StatusBadge';

interface SizeComparisonProps {
    performance: AggregatePerformance;
}

export function SizeComparison({ performance }: SizeComparisonProps) {
    const { bestPerformer, worstPerformer, rankedBanners } = performance;

    return (
        <div className="bg-white border rounded-lg p-6">
            <h2 className="text-xl font-bold mb-6">Size Comparison</h2>

            {/* Best vs Worst */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {/* Best Performer */}
                {bestPerformer && (
                    <div className="border-2 border-green-200 bg-green-50 rounded-lg p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Trophy className="w-6 h-6 text-green-600" />
                            <h3 className="text-lg font-semibold text-green-900">
                                Best Performing Size
                            </h3>
                        </div>

                        <div className="mb-4">
                            {bestPerformer.banner.size_classification && (
                                <SizeBadge
                                    sizeInfo={bestPerformer.banner.size_classification}
                                    dimensions={bestPerformer.banner.dimensions}
                                />
                            )}
                        </div>

                        <div className="mb-4">
                            <p className="text-3xl font-bold text-green-600">
                                {(bestPerformer.ctr * 100).toFixed(2)}% CTR
                            </p>
                            <p className="text-sm text-gray-600 mt-1">
                                {bestPerformer.banner.performance?.impressions.toLocaleString()} impressions
                            </p>
                        </div>
                        {/* Action buttons could go here */}
                    </div>
                )}

                {/* Worst Performer */}
                {worstPerformer && rankedBanners.length > 1 && (
                    <div className="border-2 border-gray-200 bg-gray-50 rounded-lg p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <TrendingDown className="w-6 h-6 text-gray-600" />
                            <h3 className="text-lg font-semibold text-gray-900">
                                Lowest Performing Size
                            </h3>
                        </div>

                        <div className="mb-4">
                            {worstPerformer.banner.size_classification && (
                                <SizeBadge
                                    sizeInfo={worstPerformer.banner.size_classification}
                                    dimensions={worstPerformer.banner.dimensions}
                                />
                            )}
                        </div>

                        <div className="mb-4">
                            <p className="text-3xl font-bold text-gray-700">
                                {(worstPerformer.ctr * 100).toFixed(2)}% CTR
                            </p>
                            <p className="text-sm text-gray-600 mt-1">
                                {worstPerformer.banner.performance?.impressions.toLocaleString()} impressions
                            </p>
                        </div>
                    </div>
                )}
            </div>

            {/* Rankings Table */}
            <div>
                <h3 className="text-lg font-semibold mb-4">Performance Rankings</h3>
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b">
                                <th className="text-left p-3 text-sm font-medium text-gray-700">Rank</th>
                                <th className="text-left p-3 text-sm font-medium text-gray-700">Size</th>
                                <th className="text-right p-3 text-sm font-medium text-gray-700">Impressions</th>
                                <th className="text-right p-3 text-sm font-medium text-gray-700">CTR</th>
                                <th className="text-left p-3 text-sm font-medium text-gray-700">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rankedBanners.map((item) => (
                                <tr key={item.banner.id} className="border-b hover:bg-gray-50">
                                    <td className="p-3">
                                        <span className="text-lg font-bold text-gray-900">
                                            #{item.rank}
                                        </span>
                                    </td>
                                    <td className="p-3">
                                        {item.banner.size_classification && (
                                            <SizeBadge
                                                sizeInfo={item.banner.size_classification}
                                                dimensions={item.banner.dimensions}
                                            />
                                        )}
                                    </td>
                                    <td className="p-3 text-right text-gray-900">
                                        {item.banner.performance?.impressions.toLocaleString()}
                                    </td>
                                    <td className="p-3 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <div className="flex-1 max-w-[100px] bg-gray-200 rounded-full h-2">
                                                <div
                                                    className="bg-blue-500 h-2 rounded-full"
                                                    style={{ width: `${Math.min(item.ctr * 100 * 10, 100)}%` }}
                                                />
                                            </div>
                                            <span className="font-medium text-gray-900">
                                                {(item.ctr * 100).toFixed(2)}%
                                            </span>
                                        </div>
                                    </td>
                                    <td className="p-3">
                                        {item.banner.performance?.status && (
                                            <StatusBadge status={item.banner.performance.status === 'draft' ? 'testing' : item.banner.performance.status} size="sm" />
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
