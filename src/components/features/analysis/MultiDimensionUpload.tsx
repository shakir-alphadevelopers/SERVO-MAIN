import React, { useState, useRef, useCallback } from 'react';
import { FileSpreadsheet, Upload, X, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Badge, Card } from '@/components/shared/ui/UIComponents';

interface StagedFile {
    id: string;
    file: File;
    dimensionType: string;
    rowCount: number;
    status: 'pending' | 'processing' | 'ready' | 'error';
    error?: string;
}

interface MultiDimensionUploadProps {
    onAnalyze: (files: StagedFile[]) => void;
    language: 'ENG' | 'LV';
}

const DIMENSION_TYPES = [
    { value: 'DAILY', label: 'Daily Performance', icon: '📊' },
    { value: 'DEMOGRAPHIC', label: 'Demographics', icon: '👥' },
    { value: 'PLACEMENT', label: 'Placements', icon: '📱' },
    { value: 'CREATIVE', label: 'Creatives', icon: '🎨' },
    { value: 'DEVICE', label: 'Devices', icon: '💻' },
    { value: 'TIME', label: 'Time of Day', icon: '🕐' },
    { value: 'GEOGRAPHIC', label: 'Geographic', icon: '🌍' },
    { value: 'CAMPAIGN', label: 'Campaigns', icon: '🎯' },
    { value: 'CUSTOM', label: 'Custom', icon: '⚙️' }
];

function detectDimensionType(filename: string): string {
    const name = filename.toLowerCase();
    if (name.includes('daily') || name.includes('day')) return 'DAILY';
    if (name.includes('age') || name.includes('gender') || name.includes('demo')) return 'DEMOGRAPHIC';
    if (name.includes('placement') || name.includes('position')) return 'PLACEMENT';
    if (name.includes('creative') || name.includes('ad')) return 'CREATIVE';
    if (name.includes('device')) return 'DEVICE';
    if (name.includes('time') || name.includes('hour')) return 'TIME';
    if (name.includes('geo') || name.includes('location') || name.includes('country')) return 'GEOGRAPHIC';
    if (name.includes('campaign')) return 'CAMPAIGN';
    return 'CUSTOM';
}

async function countCsvRows(file: File): Promise<number> {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const text = e.target?.result as string;
            const lines = text.split('\n').filter(line => line.trim());
            resolve(Math.max(0, lines.length - 1)); // Subtract header
        };
        reader.readAsText(file);
    });
}

export const MultiDimensionUpload: React.FC<MultiDimensionUploadProps> = ({ onAnalyze, language }) => {
    const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const isLV = language === 'LV';
    const t = {
        title: isLV ? 'Multi-Dimension CSV Analīze' : 'Multi-Dimension CSV Analysis',
        subtitle: isLV
            ? 'Augšupielādē vairākus CSV failus dažādām dimensijām. Sistēma automātiski atpazīs tipus un analizēs kopā.'
            : 'Upload multiple CSV files for different dimensions. System will auto-detect types and analyze together.',
        dragDrop: isLV ? 'Velc un nomet CSV failus šeit' : 'Drag & Drop CSV Files Here',
        orClick: isLV ? 'vai klikšķini, lai pārlūkotu' : 'or click to browse',
        uploadedFiles: isLV ? 'Augšupielādētie faili' : 'Uploaded Files',
        rows: isLV ? 'rindas' : 'rows',
        launch: isLV ? 'Sākt Analīzi' : 'Launch Analysis',
        remove: isLV ? 'Noņemt' : 'Remove',
        changeDimension: isLV ? 'Mainīt dimensiju' : 'Change dimension',
        noFiles: isLV ? 'Nav augšupielādētu failu' : 'No files uploaded',
        addFiles: isLV ? 'Pievienot failus, lai sāktu' : 'Add files to get started'
    };

    const handleDragOver = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback((e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    }, []);

    const handleDrop = useCallback(async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const files = Array.from(e.dataTransfer.files).filter(f => f.name.endsWith('.csv'));
        await processFiles(files);
    }, []);

    const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = e.target.files ? Array.from(e.target.files) : [];
        await processFiles(files);
        if (fileInputRef.current) fileInputRef.current.value = '';
    }, []);

    const processFiles = async (files: File[]) => {
        const newFiles: StagedFile[] = await Promise.all(
            files.map(async (file) => ({
                id: crypto.randomUUID(),
                file,
                dimensionType: detectDimensionType(file.name),
                rowCount: await countCsvRows(file),
                status: 'ready' as const
            }))
        );

        setStagedFiles(prev => [...prev, ...newFiles]);
    };

    const removeFile = (id: string) => {
        setStagedFiles(prev => prev.filter(f => f.id !== id));
    };

    const changeDimensionType = (id: string, newType: string) => {
        setStagedFiles(prev => prev.map(f =>
            f.id === id ? { ...f, dimensionType: newType } : f
        ));
    };

    const getDimensionIcon = (type: string) => {
        return DIMENSION_TYPES.find(d => d.value === type)?.icon || '📄';
    };

    const getDimensionLabel = (type: string) => {
        return DIMENSION_TYPES.find(d => d.value === type)?.label || type;
    };

    return (
        <div className="max-w-6xl mx-auto px-4 py-12 animate-in fade-in duration-500">
            {/* Header */}
            <div className="text-center mb-12">
                <h1 className="text-4xl font-black text-slate-900 mb-4 tracking-tight">
                    {t.title}
                </h1>
                <p className="text-slate-600 font-medium max-w-2xl mx-auto">
                    {t.subtitle}
                </p>
            </div>

            {/* Drag & Drop Zone */}
            <Card className="mb-8">
                <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`
            p-12 text-center cursor-pointer transition-all
            border-2 border-dashed rounded-2xl
            ${isDragging
                            ? 'border-indigo-500 bg-indigo-50'
                            : 'border-slate-300 hover:border-indigo-400 hover:bg-slate-50'
                        }
          `}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept=".csv"
                        onChange={handleFileSelect}
                        className="hidden"
                    />

                    <div className="flex flex-col items-center gap-4">
                        <div className={`
              w-20 h-20 rounded-full flex items-center justify-center transition-all
              ${isDragging ? 'bg-indigo-100 scale-110' : 'bg-slate-100'}
            `}>
                            <Upload className={`w-10 h-10 ${isDragging ? 'text-indigo-600' : 'text-slate-400'}`} />
                        </div>

                        <div>
                            <p className="text-lg font-bold text-slate-900 mb-1">
                                {t.dragDrop}
                            </p>
                            <p className="text-sm text-slate-500">
                                {t.orClick}
                            </p>
                        </div>

                        <Badge variant="info" size="sm">
                            CSV files only • Max 2000 rows per file
                        </Badge>
                    </div>
                </div>
            </Card>

            {/* Uploaded Files List */}
            {stagedFiles.length > 0 && (
                <Card className="p-6 mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-lg font-black text-slate-900">
                            {t.uploadedFiles} ({stagedFiles.length})
                        </h3>
                        <Badge variant="success">
                            {stagedFiles.reduce((sum, f) => sum + f.rowCount, 0).toLocaleString()} {t.rows}
                        </Badge>
                    </div>

                    <div className="space-y-3">
                        {stagedFiles.map((staged) => (
                            <div
                                key={staged.id}
                                className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-indigo-200 transition-all"
                            >
                                {/* Icon */}
                                <div className="w-12 h-12 bg-white rounded-lg flex items-center justify-center text-2xl shadow-sm">
                                    {getDimensionIcon(staged.dimensionType)}
                                </div>

                                {/* File Info */}
                                <div className="flex-1 min-w-0">
                                    <p className="font-bold text-slate-900 truncate">
                                        {staged.file.name}
                                    </p>
                                    <div className="flex items-center gap-3 mt-1">
                                        <select
                                            value={staged.dimensionType}
                                            onChange={(e) => changeDimensionType(staged.id, e.target.value)}
                                            className="text-xs font-bold text-indigo-600 bg-transparent border-none outline-none cursor-pointer hover:text-indigo-700"
                                        >
                                            {DIMENSION_TYPES.map(dim => (
                                                <option key={dim.value} value={dim.value}>
                                                    {dim.icon} {dim.label}
                                                </option>
                                            ))}
                                        </select>
                                        <span className="text-xs text-slate-500">•</span>
                                        <span className="text-xs font-medium text-slate-600">
                                            {staged.rowCount.toLocaleString()} {t.rows}
                                        </span>
                                    </div>
                                </div>

                                {/* Status */}
                                {staged.status === 'ready' && (
                                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                                )}
                                {staged.status === 'error' && (
                                    <AlertTriangle className="w-5 h-5 text-rose-500" />
                                )}

                                {/* Remove Button */}
                                <button
                                    onClick={() => removeFile(staged.id)}
                                    className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                                    title={t.remove}
                                >
                                    <Trash2 className="w-5 h-5" />
                                </button>
                            </div>
                        ))}
                    </div>
                </Card>
            )}

            {/* Launch Button */}
            {stagedFiles.length > 0 && (
                <button
                    onClick={() => onAnalyze(stagedFiles)}
                    className="w-full py-6 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-black text-lg rounded-2xl shadow-xl hover:shadow-2xl transition-all flex items-center justify-center gap-3"
                >
                    <FileSpreadsheet className="w-6 h-6" />
                    {t.launch}
                </button>
            )}

            {/* Empty State */}
            {stagedFiles.length === 0 && (
                <div className="text-center py-12">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FileSpreadsheet className="w-8 h-8 text-slate-400" />
                    </div>
                    <p className="text-slate-600 font-medium mb-2">{t.noFiles}</p>
                    <p className="text-sm text-slate-500">{t.addFiles}</p>
                </div>
            )}
        </div>
    );
};
