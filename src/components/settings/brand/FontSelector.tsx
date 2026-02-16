import React, { useState, useRef, useEffect } from 'react';
import { useBrandFonts, BrandFonts } from '@/hooks/useBrandFonts';
import { Loader2, Check, RotateCcw, Type, Search, ChevronDown } from 'lucide-react';

// --- Custom Searchable Dropdown Component ---
interface SearchableSelectProps {
    options: string[];
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    disabled?: boolean;
}

const SearchableSelect: React.FC<SearchableSelectProps> = ({
    options, value, onChange, placeholder, disabled
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    // Close when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    // Filter options
    const filteredOptions = options.filter(opt =>
        opt.toLowerCase().includes(search.toLowerCase())
    );

    const handleSelect = (option: string) => {
        onChange(option);
        setIsOpen(false);
        setSearch('');
    };

    const toggleOpen = () => {
        if (disabled) return;
        setIsOpen(!isOpen);
        if (!isOpen) {
            // Focus search input next tick
            setTimeout(() => searchInputRef.current?.focus(), 0);
        }
    };

    return (
        <div className="relative" ref={containerRef}>
            <div
                onClick={toggleOpen}
                className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-800 flex items-center justify-between cursor-pointer transition-colors
            ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50' : 'hover:border-blue-400'}
            ${isOpen ? 'border-blue-500 ring-1 ring-blue-500' : 'border-gray-300 dark:border-gray-600'}
        `}
            >
                <span className={`block truncate ${!value ? 'text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                    {value || placeholder}
                </span>
                <ChevronDown className="w-4 h-4 text-gray-400" />
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg max-h-60 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-100">
                    <div className="p-2 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800">
                        <div className="relative">
                            <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-gray-400" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-200 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-1 focus:ring-blue-500"
                                placeholder="Search fonts..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="overflow-y-auto flex-1 p-1">
                        {filteredOptions.length === 0 ? (
                            <div className="p-3 text-sm text-gray-500 text-center">No fonts found</div>
                        ) : (
                            filteredOptions.map((font) => (
                                <div
                                    key={font}
                                    onClick={() => handleSelect(font)}
                                    className={`px-3 py-2 text-sm cursor-pointer rounded-sm flex items-center justify-between group
                        ${value === font ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600' : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800'}
                    `}
                                >
                                    <span style={{ fontFamily: font }}>{font}</span>
                                    {value === font && <Check className="w-3.5 h-3.5" />}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

// --- Main Font Selector Component ---
export const FontSelector: React.FC<{ workspaceId: string }> = ({ workspaceId }) => {
    const {
        googleFonts: fonts,
        googleLoading: loading,
        googleSaving: saving,
        saveGoogleFonts: saveFonts,
        availableFonts,
        loadGoogleFont
    } = useBrandFonts(workspaceId);

    const [localFonts, setLocalFonts] = React.useState<BrandFonts>(fonts);
    const [isDirty, setIsDirty] = React.useState(false);

    // Sync state
    React.useEffect(() => {
        if (!isDirty) {
            setLocalFonts(fonts);
        }
    }, [fonts, isDirty]);

    const handleChange = (key: keyof BrandFonts, value: string) => {
        loadGoogleFont(value); // Load font immediately for preview
        setLocalFonts(prev => {
            const next = { ...prev, [key]: value };
            setIsDirty(JSON.stringify(next) !== JSON.stringify(fonts));
            return next;
        });
    };

    const handleSave = async () => {
        await saveFonts(localFonts);
        setIsDirty(false);
    };

    const handleReset = () => {
        setLocalFonts(fonts);
        setIsDirty(false);
    };

    if (loading) {
        return (
            <div className="p-6 border border-gray-200 dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900/50 flex justify-center items-center h-48">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            </div>
        );
    }

    return (
        <div className="p-6 border border-gray-200 dark:border-gray-800 rounded-xl bg-white dark:bg-gray-900/50 shadow-sm">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                        <Type className="w-5 h-5 text-blue-600" />
                        Standard Fonts
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Choose from popular Google Fonts for headings and body text.
                    </p>
                </div>

                {isDirty && (
                    <div className="flex gap-2 animate-in fade-in slide-in-from-right-2 duration-300">
                        <button
                            onClick={handleReset}
                            disabled={saving}
                            className="p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-md transition-colors"
                            title="Reset changes"
                        >
                            <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            Save Changes
                        </button>
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Heading Font */}
                <div className="space-y-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Heading Font</label>

                    <SearchableSelect
                        options={availableFonts}
                        value={localFonts.heading}
                        onChange={(val) => handleChange('heading', val)}
                        disabled={saving}
                        placeholder="Select a font..."
                    />

                    <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700/50">
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-xs text-gray-400 uppercase tracking-wider">Preview</span>
                        </div>
                        <h4 className="text-3xl font-bold text-gray-900 dark:text-white leading-tight" style={{ fontFamily: localFonts.heading }}>
                            The Quick Brown Fox
                        </h4>
                    </div>
                </div>

                {/* Body Font */}
                <div className="space-y-4">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Body Font</label>

                    <SearchableSelect
                        options={availableFonts}
                        value={localFonts.body}
                        onChange={(val) => handleChange('body', val)}
                        disabled={saving}
                        placeholder="Select a font..."
                    />

                    <div className="p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg border border-gray-100 dark:border-gray-700/50">
                        <div className="flex justify-between items-end mb-2">
                            <span className="text-xs text-gray-400 uppercase tracking-wider">Preview</span>
                        </div>
                        <p className="text-base text-gray-700 dark:text-gray-300 leading-relaxed" style={{ fontFamily: localFonts.body }}>
                            The quick brown fox jumps over the lazy dog.
                            Simple designs are often the most effective.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
