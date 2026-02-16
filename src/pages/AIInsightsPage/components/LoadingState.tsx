
import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingState() {
    return (
        <div className="min-h-[400px] flex flex-col items-center justify-center space-y-4">
            <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
            <p className="text-slate-500 font-medium">Loading Insights...</p>
        </div>
    );
}
