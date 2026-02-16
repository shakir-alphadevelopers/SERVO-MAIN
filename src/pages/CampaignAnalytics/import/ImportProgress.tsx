import React from 'react';
import { Loader2 } from 'lucide-react';

export default function ImportProgress() {
    return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
            <Loader2 className="w-12 h-12 text-indigo-600 animate-spin mb-4" />
            <h3 className="text-xl font-semibold text-slate-900">Importing Campaign...</h3>
            <p className="text-slate-500 mt-2 max-w-sm">
                We are parsing your data, analyzing performance metrics, and generating initial insights.
            </p>

            <div className="w-full max-w-xs bg-slate-100 rounded-full h-2 mt-8 overflow-hidden">
                <div className="bg-indigo-600 h-full rounded-full animate-pulse w-3/4"></div>
            </div>
        </div>
    );
}
