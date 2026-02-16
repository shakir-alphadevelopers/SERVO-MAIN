import React, { useEffect, useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions, db } from '@/services/core/firebase';
import { collection, query, where, orderBy, onSnapshot, Timestamp } from 'firebase/firestore';
import { Loader2, Check, X, ShieldAlert, ArrowLeft } from 'lucide-react';
import { LearningDebugPanel } from '@/components/features/admin/LearningDebugPanel';
import { MetaSyncMonitor } from '@/components/admin/MetaSyncMonitor';

interface AdminBetaViewProps {
    onBack: () => void;
}

interface BetaApplication {
    id: string;
    userId: string;
    firstName: string;
    lastName: string;
    email: string;
    monthlyBudget: string;
    biggestChallenge: string;
    platforms: string[];
    status: 'pending' | 'approved' | 'rejected';
    createdAt: Timestamp;
}

export const AdminBetaView: React.FC<AdminBetaViewProps> = ({ onBack }) => {
    const [applications, setApplications] = useState<BetaApplication[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [processingId, setProcessingId] = useState<string | null>(null);

    useEffect(() => {
        // Listen to pending applications
        const q = query(
            collection(db, "betaApplications"),
            where("status", "==", "pending")
            // orderBy("createdAt", "desc") // Removed to avoid index issues
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const apps = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })) as BetaApplication[];

            // Sort client-side
            apps.sort((a, b) => {
                const tA = a.createdAt?.seconds || 0;
                const tB = b.createdAt?.seconds || 0;
                return tB - tA;
            });

            setApplications(apps);
            setLoading(false);
            setError(null);
        }, (err) => {
            console.error("Failed to fetch applications:", err);
            setError(`Failed to fetch: ${err.message}. Check console permissions.`);
            setLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const handleAction = async (appId: string, action: 'approve' | 'reject') => {
        setProcessingId(appId);
        try {
            const manageBeta = httpsCallable(functions, 'manageBetaApplication');
            await manageBeta({ applicationId: appId, action });
            // UI updates automatically via snapshot
        } catch (err: any) {
            console.error(`Failed to ${action}:`, err);
            alert(`Failed to ${action}: ${err.message}`);
        } finally {
            setProcessingId(null);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-screen bg-slate-50">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 p-8">
            <div className="max-w-7xl mx-auto">
                <div className="flex items-center gap-4 mb-8">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-white rounded-lg transition-colors flex items-center gap-2 text-slate-500 font-bold uppercase text-xs tracking-widest"
                    >
                        <ArrowLeft className="w-5 h-5" />
                        Back
                    </button>
                    <div>
                        <h1 className="text-3xl font-black text-slate-900">Beta Applications</h1>
                        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium">
                            <ShieldAlert className="w-4 h-4 text-indigo-500" />
                            Admin Area • {applications.length} Pending
                        </div>
                    </div>
                </div>

                {error && (
                    <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-600 font-bold flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5" />
                        {error}
                    </div>
                )}

                <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden mb-12">
                    {applications.length === 0 ? (
                        <div className="p-12 text-center text-slate-400 font-medium">
                            No pending applications. Good job!
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 border-b border-slate-100">
                                    <tr>
                                        <th className="px-6 py-4 text-xs font-black uppercase text-slate-500 tracking-wider">User</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase text-slate-500 tracking-wider">Platforms</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase text-slate-500 tracking-wider">Budget</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase text-slate-500 tracking-wider">Challenge</th>
                                        <th className="px-6 py-4 text-xs font-black uppercase text-slate-500 tracking-wider text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {applications.map((app) => (
                                        <tr key={app.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-bold text-slate-900">{app.firstName} {app.lastName}</div>
                                                <div className="text-sm text-slate-500">{app.email}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex flex-wrap gap-1">
                                                    {app.platforms?.map(p => (
                                                        <span key={p} className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-bold uppercase">
                                                            {p.split(' ')[0]} {/* Shorten platform name */}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className="font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded text-xs">
                                                    {app.monthlyBudget}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="max-w-xs text-sm text-slate-600">
                                                    <p className="truncate" title={app.biggestChallenge}>
                                                        {app.biggestChallenge || "-"}
                                                    </p>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        onClick={() => handleAction(app.id, 'reject')}
                                                        disabled={!!processingId}
                                                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors disabled:opacity-50"
                                                        title="Reject"
                                                    >
                                                        <X className="w-5 h-5" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleAction(app.id, 'approve')}
                                                        disabled={!!processingId}
                                                        className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors disabled:opacity-50"
                                                        title="Approve"
                                                    >
                                                        {processingId === app.id ? (
                                                            <Loader2 className="w-5 h-5 animate-spin" />
                                                        ) : (
                                                            <Check className="w-5 h-5" />
                                                        )}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* System Diagnostics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 mb-4">API Monitoring</h2>
                        <MetaSyncMonitor />
                    </div>
                    <div>
                        <h2 className="text-2xl font-black text-slate-900 mb-4">Learning Engine</h2>
                        <LearningDebugPanel />
                    </div>
                </div>
            </div>
        </div>
    );
};
