import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Search, Download, Filter, ArrowUpDown } from 'lucide-react';
import { MagneticButton } from '@/components/shared/ui/MagneticComponents';
import { VoiceSearch } from '@/components/shared/ai/VoiceSearch';
import "@/styles/liquid-glass.css";

interface RawDataViewProps {
    dimensions: Array<{ dimensionType: string; csvText: string; rowCount: number }>;
    language: 'ENG' | 'LV';
}

export const RawDataView: React.FC<RawDataViewProps> = ({ dimensions, language }) => {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedDimension, setSelectedDimension] = useState(0);
    const [sortColumn, setSortColumn] = useState<string | null>(null);
    const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
    const [currentPage, setCurrentPage] = useState(1);
    const rowsPerPage = 50;

    const isLV = language === 'LV';

    // Parse CSV data
    const parsedData = useMemo(() => {
        if (!dimensions || dimensions.length === 0) return null;

        const dimension = dimensions[selectedDimension];
        if (!dimension || !dimension.csvText) return null;

        const lines = dimension.csvText.split('\n').filter(line => line.trim());
        if (lines.length === 0) return null;

        const headers = lines[0].split(',').map(h => h.trim());
        const rows = lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.trim());
            return headers.reduce((obj, header, index) => {
                obj[header] = values[index] || '';
                return obj;
            }, {} as Record<string, string>);
        });

        return { headers, rows };
    }, [dimensions, selectedDimension]);

    // Filter and sort data
    const filteredData = useMemo(() => {
        if (!parsedData) return null;

        let filtered = parsedData.rows;

        // Search filter
        if (searchQuery) {
            filtered = filtered.filter(row =>
                Object.values(row).some(value =>
                    value.toString().toLowerCase().includes(searchQuery.toLowerCase())
                )
            );
        }

        // Sort
        if (sortColumn) {
            filtered = [...filtered].sort((a, b) => {
                const aVal = a[sortColumn] || '';
                const bVal = b[sortColumn] || '';

                // Try numeric sort first
                const aNum = parseFloat(aVal);
                const bNum = parseFloat(bVal);
                if (!isNaN(aNum) && !isNaN(bNum)) {
                    return sortDirection === 'asc' ? aNum - bNum : bNum - aNum;
                }

                // Fallback to string sort
                return sortDirection === 'asc'
                    ? aVal.localeCompare(bVal)
                    : bVal.localeCompare(aVal);
            });
        }

        return { ...parsedData, rows: filtered };
    }, [parsedData, searchQuery, sortColumn, sortDirection]);

    // Pagination
    const totalPages = filteredData ? Math.ceil(filteredData.rows.length / rowsPerPage) : 0;
    const paginatedRows = filteredData ? filteredData.rows.slice(
        (currentPage - 1) * rowsPerPage,
        currentPage * rowsPerPage
    ) : [];

    // Reset to page 1 when search or dimension changes
    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, selectedDimension]);

    const handleSort = (column: string) => {
        if (sortColumn === column) {
            setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
        } else {
            setSortColumn(column);
            setSortDirection('asc');
        }
    };

    const handleDownload = () => {
        if (!dimensions || dimensions.length === 0) return;
        const dimension = dimensions[selectedDimension];
        const blob = new Blob([dimension.csvText], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${dimension.dimensionType.toLowerCase()}_data.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    if (!dimensions || dimensions.length === 0) {
        return (
            <div className="liquid-glass-premium p-12 text-center hover-shine">
                <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Filter className="w-10 h-10 text-slate-400" />
                </div>
                <p className="text-slate-600 font-medium mb-2">
                    {isLV ? 'Nav datu' : 'No data available'}
                </p>
                <p className="text-sm text-slate-500">
                    {isLV ? 'Augšupielādē CSV failus, lai redzētu datus' : 'Upload CSV files to see data'}
                </p>
            </div>
        );
    }

    if (!filteredData) {
        return (
            <div className="liquid-glass-premium p-12 text-center">
                <p className="text-slate-600">{isLV ? 'Datu parsēšana...' : 'Parsing data...'}</p>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="space-y-6"
        >
            {/* Header */}
            <div className="liquid-glass-premium p-6 hover-shine">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h3 className="text-2xl font-black text-slate-900">
                            {isLV ? 'Neapstrādāti Dati' : 'Raw Data'}
                        </h3>
                        <p className="text-sm text-slate-500 mt-1">
                            {filteredData.rows.length} {isLV ? 'rindas' : 'rows'} • {filteredData.headers.length} {isLV ? 'kolonnas' : 'columns'}
                        </p>
                    </div>

                    <MagneticButton
                        onClick={handleDownload}
                        className="flex items-center gap-2 px-4 py-2 magnetic-button rounded-lg font-bold text-sm"
                    >
                        <Download className="w-4 h-4" />
                        {isLV ? 'Lejupielādēt CSV' : 'Download CSV'}
                    </MagneticButton>
                </div>

                {/* Dimension Tabs */}
                {dimensions.length > 1 && (
                    <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                        {dimensions.map((dim, index) => (
                            <motion.button
                                key={index}
                                onClick={() => setSelectedDimension(index)}
                                className={`px-4 py-2 rounded-lg font-bold text-sm whitespace-nowrap transition-all ${selectedDimension === index
                                    ? 'bg-indigo-600 text-white shadow-md'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                            >
                                {dim.dimensionType} ({dim.rowCount})
                            </motion.button>
                        ))}
                    </div>
                )}

                {/* Search */}
                <div className="flex gap-3 items-center">
                    <div className="relative flex-1">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={isLV ? 'Meklēt datos...' : 'Search data...'}
                            className="w-full pl-12 pr-4 py-3 bg-slate-50 border-2 border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl outline-none font-medium text-slate-900 placeholder-slate-400 transition-all"
                        />
                    </div>
                    <VoiceSearch
                        onTranscript={(text) => setSearchQuery(text)}
                        language={isLV ? 'lv-LV' : 'en-US'}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="liquid-glass-premium overflow-hidden hover-lift">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-slate-50 border-b-2 border-slate-200">
                            <tr>
                                {filteredData.headers.map((header, index) => (
                                    <th
                                        key={index}
                                        onClick={() => handleSort(header)}
                                        className="px-6 py-4 text-left text-xs font-black text-slate-600 uppercase tracking-wider cursor-pointer hover:bg-slate-100 transition-colors"
                                    >
                                        <div className="flex items-center gap-2">
                                            {header}
                                            <ArrowUpDown className={`w-3 h-3 ${sortColumn === header ? 'text-indigo-600' : 'text-slate-400'}`} />
                                        </div>
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                            {paginatedRows.map((row, rowIndex) => (
                                <motion.tr
                                    key={rowIndex}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: rowIndex * 0.02 }}
                                    className="hover:bg-slate-50 transition-colors"
                                >
                                    {filteredData.headers.map((header, colIndex) => (
                                        <td key={colIndex} className="px-6 py-4 text-sm text-slate-700 font-medium">
                                            {row[header]}
                                        </td>
                                    ))}
                                </motion.tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {filteredData.rows.length === 0 && (
                    <div className="p-12 text-center">
                        <p className="text-slate-500">
                            {isLV ? 'Nav rezultātu' : 'No results found'}
                        </p>
                    </div>
                )}

                {/* Pagination Controls */}
                {filteredData.rows.length > rowsPerPage && (
                    <div className="p-4 border-t border-slate-200 flex items-center justify-between">
                        <div className="text-sm text-slate-600">
                            {isLV ? 'Rāda' : 'Showing'} {((currentPage - 1) * rowsPerPage) + 1} - {Math.min(currentPage * rowsPerPage, filteredData.rows.length)} {isLV ? 'no' : 'of'} {filteredData.rows.length}
                        </div>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                                disabled={currentPage === 1}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-bold text-sm transition-colors"
                            >
                                {isLV ? 'Iepriekšējā' : 'Previous'}
                            </button>
                            <div className="flex items-center gap-2 px-4">
                                <span className="text-sm font-bold text-slate-900">
                                    {isLV ? 'Lapa' : 'Page'} {currentPage} {isLV ? 'no' : 'of'} {totalPages}
                                </span>
                            </div>
                            <button
                                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                                disabled={currentPage === totalPages}
                                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg font-bold text-sm transition-colors"
                            >
                                {isLV ? 'Nākamā' : 'Next'}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </motion.div>
    );
};
