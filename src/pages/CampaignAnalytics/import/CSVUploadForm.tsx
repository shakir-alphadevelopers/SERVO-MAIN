import React, { useState, useRef } from 'react';
import { Upload, FileText, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { StorageService } from '@/services/storage/storageService';
import type { AdPlatform } from '@/services/storage/types';

interface CSVUploadFormProps {
    workspaceId: string;
    platform: AdPlatform;
    onUploadStart: () => void;
    onSuccess: (campaignId: string) => void;
    onError: (error: string) => void;
    onBack: () => void;
    error: string | null;
}

export default function CSVUploadForm({
    workspaceId,
    platform,
    onUploadStart,
    onSuccess,
    onError,
    onBack,
    error
}: CSVUploadFormProps) {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [campaignName, setCampaignName] = useState('');
    const [isDragging, setIsDragging] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = (file: File) => {
        if (!file.name.endsWith('.csv')) {
            onError('Please select a CSV file');
            return;
        }
        setSelectedFile(file);
        onError(''); // Clear any previous errors
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = () => {
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const file = e.dataTransfer.files[0];
        if (file) {
            handleFileSelect(file);
        }
    };

    const handleImport = async () => {
        if (!selectedFile) {
            onError('Please select a file');
            return;
        }

        try {
            onUploadStart();

            const campaignId = await StorageService.importCampaignFromCSV(
                workspaceId,
                platform,
                selectedFile,
                campaignName || undefined
            );

            onSuccess(campaignId);
        } catch (err: any) {
            onError(err.message || 'Import failed');
        }
    };

    return (
        <div className="space-y-6">
            {/* Campaign Name */}
            <div>
                <Label htmlFor="campaignName">
                    Campaign Name (optional)
                </Label>
                <Input
                    id="campaignName"
                    value={campaignName}
                    onChange={(e) => setCampaignName(e.target.value)}
                    placeholder="e.g., Summer Sale 2026"
                    className="mt-2"
                />
                <p className="text-sm text-gray-600 mt-1">
                    Leave empty to use the name from CSV
                </p>
            </div>

            {/* File Upload Area */}
            <div>
                <Label>CSV File</Label>
                <div
                    className={`mt-2 border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragging
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-300 hover:border-gray-400'
                        }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".csv"
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) handleFileSelect(file);
                        }}
                        className="hidden"
                    />

                    {selectedFile ? (
                        <div className="space-y-3">
                            <FileText className="w-12 h-12 text-green-600 mx-auto" />
                            <div>
                                <p className="font-medium">{selectedFile.name}</p>
                                <p className="text-sm text-gray-600">
                                    {(selectedFile.size / 1024).toFixed(1)} KB
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                Choose Different File
                            </Button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <Upload className="w-12 h-12 text-gray-400 mx-auto" />
                            <div>
                                <p className="text-gray-700 font-medium">
                                    Drop CSV file here or click to browse
                                </p>
                                <p className="text-sm text-gray-500 mt-1">
                                    Export from {platform === 'meta' ? 'Meta Ads Manager' : platform === 'google' ? 'Google Ads' : platform === 'tiktok' ? 'TikTok Ads Manager' : 'LinkedIn Campaign Manager'}
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                onClick={() => fileInputRef.current?.click()}
                            >
                                Select File
                            </Button>
                        </div>
                    )}
                </div>
            </div>

            {/* Error Display */}
            {error && (
                <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{error}</AlertDescription>
                </Alert>
            )}

            {/* Instructions */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="font-medium text-blue-900 mb-2">
                    CSV Export Instructions
                </h4>
                <ul className="text-sm text-blue-800 space-y-1">
                    {platform === 'meta' && (
                        <>
                            <li>• Go to Meta Ads Manager</li>
                            <li>• Select your campaign</li>
                            <li>• Click "Export" → "Export table data"</li>
                            <li>• Choose CSV format</li>
                        </>
                    )}
                    {platform === 'google' && (
                        <>
                            <li>• Go to Google Ads</li>
                            <li>• Select campaign or ad group</li>
                            <li>• Click download icon → Export as CSV</li>
                        </>
                    )}
                    {platform === 'tiktok' && (
                        <>
                            <li>• Go to TikTok Ads Manager</li>
                            <li>• Navigate to campaigns</li>
                            <li>• Click "Export" → Download CSV</li>
                        </>
                    )}
                    {platform === 'linkedin' && (
                        <>
                            <li>• Go to LinkedIn Campaign Manager</li>
                            <li>• Select campaign</li>
                            <li>• Click "Export" → CSV format</li>
                        </>
                    )}
                </ul>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
                <Button
                    variant="outline"
                    onClick={onBack}
                    className="flex-1"
                >
                    Back
                </Button>
                <Button
                    onClick={handleImport}
                    disabled={!selectedFile}
                    className="flex-1"
                >
                    Import Campaign
                </Button>
            </div>
        </div>
    );
}
