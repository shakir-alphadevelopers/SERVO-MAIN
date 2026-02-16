import { useState } from 'react';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';
import { toast } from 'sonner';

export function usePerformanceEditor() {
    const { workspaceId } = useWorkspace();

    const [isSaving, setIsSaving] = useState(false);

    async function updatePerformance(
        creativeId: string,
        performance: {
            impressions: number;
            clicks: number;
            conversions: number;
        }
    ): Promise<boolean> {
        if (!workspaceId) {
            toast.error('Workspace not found');
            return false;
        }

        setIsSaving(true);

        try {
            const updatedDNA = await StorageService.updatePerformance(
                workspaceId,
                creativeId,
                performance
            );

            // Show appropriate success message
            if (updatedDNA.performance.status === 'winning') {
                toast.success('Performance updated! ✅ Added to AI training data 🎓');
            } else {
                toast.success('Performance updated successfully! ✅');
            }

            return true;
        } catch (err) {
            console.error('Failed to update performance:', err);
            toast.error('Failed to update performance');
            return false;
        } finally {
            setIsSaving(false);
        }
    }

    return {
        updatePerformance,
        isSaving
    };
}
