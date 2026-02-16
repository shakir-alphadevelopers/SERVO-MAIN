import React, { useRef } from 'react';
import { useBrandColors, BrandColors } from '@/hooks/useBrandColors';
import { Loader2, Check, RotateCcw, Palette } from 'lucide-react';
import { toast } from 'sonner';

interface ColorSwatchProps {
    label: string;
    colorKey: keyof BrandColors;
    color: string;
    onChange: (key: keyof BrandColors, value: string) => void;
    disabled?: boolean;
}

const ColorSwatch: React.FC<ColorSwatchProps> = ({ label, colorKey, color, onChange, disabled }) => {
    const inputRef = useRef<HTMLInputElement>(null);

    const handleHexChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        onChange(colorKey, e.target.value);
    };

    const handleDivClick = () => {
        if (!disabled && inputRef.current) {
            inputRef.current.click();
        }
    };

    return (
        <div className="flex flex-col space-y-2">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{label}</span>
            <div className="flex items-center space-x-3">
                {/* Visual Swatch */}
                <div
                    onClick={handleDivClick}
                    className="w-12 h-12 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm cursor-pointer hover:scale-105 transition-transform relative overflow-hidden group"
                    style={{ backgroundColor: color }}
                >
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
                    <input
                        ref={inputRef}
                        type="color"
                        value={color}
                        onChange={(e) => onChange(colorKey, e.target.value)}
                        disabled={disabled}
                        className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                </div>

                {/* Hex Input */}
                <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <span className="text-gray-500 text-sm">#</span>
                    </div>
                    <input
                        type="text"
                        value={color.replace('#', '')}
                        onChange={handleHexChange}
                        maxLength={6}
                        disabled={disabled}
                        className="pl-7 pr-3 py-2 w-28 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none uppercase font-mono"
                    />
                </div>
            </div>
        </div>
    );
};

export const ColorPalette: React.FC<{ workspaceId: string }> = ({ workspaceId }) => {
    const { palette, loading, saving, saveColors, isValidHex } = useBrandColors(workspaceId);
    const [localPalette, setLocalPalette] = React.useState<BrandColors>(palette);
    const [isDirty, setIsDirty] = React.useState(false);

    // Sync local state when hook state updates (initial load)
    React.useEffect(() => {
        if (!isDirty) {
            setLocalPalette(palette);
        }
    }, [palette, isDirty]);

    const handleChange = (key: keyof BrandColors, value: string) => {
        let newValue = value;
        // If typing in hex input, might not have #
        if (!value.startsWith('#')) {
            newValue = '#' + value;
        }

        setLocalPalette(prev => {
            const next = { ...prev, [key]: newValue };
            setIsDirty(JSON.stringify(next) !== JSON.stringify(palette));
            return next;
        });
    };

    const handleSave = async () => {
        // Validate all before saving
        if (!isValidHex(localPalette.primary) || !isValidHex(localPalette.secondary) || (localPalette.accent && !isValidHex(localPalette.accent))) {
            toast.error("Please fix invalid hex codes before saving.");
            return;
        }
        await saveColors(localPalette);
        setIsDirty(false);
    };

    const handleReset = () => {
        setLocalPalette(palette);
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
                        <Palette className="w-5 h-5 text-blue-600" />
                        Brand Colors
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Define your brand's color palette for consistent designs.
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <ColorSwatch
                    label="Primary Color"
                    colorKey="primary"
                    color={localPalette.primary}
                    onChange={handleChange}
                    disabled={saving}
                />
                <ColorSwatch
                    label="Secondary Color"
                    colorKey="secondary"
                    color={localPalette.secondary}
                    onChange={handleChange}
                    disabled={saving}
                />
                <ColorSwatch
                    label="Accent Color"
                    colorKey="accent"
                    color={localPalette.accent}
                    onChange={handleChange}
                    disabled={saving}
                />
            </div>
        </div>
    );
};
