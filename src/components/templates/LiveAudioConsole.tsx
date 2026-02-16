
import React from 'react';
import { X, Lock, Brain } from 'lucide-react';
import { AnalysisLanguage, Dataset } from '@/types';

interface LiveAudioConsoleProps {
  language: AnalysisLanguage;
  dataset: Dataset | null;
  onClose: () => void;
}

export const LiveAudioConsole: React.FC<LiveAudioConsoleProps> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-[300] bg-slate-950/90 backdrop-blur-2xl flex items-center justify-center p-6 animate-in fade-in duration-500">
      <div className="w-full max-w-lg bg-slate-900 border border-white/10 rounded-[3rem] shadow-2xl p-12 relative overflow-hidden flex flex-col items-center gap-8 text-center">
        <button onClick={onClose} className="absolute top-8 right-8 p-4 bg-white/5 hover:bg-white/10 rounded-full text-white transition-all"><X className="w-6 h-6" /></button>
        
        <div className="p-6 bg-indigo-500/10 rounded-full text-indigo-400 border border-indigo-500/20">
            <Lock className="w-12 h-12" />
        </div>

        <div className="space-y-4">
           <h2 className="text-3xl font-black text-white tracking-tight">Security Upgrade</h2>
           <p className="text-slate-400 font-medium">
             Live Audio Analysis is temporarily unavailable while we migrate to our secure Cloud Backend infrastructure. Text analysis remains fully operational.
           </p>
        </div>

        <button onClick={onClose} className="px-8 py-4 bg-white text-slate-900 rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-slate-200 transition-all">
            Return to Dashboard
        </button>
      </div>
    </div>
  );
};
