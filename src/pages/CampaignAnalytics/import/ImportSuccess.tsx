import React from 'react';
import { CheckCircle, ExternalLink, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ImportSuccessProps {
    campaignId: string;
    onViewCampaign: () => void;
    onImportAnother: () => void;
    onClose: () => void;
}

export default function ImportSuccess({ campaignId, onViewCampaign, onImportAnother, onClose }: ImportSuccessProps) {
    return (
        <div className="flex flex-col items-center justify-center py-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
                <CheckCircle className="w-8 h-8 text-green-600" />
            </div>

            <h3 className="text-2xl font-bold text-slate-900">Import Successful!</h3>
            <p className="text-slate-600 mt-2 mb-8 max-w-md">
                Your campaign has been successfully imported and analyzed. We've generated insights and recommendations based on the performance data.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
                <Button onClick={onViewCampaign} className="gap-2 w-full sm:w-auto">
                    View Campaign <ExternalLink className="w-4 h-4" />
                </Button>

                <Button variant="outline" onClick={onImportAnother} className="gap-2 w-full sm:w-auto">
                    <Plus className="w-4 h-4" /> Import Another
                </Button>

                <Button variant="ghost" onClick={onClose} className="w-full sm:w-auto">
                    Close
                </Button>
            </div>
        </div>
    );
}
