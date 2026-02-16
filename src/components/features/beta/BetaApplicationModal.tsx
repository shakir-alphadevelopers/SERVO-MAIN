import React, { useState } from 'react';
import { X, Loader2, CheckCircle2 } from 'lucide-react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/services/core/firebase';

interface BetaApplicationModalProps {
    isOpen: boolean;
    onClose: () => void;
    userId: string;
    workspaceId?: string;
    userEmail: string;
}

const PLATFORM_OPTIONS = ["Meta (Facebook/Instagram)", "Google Ads", "TikTok", "LinkedIn", "Other"];
const BUDGET_OPTIONS = ["<€300", "€300-1000", "€1000-3000", "€3000+"];

export const BetaApplicationModal: React.FC<BetaApplicationModalProps> = ({
    isOpen,
    onClose,
    userId,
    workspaceId,
    userEmail
}) => {
    const [step, setStep] = useState<'form' | 'success'>('form');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        platforms: [] as string[],
        monthlyBudget: '',
        biggestChallenge: '',
        feedbackConsent: false
    });

    if (!isOpen) return null;

    const handlePlatformToggle = (platform: string) => {
        setFormData(prev => ({
            ...prev,
            platforms: prev.platforms.includes(platform)
                ? prev.platforms.filter(p => p !== platform)
                : [...prev.platforms, platform]
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        // Basic Validation
        if (!formData.firstName || !formData.lastName || !formData.monthlyBudget) {
            setError("Please fill in all required fields.");
            return;
        }
        if (!formData.feedbackConsent) {
            setError("You must agree to provide feedback during the beta.");
            return;
        }

        setLoading(true);

        try {
            const submitBeta = httpsCallable(functions, 'submitBetaApplication');

            await submitBeta({
                userId,
                workspaceId,
                email: userEmail, // Validated on backend against auth token, but sent for convenience
                ...formData
            });

            setStep('success');
        } catch (err: any) {
            console.error("Beta submission error:", err);
            setError(err.message || "Failed to submit application. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Modal */}
            <div className="relative bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-300">

                {/* Header */}
                <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                            Apply for Private Beta
                        </h2>
                        <p className="text-slate-500 text-sm font-medium">
                            Join the waiting list for early access and exclusive features.
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                    >
                        <X className="w-6 h-6" />
                    </button>
                </div>

                {/* Success State */}
                {step === 'success' ? (
                    <div className="p-12 text-center flex flex-col items-center">
                        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
                            <CheckCircle2 className="w-10 h-10" />
                        </div>
                        <h3 className="text-2xl font-black text-slate-900 mb-2">Application Received!</h3>
                        <p className="text-slate-600 max-w-md mx-auto mb-8">
                            Thanks for your interest in Cervo. We'll review your application and get back to you at <strong>{userEmail}</strong> as soon as a spot opens up.
                        </p>
                        <button
                            onClick={onClose}
                            className="px-8 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-indigo-600 transition-colors"
                        >
                            Got it
                        </button>
                    </div>
                ) : (
                    /* Form State */
                    <div className="p-8 max-h-[70vh] overflow-y-auto custom-scrollbar">
                        <form onSubmit={handleSubmit} className="space-y-6">

                            {/* Name Row */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">First Name <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        value={formData.firstName}
                                        onChange={e => setFormData({ ...formData, firstName: e.target.value })}
                                        className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-indigo-500 focus:outline-none font-medium text-slate-900 transition-colors"
                                        placeholder="Jane"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Last Name <span className="text-rose-500">*</span></label>
                                    <input
                                        type="text"
                                        value={formData.lastName}
                                        onChange={e => setFormData({ ...formData, lastName: e.target.value })}
                                        className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-indigo-500 focus:outline-none font-medium text-slate-900 transition-colors"
                                        placeholder="Doe"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Email (Readonly) */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Email Address</label>
                                <input
                                    type="email"
                                    value={userEmail}
                                    disabled
                                    className="w-full px-4 py-3 bg-slate-100 border-2 border-transparent rounded-xl text-slate-500 font-medium cursor-not-allowed"
                                />
                            </div>

                            {/* Monthly Budget */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Monthly Ad Spend <span className="text-rose-500">*</span></label>
                                <div className="grid grid-cols-2 gap-3">
                                    {BUDGET_OPTIONS.map(opt => (
                                        <button
                                            key={opt}
                                            type="button"
                                            onClick={() => setFormData({ ...formData, monthlyBudget: opt })}
                                            className={`px-4 py-3 rounded-xl text-sm font-bold border-2 transition-all ${formData.monthlyBudget === opt
                                                ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                                                : "border-slate-100 bg-white text-slate-600 hover:border-slate-200"
                                                }`}
                                        >
                                            {opt}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Platforms */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">Ad Platforms Used</label>
                                <div className="flex flex-wrap gap-2">
                                    {PLATFORM_OPTIONS.map(platform => (
                                        <button
                                            key={platform}
                                            type="button"
                                            onClick={() => handlePlatformToggle(platform)}
                                            className={`px-3 py-2 rounded-lg text-xs font-bold border transition-all ${formData.platforms.includes(platform)
                                                ? "bg-slate-900 border-slate-900 text-white"
                                                : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                                                }`}
                                        >
                                            {platform}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Challenge */}
                            <div className="space-y-2">
                                <label className="text-xs font-bold uppercase text-slate-500 tracking-wider">What's your biggest challenge with ads?</label>
                                <textarea
                                    rows={3}
                                    value={formData.biggestChallenge}
                                    onChange={e => setFormData({ ...formData, biggestChallenge: e.target.value })}
                                    className="w-full px-4 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:border-indigo-500 focus:outline-none font-medium text-slate-900 transition-colors resize-none"
                                    placeholder="e.g. Scaling without increasing CPA..."
                                />
                            </div>

                            {/* Consent */}
                            <label className="flex items-start gap-3 p-4 bg-indigo-50/50 rounded-xl cursor-pointer hover:bg-indigo-50 transition-colors">
                                <input
                                    type="checkbox"
                                    checked={formData.feedbackConsent}
                                    onChange={e => setFormData({ ...formData, feedbackConsent: e.target.checked })}
                                    className="mt-1 w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                                />
                                <span className="text-sm text-slate-600 font-medium">
                                    I agree to provide feedback on my experience and understand that beta features may change.
                                </span>
                            </label>

                            {/* Error & Actions */}
                            <div className="pt-2">
                                {error && (
                                    <div className="mb-4 bg-rose-50 text-rose-600 px-4 py-3 rounded-xl text-sm font-bold border border-rose-100">
                                        {error}
                                    </div>
                                )}

                                <div className="flex justify-end gap-4">
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="px-6 py-3 text-slate-500 font-bold hover:text-slate-800 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className="px-8 py-3 bg-slate-900 text-white font-bold rounded-xl hover:bg-indigo-600 hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                                    >
                                        {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                                        {loading ? "Submitting..." : "Submit Application"}
                                    </button>
                                </div>
                            </div>

                        </form>
                    </div>
                )}
            </div>
        </div>
    );
};
