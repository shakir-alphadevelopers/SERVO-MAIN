import { useBrandGuidelines } from '@/hooks/useBrandGuidelines';
import { DocumentUploader } from './DocumentUploader';
import { DocumentCategoryGroup } from './DocumentCategoryGroup';
import { BookOpen, FileText } from 'lucide-react';

export function GuidelinesSection() {
    const { documents, isLoading } = useBrandGuidelines();

    // Group documents by category
    const brandGuidelines = documents.filter(d => d.type === 'brand_guidelines');
    const toneOfVoice = documents.filter(d => d.type === 'tone_of_voice');
    const messagingGuide = documents.filter(d => d.type === 'messaging_guide');
    const visualExamples = documents.filter(d => d.type === 'visual_examples');

    const isEmpty = documents.length === 0;

    return (
        <div className="guidelines-section space-y-8 animate-in fade-in duration-500">
            <div className="flex items-start gap-4">
                <div className="p-2 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
                    <BookOpen className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Brand Guidelines</h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Upload your central brand documents (PDF) and visual examples.
                        The AI will use these to better understand your brand identity.
                    </p>
                </div>
            </div>

            {/* Upload Area */}
            <DocumentUploader />

            {/* Loading State or Empty State or Document Lists */}

            {isEmpty && !isLoading && (
                <div className="text-center py-8 border border-dashed border-gray-200 dark:border-gray-800 rounded-lg bg-gray-50/50 dark:bg-gray-900/20">
                    <p className="text-sm text-gray-400">No documents uploaded yet.</p>
                </div>
            )}

            {!isLoading && !isEmpty && (
                <div className="space-y-8 pl-1">
                    <DocumentCategoryGroup
                        title="Brand Guidelines"
                        description="The central brand book or style guide (PDF)"
                        documents={brandGuidelines}
                        category="brand_guidelines"
                        maxDocuments={1}
                    />

                    <DocumentCategoryGroup
                        title="Tone of Voice"
                        description="Guides on how the brand speaks and writes"
                        documents={toneOfVoice}
                        category="tone_of_voice"
                        maxDocuments={1}
                    />

                    <DocumentCategoryGroup
                        title="Messaging Guide"
                        description="Key value propositions and messaging pillars"
                        documents={messagingGuide}
                        category="messaging_guide"
                        maxDocuments={1}
                    />

                    <DocumentCategoryGroup
                        title="Visual Examples"
                        description="Collection of on-brand imagery for reference"
                        documents={visualExamples}
                        category="visual_examples"
                        isImageGallery
                    />
                </div>
            )}
        </div>
    );
}
