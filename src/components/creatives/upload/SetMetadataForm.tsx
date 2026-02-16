import React, { useState } from 'react';
import { Button } from '@/components/shared/ui/UIComponents'; // Using shared components or standard generic UI
import { X } from 'lucide-react';

interface SetMetadataFormProps {
    name: string;
    onNameChange: (name: string) => void;
    description: string;
    onDescriptionChange: (desc: string) => void;
    tags: string[];
    onTagsChange: (tags: string[]) => void;
    errors: Record<string, string>;
}

export function SetMetadataForm({
    name,
    onNameChange,
    description,
    onDescriptionChange,
    tags,
    onTagsChange,
    errors
}: SetMetadataFormProps) {
    const [tagInput, setTagInput] = useState('');

    const handleTagKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            const tag = tagInput.trim();
            if (tag && !tags.includes(tag)) {
                onTagsChange([...tags, tag]);
            }
            setTagInput('');
        }
    };

    const removeTag = (tagToRemove: string) => {
        onTagsChange(tags.filter(t => t !== tagToRemove));
    };

    return (
        <div className="space-y-6 bg-white border border-slate-100 rounded-2xl p-6 shadow-sm">
            <div>
                <h3 className="text-lg font-bold text-slate-900">Set Information</h3>
                <p className="text-sm text-slate-500">Provide details for this banner collection.</p>
            </div>

            <div className="space-y-4">
                {/* Name */}
                <div>
                    <label htmlFor="set-name" className="block text-sm font-bold text-slate-700 mb-1">
                        Set Name <span className="text-red-500">*</span>
                    </label>
                    <input
                        id="set-name"
                        type="text"
                        value={name}
                        onChange={(e) => onNameChange(e.target.value)}
                        placeholder="e.g., Summer Sale 2024"
                        maxLength={100}
                        className={`w-full px-4 py-2 rounded-xl border ${errors.name ? 'border-red-500 focus:ring-red-500' : 'border-slate-200 focus:ring-indigo-500'} bg-slate-50 outline-none focus:ring-2 transition-all font-medium text-slate-900`}
                    />
                    {errors.name && (
                        <p className="text-xs font-bold text-red-500 mt-1">{errors.name}</p>
                    )}
                </div>

                {/* Description */}
                <div>
                    <label htmlFor="set-description" className="block text-sm font-bold text-slate-700 mb-1">
                        Description <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                        id="set-description"
                        value={description}
                        onChange={(e) => onDescriptionChange(e.target.value)}
                        placeholder="Describe this banner set..."
                        maxLength={500}
                        rows={3}
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium text-slate-900 resize-none"
                    />
                </div>

                {/* Tags */}
                <div>
                    <label htmlFor="set-tags" className="block text-sm font-bold text-slate-700 mb-1">
                        Tags <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                        id="set-tags"
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={handleTagKeyDown}
                        placeholder="campaign, summer, sale (press Enter to add)"
                        className="w-full px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 outline-none focus:ring-2 focus:ring-indigo-500 transition-all font-medium text-slate-900"
                    />
                    {tags.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                            {tags.map((tag) => (
                                <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold capitalize border border-indigo-100">
                                    {tag}
                                    <button
                                        onClick={() => removeTag(tag)}
                                        className="hover:text-red-500 transition-colors"
                                    >
                                        <X className="w-3 h-3" />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
