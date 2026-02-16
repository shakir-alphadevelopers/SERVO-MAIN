import React, { useState, useMemo } from 'react';
import { DataRow } from '@/types';
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, FileSpreadsheet } from 'lucide-react';

interface FileData {
    name: string;
    data: DataRow[];
}

interface MultiFileDataTableProps {
    files: FileData[];
}

// Extract dimension type from filename
const extractDimension = (fileName: string): string => {
    if (!fileName) return 'Data';

    // Common dimension patterns
    const dimensionPatterns = [
        { regex: /device/i, label: 'DAILY DIMENSION' },
        { regex: /platform/i, label: 'DAILY DIMENSION' },
        { regex: /age.*gender|gender.*age/i, label: 'DEMOGRAPHIC DIMENSION' },
        { regex: /age/i, label: 'DEMOGRAPHIC DIMENSION' },
        { regex: /gender/i, label: 'DEMOGRAPHIC DIMENSION' },
        { regex: /placement/i, label: 'PLACEMENT DIMENSION' },
        { regex: /time|hour/i, label: 'TIME DIMENSION' },
        { regex: /region|country|geo/i, label: 'GEO DIMENSION' },
        { regex: /creative|ad.*name/i, label: 'CREATIVE DIMENSION' },
        { regex: /campaign/i, label: 'CAMPAIGN DIMENSION' },
        { regex: /adset|ad.*set/i, label: 'ADSET DIMENSION' },
    ];

    for (const { regex, label } of dimensionPatterns) {
        if (regex.test(fileName)) return label;
    }

    return 'DATA DIMENSION';
};

// Single file table component
const SingleFileTable: React.FC<{ file: FileData; isExpanded?: boolean }> = ({ file, isExpanded = true }) => {
    const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [expanded, setExpanded] = useState(isExpanded);
    const rowsPerPage = 20;

    const columns = useMemo(() => {
        if (!file.data || file.data.length === 0) return [];
        return Object.keys(file.data[0]);
    }, [file.data]);

    const sortedData = useMemo(() => {
        if (!file.data || file.data.length === 0) return [];

        let sortableItems = [...file.data];
        if (sortConfig !== null) {
            sortableItems.sort((a, b) => {
                const aVal = a[sortConfig.key];
                const bVal = b[sortConfig.key];

                if (typeof aVal === 'number' && typeof bVal === 'number') {
                    return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
                }

                const aStr = String(aVal ?? '').toLowerCase();
                const bStr = String(bVal ?? '').toLowerCase();

                if (aStr < bStr) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aStr > bStr) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return sortableItems;
    }, [file.data, sortConfig]);

    const totalPages = Math.ceil(sortedData.length / rowsPerPage);
    const currentData = useMemo(() => {
        const start = (currentPage - 1) * rowsPerPage;
        return sortedData.slice(start, start + rowsPerPage);
    }, [sortedData, currentPage]);

    const requestSort = (key: string) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const handlePageChange = (newPage: number) => {
        if (newPage >= 1 && newPage <= totalPages) {
            setCurrentPage(newPage);
        }
    };

    const SortIcon = ({ col }: { col: string }) => (
        <span className="text-slate-400 ml-1">
            {sortConfig?.key === col ? (
                sortConfig.direction === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
            ) : (
                <ArrowUpDown className="w-3 h-3 opacity-0 group-hover:opacity-50 transition-opacity" />
            )}
        </span>
    );

    const dimension = extractDimension(file.name);

    return (
        <div className="rounded-2xl border border-slate-200 shadow-sm bg-white overflow-hidden mb-6">
            {/* File Header */}
            <div
                className="px-5 py-4 bg-gradient-to-r from-slate-900 to-slate-800 flex items-center justify-between cursor-pointer"
                onClick={() => setExpanded(!expanded)}
            >
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-500/20 rounded-lg">
                        <FileSpreadsheet className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div>
                        <div className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                            {dimension}
                        </div>
                        <div className="text-sm font-bold text-white">
                            {file.name}
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-4">
                    <span className="text-xs font-medium text-slate-400">
                        {sortedData.length.toLocaleString()} rows
                    </span>
                    <div className={`transform transition-transform ${expanded ? 'rotate-180' : ''}`}>
                        <ChevronDown className="w-5 h-5 text-slate-400" />
                    </div>
                </div>
            </div>

            {/* Table Content */}
            {expanded && (
                <>
                    {/* Pagination Bar */}
                    {totalPages > 1 && (
                        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex justify-end items-center gap-4">
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handlePageChange(currentPage - 1)}
                                    disabled={currentPage === 1}
                                    className="p-1 rounded hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <span className="text-xs font-medium text-slate-600">
                                    Page {currentPage} of {totalPages}
                                </span>
                                <button
                                    onClick={() => handlePageChange(currentPage + 1)}
                                    disabled={currentPage === totalPages}
                                    className="p-1 rounded hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed text-slate-600"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Table */}
                    <div className="overflow-x-auto max-h-[400px]">
                        <table className="w-full text-xs text-left text-slate-600">
                            <thead className="text-xs font-bold text-slate-700 uppercase bg-slate-100 border-b border-slate-200 sticky top-0 z-10">
                                <tr>
                                    {columns.map((col) => (
                                        <th
                                            key={col}
                                            scope="col"
                                            className="px-4 py-3 whitespace-nowrap cursor-pointer hover:bg-slate-200 transition-colors select-none group"
                                            onClick={() => requestSort(col)}
                                        >
                                            <div className="flex items-center gap-1">
                                                {col}
                                                <SortIcon col={col} />
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {currentData.map((row, idx) => (
                                    <tr key={idx} className="bg-white hover:bg-slate-50 transition-colors">
                                        {columns.map((col) => (
                                            <td key={`${idx}-${col}`} className="px-4 py-2 whitespace-nowrap max-w-[300px] truncate">
                                                {row[col]?.toString()}
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
};

// Missing import
const ChevronDown = ({ className }: { className?: string }) => (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
    </svg>
);

export const MultiFileDataTable: React.FC<MultiFileDataTableProps> = ({ files }) => {
    if (!files || files.length === 0) {
        return <div className="text-slate-400 p-8 text-center">No data files available</div>;
    }

    return (
        <div className="space-y-2 p-4">
            {/* Summary Header */}
            <div className="mb-6 p-4 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl border border-indigo-100">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 rounded-xl">
                        <FileSpreadsheet className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                        <h3 className="text-lg font-black text-slate-900">
                            {files.length} Data {files.length === 1 ? 'File' : 'Files'} Uploaded
                        </h3>
                        <p className="text-sm text-slate-600">
                            Each file represents a different analysis dimension
                        </p>
                    </div>
                </div>
            </div>

            {/* Individual File Tables */}
            {files.map((file, index) => (
                <SingleFileTable
                    key={file.name || index}
                    file={file}
                    isExpanded={index === 0} // First file expanded by default
                />
            ))}
        </div>
    );
};
