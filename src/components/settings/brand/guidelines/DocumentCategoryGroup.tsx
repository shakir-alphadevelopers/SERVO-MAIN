import { DocumentCard } from './DocumentCard';
import { GuidelineDocument, DocumentCategory } from '@/hooks/useBrandGuidelines';
import { Info } from 'lucide-react';

interface DocumentCategoryGroupProps {
    title: string;
    description: string;
    documents: GuidelineDocument[];
    category: DocumentCategory;
    maxDocuments?: number;
    isImageGallery?: boolean;
}

export function DocumentCategoryGroup({
    title,
    description,
    documents,
    category,
    maxDocuments,
    isImageGallery = false
}: DocumentCategoryGroupProps) {

    // If no documents and not image gallery (which might show emptiness differently or just hide), 
    // usually we hide the entire group if empty to avoid clutter, 
    // OR we show it empty to show "You can upload X here".
    // Plan suggests distinct upload area, then lists. 
    // Let's show it only if consistent with typical designs.
    // Actually, if we have a central uploader, we might want to show where files WENT.
    // BUT the uploader is generic. So showing these groups ONLY if they have content is cleaner.
    if (documents.length === 0) {
        return null;
    }

    return (
        <div className="space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 dark:border-gray-800 pb-2">
                <div>
                    <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-200 uppercase tracking-wider">
                        {title}
                    </h4>
                    <p className="text-xs text-gray-500 mt-0.5">{description}</p>
                </div>

                {maxDocuments && (
                    <div className="flex items-center text-xs text-gray-400 bg-gray-50 dark:bg-gray-800 px-2 py-1 rounded">
                        <Info className="w-3 h-3 mr-1" />
                        {documents.length} / {maxDocuments}
                    </div>
                )}
            </div>

            {/* Document Grid */}
            <div className={`
        grid gap-4
        ${isImageGallery ? 'grid-cols-2 md:grid-cols-4 lg:grid-cols-5' : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'}
      `}>
                {documents.map((doc) => (
                    <DocumentCard
                        key={doc.id}
                        document={doc}
                        isImageThumbnail={isImageGallery}
                    />
                ))}
            </div>
        </div>
    );
}
