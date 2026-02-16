import React, { useState } from 'react';
import {
  Trophy,
  MousePointer2,
  Target,
  BarChart3,
  TrendingUp,
  Edit3
} from 'lucide-react';
import { Badge, Button, Tooltip } from '@/components/shared/ui/UIComponents';
import { PerformanceEditorModal } from './performance/PerformanceEditorModal';

interface PerformanceMetricsCardProps {
  dna: import('@/services/storage/types').CreativeDNA;
  onRefresh?: () => void;
}

export const PerformanceMetricsCard: React.FC<PerformanceMetricsCardProps> = ({ dna, onRefresh }) => {
  const [showEditor, setShowEditor] = useState(false);
  const perf = dna.performance;

  if (!perf) {
    return (
      <div className="p-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200">
        <div className="w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
          <BarChart3 className="w-6 h-6 text-slate-400" />
        </div>
        <p className="text-slate-500 font-medium">No performance data available yet.</p>
        <Button
          variant="outline"
          size="sm"
          className="mt-4"
          onClick={() => setShowEditor(true)}
        >
          Add Performance Data
        </Button>
        {showEditor && (
          <PerformanceEditorModal
            creativeId={dna.id}
            currentPerformance={{
              impressions: 0,
              clicks: 0,
              conversions: 0
            }}
            onClose={() => setShowEditor(false)}
            onSave={() => {
              setShowEditor(false);
              onRefresh?.();
            }}
          />
        )}
      </div>
    );
  }

  const getStatusConfig = (status: string): { variant: 'success' | 'warning' | 'danger' | 'default', icon: string, label: string } => {
    switch (status) {
      case 'winning':
        return { variant: 'success', icon: '🏆', label: 'Winning Creative' };
      case 'testing':
        return { variant: 'warning', icon: '⚡', label: 'In Testing' };
      case 'losing':
        return { variant: 'danger', icon: '📉', label: 'Underperforming' };
      default:
        return { variant: 'default', icon: '❓', label: 'Unknown Status' };
    }
  };

  const config = getStatusConfig(perf.status);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-black text-slate-800 flex items-center gap-2">
          <Trophy className="w-5 h-5 text-indigo-500" />
          Performance Metrics
        </h3>
        <div className="flex items-center gap-2">
          <Badge variant={config.variant}>
            <span className="mr-1.5">{config.icon}</span>
            {config.label}
          </Badge>
          <Tooltip content="Edit Performance">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowEditor(true)}
              className="h-8 w-8 p-0 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600"
            >
              <Edit3 className="w-4 h-4" />
            </Button>
          </Tooltip>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Impressions */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 relative group overflow-hidden">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
            <BarChart3 className="w-16 h-16 text-indigo-600" />
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Impressions</p>
          <p className="text-2xl font-black text-slate-900">{perf.impressions.toLocaleString()}</p>
        </div>

        {/* CTR */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 relative group overflow-hidden">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
            <MousePointer2 className="w-16 h-16 text-indigo-600" />
          </div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">CTR</p>
            {perf.ctr >= 0.015 && <TrendingUp className="w-4 h-4 text-emerald-500" />}
          </div>
          <p className="text-2xl font-black text-slate-900">{(perf.ctr * 100).toFixed(2)}%</p>
          <p className="text-[10px] font-bold text-slate-400 mt-1">{perf.clicks.toLocaleString()} clicks</p>
        </div>

        {/* Conversions */}
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 relative group overflow-hidden">
          <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-opacity">
            <Target className="w-16 h-16 text-indigo-600" />
          </div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Conversions</p>
            <span className="text-[10px] font-bold text-slate-400">{(perf.conversion_rate * 100).toFixed(2)}% CR</span>
          </div>
          <p className="text-2xl font-black text-slate-900">{perf.conversions.toLocaleString()}</p>
        </div>
      </div>

      {showEditor && (
        <PerformanceEditorModal
          creativeId={dna.id}
          currentPerformance={{
            impressions: perf.impressions,
            clicks: perf.clicks,
            conversions: perf.conversions
          }}
          onClose={() => setShowEditor(false)}
          onSave={() => {
            setShowEditor(false);
            onRefresh?.();
          }}
        />
      )}

      <div className="text-[10px] text-slate-400 font-medium italic text-center">
        * Metrics are synchronized from connected ad accounts every 24h.
      </div>
    </div>
  );
};
