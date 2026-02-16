
import React, { useState, useEffect } from 'react';
import { AnalysisLanguage, SimulationInputs, SimulationResult } from '@/types';
import { runAiSimulation } from '@/services/api/geminiService';
import { useUserProfile } from '@/hooks/useUserProfile';
import { SimulationWizard } from './SimulationWizard';
import { SimulationResults } from './SimulationResults';
import { ArrowUpRight, Key } from 'lucide-react';
import { FeedbackWrapper } from '@/components/shared/FeedbackWrapper';

interface StrategyArchitectProps {
  language: AnalysisLanguage;
  onBack: () => void;
}

export const StrategyArchitect: React.FC<StrategyArchitectProps> = ({ language, onBack }) => {
  const { profile } = useUserProfile();
  const [view, setView] = useState<'WIZARD' | 'LOADING' | 'RESULTS'>('WIZARD');
  const [simInputs, setSimInputs] = useState<SimulationInputs | null>(null);
  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [simProgress, setSimProgress] = useState(0);

  // Progress Bar Logic specific to this component
  useEffect(() => {
    let interval: any;
    if (view === 'LOADING') {
      setSimProgress(0);
      interval = setInterval(() => {
        setSimProgress(prev => {
          if (prev >= 98) return prev;
          // Non-linear progress
          const remaining = 100 - prev;
          const increment = Math.max(0.05, Math.random() * (remaining / 30));
          return Math.min(99, prev + increment);
        });
      }, 50);
    }
    return () => clearInterval(interval);
  }, [view]);

  const handleGenerateSimulation = async (inputs: SimulationInputs) => {
    setView('LOADING');
    setSimInputs(inputs);
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;

    if (!profile?.uid || !workspaceId) {
      console.warn("Profile not loaded, cannot generate simulation");
      setView('WIZARD');
      return;
    }
    try {
      const result = await runAiSimulation(profile.uid, workspaceId, inputs, language);
      setSimResult(result);
      setSimProgress(100);
      // Small delay to show 100% completion
      setTimeout(() => {
        setView('RESULTS');
      }, 800);
    } catch (err) {
      console.error(err);
      setView('WIZARD'); // Go back on error
    }
  };

  const handleTweakSimulation = async (newInputs: SimulationInputs) => {
    setSimInputs(newInputs);
    setView('LOADING');
    // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
    const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;

    if (!profile?.uid || !workspaceId) {
      console.warn('Profile not loaded, cannot tweak simulation');
      setView('RESULTS');
      return;
    }
    try {
      const result = await runAiSimulation(profile.uid, workspaceId, newInputs, language);
      setSimResult(result);
      setSimProgress(100);
      setTimeout(() => setView('RESULTS'), 800);
    } catch (err) {
      console.error(err);
      setView('RESULTS'); // Return to results on error
    }
  };

  // --- RENDER LOADING SCREEN ---
  if (view === 'LOADING') {
    return (
      <div className="fixed inset-0 bg-[#020617] z-[200] flex flex-col items-center justify-center text-white animate-in fade-in duration-700">
        <div className="w-full max-w-4xl px-6 flex flex-col items-center text-center space-y-10">
          <h2 className="text-5xl md:text-7xl font-black tracking-tighter text-white mb-4 drop-shadow-2xl">
            Architecting Strategy...
          </h2>
          <div className="w-full max-w-md mx-auto space-y-4">
            <div className="flex justify-between items-end px-1">
              <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-indigo-400 animate-pulse">
                INITIALIZING ARCHITECT ENGINES...
              </span>
              <span className="text-base font-black text-white tabular-nums tracking-tight">
                {Math.round(simProgress)}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
              <div
                className="h-full bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)] transition-all duration-100 ease-linear rounded-full"
                style={{ width: `${simProgress}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- RENDER RESULTS ---
  if (view === 'RESULTS' && simResult && simInputs) {
    return (
      <div className="max-w-[1500px] mx-auto px-4 py-12">
        <div className="flex justify-between items-center mb-10">
          <button onClick={onBack} className="flex items-center gap-2 text-slate-400 font-black text-xs uppercase hover:text-slate-900 tracking-widest transition-colors">
            Back to Home
          </button>
          <div className="flex bg-slate-200/50 p-1 rounded-2xl">
            <span className="px-4 py-2 text-[10px] font-black uppercase rounded-xl bg-white text-slate-900 shadow-sm">{language}</span>
          </div>
        </div>
        <FeedbackWrapper
          data={simResult}
          context={`Strategy: ${simInputs.product} (${simInputs.businessType})`}
          type="strategy_generation"
          className="bg-white rounded-2xl p-6 border border-slate-100 shadow-sm"
        >
          <SimulationResults
            result={simResult}
            inputs={simInputs}
            onTweak={handleTweakSimulation}
            onViewAudit={() => { }}
            language={language}
            isUpdating={false}
          />
        </FeedbackWrapper>
      </div>
    );
  }

  // --- RENDER WIZARD (Default) ---
  return (
    <SimulationWizard
      language={language}
      onCancel={onBack}
      onGenerate={handleGenerateSimulation}
    />
  );
};
