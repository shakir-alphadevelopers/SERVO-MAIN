import React from 'react';
import { Loader2 } from 'lucide-react';

export default function LoadingState() {
    return (
        <div className="loading-state">
            <Loader2 className="animate-spin" size={32} color="#6366f1" />
            <p>Loading tests...</p>
        </div>
    );
}
