import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import PlatformSelector from './PlatformSelector';
import ImportMethodSelector from './ImportMethodSelector';
import CSVUploadForm from './CSVUploadForm';
import ImportProgress from './ImportProgress';
import ImportSuccess from './ImportSuccess';
import type { AdPlatform } from '@/services/storage/types';

interface ImportCampaignModalProps {
    workspaceId: string;
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
}

type Step = 'platform' | 'method' | 'upload' | 'progress' | 'success';
type ImportMethod = 'csv' | 'api';

export default function ImportCampaignModal({
    workspaceId,
    isOpen,
    onClose,
    onSuccess
}: ImportCampaignModalProps) {
    const [step, setStep] = useState<Step>('platform');
    const [selectedPlatform, setSelectedPlatform] = useState<AdPlatform | null>(null);
    const [selectedMethod, setSelectedMethod] = useState<ImportMethod | null>(null);
    const [importedCampaignId, setImportedCampaignId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    const handleClose = () => {
        // Reset state
        setStep('platform');
        setSelectedPlatform(null);
        setSelectedMethod(null);
        setImportedCampaignId(null);
        setError(null);
        onClose();
    };

    const handlePlatformSelect = (platform: AdPlatform) => {
        setSelectedPlatform(platform);
        setStep('method');
    };

    const handleMethodSelect = (method: ImportMethod) => {
        setSelectedMethod(method);

        if (method === 'csv') {
            setStep('upload');
        } else {
            // API not yet implemented in Phase 10.1b
            setError('API import will be available in Phase 10.2');
        }
    };

    const handleUploadStart = () => {
        setStep('progress');
        setError(null);
    };

    const handleUploadSuccess = (campaignId: string) => {
        setImportedCampaignId(campaignId);
        setStep('success');
    };

    const handleUploadError = (errorMessage: string) => {
        setError(errorMessage);
        setStep('upload'); // Go back to upload
    };

    const handleFinish = () => {
        handleClose();
        onSuccess();
    };

    const handleBack = () => {
        if (step === 'method') {
            setStep('platform');
            setSelectedPlatform(null);
        } else if (step === 'upload') {
            setStep('method');
            setSelectedMethod(null);
        }
    };

    const getTitle = () => {
        switch (step) {
            case 'platform':
                return 'Choose Platform';
            case 'method':
                return 'Import Method';
            case 'upload':
                return 'Upload CSV File';
            case 'progress':
                return 'Importing Campaign...';
            case 'success':
                return 'Import Successful!';
            default:
                return 'Import Campaign';
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{getTitle()}</DialogTitle>
                </DialogHeader>

                <div className="py-6">
                    {/* Step 1: Platform Selection */}
                    {step === 'platform' && (
                        <PlatformSelector
                            onSelect={handlePlatformSelect}
                        />
                    )}

                    {/* Step 2: Method Selection */}
                    {step === 'method' && selectedPlatform && (
                        <ImportMethodSelector
                            platform={selectedPlatform}
                            onSelect={handleMethodSelect}
                            onBack={handleBack}
                        />
                    )}

                    {/* Step 3: CSV Upload */}
                    {step === 'upload' && selectedPlatform && (
                        <CSVUploadForm
                            workspaceId={workspaceId}
                            platform={selectedPlatform}
                            onUploadStart={handleUploadStart}
                            onSuccess={handleUploadSuccess}
                            onError={handleUploadError}
                            onBack={handleBack}
                            error={error}
                        />
                    )}

                    {/* Step 4: Progress */}
                    {step === 'progress' && (
                        <ImportProgress />
                    )}

                    {/* Step 5: Success */}
                    {step === 'success' && importedCampaignId && (
                        <ImportSuccess
                            campaignId={importedCampaignId}
                            onViewCampaign={handleFinish}
                            onImportAnother={() => {
                                setStep('platform');
                                setSelectedPlatform(null);
                                setSelectedMethod(null);
                                setImportedCampaignId(null);
                            }}
                            onClose={handleClose}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
