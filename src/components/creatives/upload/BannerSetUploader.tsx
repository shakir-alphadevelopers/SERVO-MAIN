import React, { useState } from 'react';
import { useBannerSetUpload } from '@/hooks/useBannerSetUpload';
import { SetMetadataForm } from './SetMetadataForm';
import { UploadDropZone } from './UploadDropZone';
import { BannerPreviewGrid } from './BannerPreviewGrid';
import { UploadProgress } from './UploadProgress';
import { Button } from '@/components/shared/ui/UIComponents';
import { Upload, Loader2, MessageSquare, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';
import { StorageService } from '@/services/storage/storageService';
import { useWorkspace } from '@/hooks/useWorkspace';

interface BannerSetUploaderProps {
    onUploadComplete?: () => void;
}

interface TextContentInput {
    headline?: string;
    body_copy?: string;
    cta_text?: string;
    additional_text?: string;
    tone?: 'urgent' | 'friendly' | 'professional' | 'playful';
}

export function BannerSetUploader({ onUploadComplete }: BannerSetUploaderProps) {
    const { workspaceId } = useWorkspace();
    // We don't pass onSuccess here so we can handle it manually after text save
    const {
        setName,
        setSetName,
        description,
        setDescription,
        tags,
        setTags,
        banners,
        addBanners,
        removeBanner,
        uploadSet,
        isUploading,
        uploadProgress,
        overallProgress
    } = useBannerSetUpload({});

    const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
    const [textDataByBanner, setTextDataByBanner] = useState<Record<string, TextContentInput>>({});
    const [expandedBannerId, setExpandedBannerId] = useState<string | null>(null);

    // Helper to check if text content exists
    const hasTextContent = (data?: TextContentInput) => {
        return data && (data.headline || data.body_copy || data.cta_text || data.additional_text);
    };

    const validateAndUpload = async () => {
        const errors: Record<string, string> = {};

        if (!setName.trim()) {
            errors.name = 'Set name is required';
        }

        if (banners.length === 0) {
            errors.banners = 'Please add at least one banner';
        }

        if (Object.keys(errors).length > 0) {
            setValidationErrors(errors);
            return;
        }

        setValidationErrors({});

        // 1. Upload the set (returns the Set object with IDs)
        const set = await uploadSet();

        if (set && workspaceId) {
            try {
                // 2. Save text data for each banner
                const textSavePromises = set.banner_ids.map(async (bannerId, index) => {
                    // Match banner by index since order should be preserved
                    // banner_ids order in Set object matches the input items order
                    const localBanner = banners[index];
                    const textData = textDataByBanner[localBanner.id]; // localBanner.id is the preview ID

                    if (textData && hasTextContent(textData)) {
                        await StorageService.saveCreativeTextData(
                            workspaceId,
                            bannerId,
                            {
                                headline: textData.headline,
                                body_copy: textData.body_copy,
                                cta_text: textData.cta_text,
                                additional_text: textData.additional_text
                            },
                            textData.tone
                        );
                    }
                });

                await Promise.all(textSavePromises);

                const withText = Object.values(textDataByBanner).filter(hasTextContent).length;
                if (withText > 0) {
                    toast.success(`Banner set uploaded! ${withText} banners with text data ✅`);
                } else {
                    toast.success('Banner set uploaded successfully! ✅');
                }
            } catch (error) {
                console.error("Text data save failed:", error);
                // Partial success
                toast.warning('Banners uploaded, but some text data failed to save.');
            }

            // Trigger completion
            if (onUploadComplete) {
                setTimeout(() => {
                    onUploadComplete();
                }, 1000);
            }
        }
    };

    // Basic validation check for disabling button
    const canUpload = setName.trim() && banners.length > 0 && !isUploading;

    return (
        <div className="space-y-8 pb-20">
            {/* Metadata Form */}
            <section>
                <SetMetadataForm
                    name={setName}
                    onNameChange={setSetName}
                    description={description}
                    onDescriptionChange={setDescription}
                    tags={tags}
                    onTagsChange={setTags}
                    errors={validationErrors}
                />
            </section>

            {/* Upload Drop Zone */}
            <section>
                <h3 className="text-lg font-bold text-slate-900 mb-4">Upload Banners</h3>
                <UploadDropZone
                    onFilesSelected={addBanners}
                    disabled={isUploading}
                    error={validationErrors.banners}
                />
            </section>

            {/* Banner Preview Grid */}
            {banners.length > 0 && (
                <section className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <BannerPreviewGrid
                        banners={banners}
                        onRemove={removeBanner}
                        uploadProgress={uploadProgress}
                        disabled={isUploading}
                    />
                </section>
            )}

            {/* NEW: Text Content Section */}
            {banners.length > 0 && (
                <section className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-100 rounded-xl p-6">
                    <div className="flex items-start gap-4 mb-6">
                        <div className="p-3 bg-white rounded-lg shadow-sm border border-purple-100">
                            <MessageSquare className="w-6 h-6 text-purple-600" />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-1">
                                Add Text Content (Optional)
                            </h3>
                            <p className="text-sm text-slate-500">
                                Adding text enables AI to analyze copy patterns and provide better insights.
                            </p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        {banners.map((banner, index) => {
                            const isExpanded = expandedBannerId === banner.id;
                            const hasText = hasTextContent(textDataByBanner[banner.id]);

                            return (
                                <div key={banner.id} className={`bg-white border rounded-lg transition-all ${isExpanded ? 'ring-2 ring-purple-100 border-purple-200' : 'border-slate-200'}`}>
                                    <button
                                        onClick={() => setExpandedBannerId(isExpanded ? null : banner.id)}
                                        className="w-full flex items-center gap-4 p-3 hover:bg-slate-50 transition-colors rounded-lg text-left"
                                    >
                                        <div className="w-12 h-12 rounded overflow-hidden border border-slate-100 flex-shrink-0 bg-slate-100">
                                            <img src={banner.preview} alt="" className="w-full h-full object-cover" />
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-slate-900 truncate text-sm">{banner.file.name}</p>
                                            <p className="text-xs text-slate-500">{banner.dimensions.width}x{banner.dimensions.height}</p>
                                        </div>

                                        {hasText && (
                                            <span className="flex items-center gap-1 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-1 rounded-full border border-green-100">
                                                <MessageSquare className="w-3 h-3" />
                                                TEXT ADDED
                                            </span>
                                        )}

                                        {isExpanded ? (
                                            <ChevronUp className="w-5 h-5 text-slate-400" />
                                        ) : (
                                            <ChevronDown className="w-5 h-5 text-slate-400" />
                                        )}
                                    </button>

                                    {isExpanded && (
                                        <div className="px-4 pb-4 pt-2 border-t border-slate-100 animate-in slide-in-from-top-2 duration-200">
                                            <div className="grid grid-cols-1 gap-4">
                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Headline</label>
                                                    <input
                                                        type="text"
                                                        className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all font-medium"
                                                        placeholder="e.g. Summer Sale - 50% Off"
                                                        value={textDataByBanner[banner.id]?.headline || ''}
                                                        onChange={(e) => setTextDataByBanner(prev => ({
                                                            ...prev,
                                                            [banner.id]: { ...prev[banner.id], headline: e.target.value }
                                                        }))}
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Body Copy</label>
                                                    <textarea
                                                        rows={2}
                                                        className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all font-medium resize-none shadow-sm"
                                                        placeholder="e.g. Limited time offer. Shop now."
                                                        value={textDataByBanner[banner.id]?.body_copy || ''}
                                                        onChange={(e) => setTextDataByBanner(prev => ({
                                                            ...prev,
                                                            [banner.id]: { ...prev[banner.id], body_copy: e.target.value }
                                                        }))}
                                                    />
                                                </div>

                                                <div className="grid grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">CTA Text</label>
                                                        <input
                                                            type="text"
                                                            className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all font-medium"
                                                            placeholder="e.g. Shop Now"
                                                            value={textDataByBanner[banner.id]?.cta_text || ''}
                                                            onChange={(e) => setTextDataByBanner(prev => ({
                                                                ...prev,
                                                                [banner.id]: { ...prev[banner.id], cta_text: e.target.value }
                                                            }))}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Tone</label>
                                                        <select
                                                            className="w-full px-3 py-2 text-sm border-2 border-slate-200 rounded-lg focus:border-purple-500 focus:ring-2 focus:ring-purple-100 transition-all font-medium bg-white"
                                                            value={textDataByBanner[banner.id]?.tone || ''}
                                                            onChange={(e) => setTextDataByBanner(prev => ({
                                                                ...prev,
                                                                [banner.id]: { ...prev[banner.id], tone: e.target.value as any }
                                                            }))}
                                                        >
                                                            <option value="">Select tone...</option>
                                                            <option value="urgent">⚡ Urgent</option>
                                                            <option value="friendly">😊 Friendly</option>
                                                            <option value="professional">💼 Professional</option>
                                                            <option value="playful">🎉 Playful</option>
                                                        </select>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>
            )}

            {/* Overall Progress */}
            {isUploading && (
                <div className="fixed bottom-6 right-6 z-50 w-80 shadow-2xl animate-in slide-in-from-bottom-10 fade-in duration-300">
                    <UploadProgress
                        overall={overallProgress}
                        current={Object.keys(uploadProgress).filter(id => uploadProgress[id] === 100).length}
                        total={banners.length}
                    />
                </div>
            )}

            {/* Upload Button */}
            <div className="flex justify-end gap-3 pt-6 border-t border-slate-200">
                <Button
                    variant="primary"
                    size="lg"
                    onClick={validateAndUpload}
                    disabled={!canUpload}
                    className="min-w-[200px]"
                >
                    {isUploading ? (
                        <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Uploading Set...
                        </>
                    ) : (
                        <>
                            <Upload className="w-5 h-5 mr-2" />
                            Upload Set ({banners.length})
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
