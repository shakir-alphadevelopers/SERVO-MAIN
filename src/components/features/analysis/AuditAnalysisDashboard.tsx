import { createPortal } from 'react-dom';
import { useState, useRef, useEffect, Fragment } from 'react';
import { SynthesisStatus } from './components/SynthesisStatus';
import { AdPilotAnalysis } from '@/types';
import { InsightComparison } from './InsightComparison';
import { AnalysisComments } from './AnalysisComments';
import { PerformanceAnalyticsChart } from './components/PerformanceAnalyticsChart';
import { AuditAIConsole } from './components/AuditAIConsole';
import { MarketContextPanel } from './components/MarketContextPanel';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend,
  ScatterChart,
  Scatter,
  ZAxis,
  AreaChart,
  Area
} from 'recharts';
import {
  TrendingUp,
  ShieldAlert,
  ListChecks,
  Target,
  AlertCircle,
  CheckCircle2,
  Zap,
  X,
  Loader2,
  Maximize2,
  Info,
  DollarSign,
  MousePointerClick,
  Eye,
  BarChart3,
  HelpCircle,
  ArrowDown,
  Sparkles,
  Minus,
  TrendingDown,
  SignalHigh,
  SignalMedium,
  SignalLow,
  Filter
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AISResult } from '@/types';
import "@/styles/liquid-glass.css";
import { DeepInsightCard } from './components/DeepInsightCard';
import { StrategicActionsGrid } from '../meta/Dashboard/StrategicActionsGrid';

interface AnalysisViewProps {
  data: AdPilotAnalysis | null;
  previousData?: AdPilotAnalysis | null;
  isLoading: boolean;
  onNavigateToActionCenter?: (actionIds: string[], strategicTitle: string) => void;
}

// Skeleton Loader Component
const SkeletonCard = () => (
  <div className="liquid-glass-premium rounded-3xl p-6 shadow-sm animate-pulse">
    <div className="h-4 bg-slate-200 rounded-lg mb-3 w-3/4"></div>
    <div className="h-3 bg-slate-200 rounded-lg mb-6 w-full"></div>
    <div className="h-10 bg-slate-100 rounded-xl"></div>
  </div>
);

// Animated Counter Component
const CountUp: React.FC<{ end: number; duration?: number }> = ({ end, duration = 1.5 }) => {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let startTime: number;
    let animationFrame: number;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = timestamp - startTime;
      const percentage = Math.min(progress / (duration * 1000), 1);

      // Easing: EaseOutQuart
      const ease = 1 - Math.pow(1 - percentage, 4);

      setCount(Math.round(ease * end));

      if (percentage < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [end, duration]);

  return <>{count}</>;
};

// Score Gauge Component
const ScoreGauge: React.FC<{ ais: number | AISResult; microBridge?: string }> = ({ ais, microBridge }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const openTimerRef = useRef<NodeJS.Timeout | null>(null);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    openTimerRef.current = setTimeout(() => {
      setShowTooltip(true);
    }, 150);
  };

  const handleMouseLeave = () => {
    if (openTimerRef.current) clearTimeout(openTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setShowTooltip(false);
    }, 200);
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowTooltip(prev => !prev);
  };

  // Determine score and availability
  const isLegacy = typeof ais === 'number';
  const score = isLegacy ? ais : ais.displayScore;
  const categories = isLegacy ? [] : ais.dimensions;
  const state = isLegacy ? 'ok' : ais.state;

  const getScoreColor = (s: number) => {
    if (s >= 70) return 'text-emerald-500';
    if (s >= 30) return 'text-amber-500';
    return 'text-rose-500';
  };

  const getScoreBg = (s: number) => {
    if (s >= 70) return 'bg-emerald-50 border-emerald-200';
    if (s >= 30) return 'bg-amber-50 border-amber-200';
    return 'bg-rose-50 border-rose-200';
  };

  // No Signal State
  if (state === 'no-signal') {
    return (
      <div className="rounded-[2.5rem] p-10 border-2 border-slate-200 bg-slate-50 shadow-sm text-center h-full flex flex-col justify-center">
        <div className="text-slate-400 mb-4">
          <AlertCircle className="w-12 h-12 mx-auto opacity-50" />
        </div>
        <h4 className="font-bold text-slate-500 mb-2">Not enough signal</h4>
        <p className="text-sm text-slate-400">
          Provide more data to compute a reliable integrated score.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative rounded-[2.5rem] p-8 lg:p-10 border-2 ${getScoreBg(score)} shadow-lg text-center h-full flex flex-col justify-center transition-all duration-300 ${showTooltip ? 'z-50 scale-[1.02]' : 'z-0'}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      <div className="flex items-center justify-center gap-2 mb-4">
        <div className="text-[10px] font-black uppercase tracking-widest text-slate-600">
          Integrated Score
        </div>
        <div className="relative">
          <Info className={`w-4 h-4 transition-colors ${showTooltip ? 'text-indigo-600' : 'text-slate-400'}`} />

          {/* PREMIUM POPOVER (Bottom Positioned) */}
          <AnimatePresence>
            {showTooltip && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="absolute top-full mt-4 left-1/2 -translate-x-1/2 w-80 bg-white/95 backdrop-blur-xl border border-slate-200 shadow-2xl rounded-2xl p-6 z-[60] text-left cursor-default"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between mb-4">
                  <h4 className="font-bold text-slate-900 text-sm">Score Breakdown</h4>
                  <div className="text-[10px] bg-slate-100 px-2 py-1 rounded-full text-slate-500 font-mono">
                    AIS v2.0
                  </div>
                </div>

                <div className="space-y-4">
                  {categories.map((cat) => (
                    <div key={cat.name} className={!cat.available ? 'opacity-50 grayscale' : ''}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-xs font-bold text-slate-700">{cat.name}</span>
                        {!cat.available ? (
                          <span className="text-[9px] font-black bg-slate-100 text-slate-500 px-2 py-0.5 rounded uppercase tracking-wide">
                            N/A
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-slate-500">
                            {Math.round((cat.normalizedWeight || 0) * 100)}% wgt
                          </span>
                        )}
                      </div>
                      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                        {cat.available && (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${cat.score}%` }}
                            className={`h-full rounded-full ${cat.score >= 70 ? 'bg-emerald-500' :
                              cat.score >= 30 ? 'bg-amber-500' : 'bg-rose-500'
                              }`}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Animated Score */}
      <div className={`text-8xl font-black tracking-tighter mb-2 ${getScoreColor(score)}`}>
        <CountUp end={score} />
      </div>

      {/* Micro-bridge */}
      {microBridge && (
        <div className="text-xs font-bold text-slate-500 mb-6 px-4">
          {microBridge}
        </div>
      )}

      {/* Range Indicator Bar */}
      <div className="relative w-full h-4 rounded-full overflow-hidden bg-slate-100">
        {/* Zone Backgrounds */}
        <div className="absolute inset-0 w-full h-full flex opacity-30">
          <div className="w-[30%] bg-rose-400 border-r border-white/50" />
          <div className="w-[40%] bg-amber-400 border-r border-white/50" />
          <div className="w-[30%] bg-emerald-400" />
        </div>

        {/* Actual Progress Fill */}
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1.5, ease: 'easeOut' }}
          className={`relative h-full rounded-full shadow-sm ${score >= 70 ? 'bg-emerald-500' :
            score >= 30 ? 'bg-amber-500' : 'bg-rose-500'
            }`}
        />
      </div>

      {/* Zone Legend */}
      <div className="flex justify-between px-1 mt-2 text-[9px] font-bold text-slate-400 uppercase tracking-wider">
        <span>Crit.</span>
        <span>Avg.</span>
        <span>Excel.</span>
      </div>

    </div>
  );
};

// Metric Card Component
const MetricCard: React.FC<{
  label: string;
  value: string;
  icon?: React.ReactNode;
  context?: string;
  aisLogic?: string;
}> = ({ label, value, icon, context, aisLogic }) => {
  const isPriority = label === 'CPA' || label === 'CONVERSIONS';

  return (
    <div className="group relative liquid-glass-premium rounded-2xl p-6 shadow-sm hover:shadow-md transition-all hover-lift cursor-default">
      {/* AIS Logic Tooltip */}
      {aisLogic && (
        <div className="absolute opacity-0 group-hover:opacity-100 transition-opacity duration-200 bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-slate-800 text-white text-[10px] font-medium rounded-lg whitespace-nowrap z-50 pointer-events-none shadow-xl">
          {aisLogic}
          <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <div className={`text-[10px] font-black uppercase tracking-widest ${isPriority ? 'text-slate-700' : 'text-slate-500'}`}>
          {label}
        </div>
        {icon && (
          <div className="text-indigo-500 opacity-80 group-hover:opacity-100 transition-opacity" title="Calculated across selected date range">
            {icon}
          </div>
        )}
      </div>
      <div className={`text-3xl font-black ${isPriority ? 'text-slate-900' : 'text-slate-800'}`}>
        {value}
      </div>

      {/* Micro-context */}
      {context && (
        <div className="text-[10px] text-slate-400 font-medium mt-1">
          {context}
        </div>
      )}
    </div>
  );
};

// --- 3x3 Grid Components ---

// 1. Summary Card (Small, for the grid)
const SummaryCard: React.FC<{
  item: AdPilotAnalysis['strategic_grid'][0];
  category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
  onClick: () => void;
  patternInfo?: {
    frequency?: number;
    strength?: 'critical' | 'strong' | 'moderate' | 'weak';
    sources?: string[];
  };
}> = ({ item, category, onClick, patternInfo }) => {
  const config = {
    'Performance Drivers': {
      borderColor: 'border-emerald-100',
      priorityBg: 'bg-emerald-100', // Replaced impactBg
      priorityText: 'text-emerald-700', // Replaced impactText
    },
    'Watch-outs': {
      borderColor: 'border-amber-100',
      priorityBg: 'bg-amber-100',
      priorityText: 'text-amber-700',
    },
    'Opportunities': {
      borderColor: 'border-indigo-100',
      priorityBg: 'bg-indigo-100',
      priorityText: 'text-indigo-700',
    }
  }[category];

  // Visual Weight for High Impact
  const isHighImpact = item.projected_impact && (
    item.projected_impact.includes('High') ||
    item.projected_impact.includes('Strong') ||
    item.projected_impact.includes('+15') ||
    item.projected_impact.includes('+20')
  );

  const containerClasses = `group cursor-pointer liquid-glass-premium rounded-3xl p-6 border-2 shadow-sm hover-shine hover:shadow-2xl hover:-translate-y-2 transition-all duration-300 relative overflow-hidden bg-white/50 h-full flex flex-col active:scale-[0.98] ${isHighImpact ? `border-l-4 ${config.borderColor.replace('border-', 'border-l-')}` : config.borderColor}`;

  return (
    <div
      onClick={onClick}
      className={containerClasses}
    >
      {/* Pattern Badge (if cross-file) */}
      {patternInfo && patternInfo.frequency && patternInfo.frequency > 1 && (
        <div className="absolute top-3 right-3 z-10">
          <div className={`px-2 py-1 rounded-full text-[9px] font-black uppercase tracking-widest flex items-center gap-1 ${patternInfo.strength === 'critical' ? 'bg-rose-100 text-rose-700' :
            patternInfo.strength === 'strong' ? 'bg-purple-100 text-purple-700' :
              'bg-blue-100 text-blue-700'
            }`}>
            <ListChecks className="w-3 h-3" />
            {patternInfo.frequency} files
          </div>
        </div>
      )}

      <div className="flex justify-between items-start mb-4">
        {/* Confidence Signal */}
        <div className="flex items-center gap-2">
          {item.confidence === 'High' ? <SignalHigh className="w-4 h-4 text-emerald-500" /> :
            item.confidence === 'Medium' ? <SignalMedium className="w-4 h-4 text-amber-500" /> :
              <SignalLow className="w-4 h-4 text-slate-400" />
          }
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            {item.confidence} Confidence
          </span>
        </div>

        {/* Impact Badge (Moved from Footer) */}
        {(item.projected_impact || item.impact) && (
          <div className={`px-2 py-1 rounded-lg text-[9px] font-black uppercase tracking-wide ${config.priorityBg} ${config.priorityText}`}>
            {item.projected_impact || item.impact}
          </div>
        )}

        {/* Maximize Icon (Top Right absolute or hidden nearby) */}
        {/* <Maximize2 ... />  -- keeping it as is or removing if conflicts. Original code:
             <Maximize2 className="w-4 h-4 ... opacity-0 group-hover:opacity-100" />
             It was inside the flex justify-between.
         */}
      </div>

      <h4 className="font-bold text-lg text-slate-900 leading-tight mb-4 min-h-[3.5rem] line-clamp-2">
        {item.title}
      </h4>

      {/* Observation Preview (3-Sentence Structure) */}
      <div className="text-sm text-slate-600 mb-4 flex-1 space-y-2 overflow-hidden">
        <p>{item.observation}</p>
        {item.meaning && <p className="font-medium text-slate-700 border-l-2 border-slate-200 pl-2">{item.meaning}</p>}
        {item.conclusion && <p className={`text-xs font-bold uppercase tracking-wide ${config.priorityText}`}>{item.conclusion}</p>}
      </div>

      {/* Footer Block */}
      <div className="mt-auto">
        {/* Projected Impact Badge - MOVED TO HEADER */}
        <div className="flex items-center justify-between mb-3">
          {/* Visual Power Bar for Impact */}
          <div className="flex gap-0.5">
            <div className={`w-1.5 h-3 rounded-sm ${item.projected_impact?.includes('Low') ? 'bg-slate-200' : config.priorityText.replace('text-', 'bg-').replace('700', '300')}`} />
            <div className={`w-1.5 h-4 rounded-sm ${item.projected_impact?.includes('Medium') || isHighImpact ? config.priorityText.replace('text-', 'bg-').replace('700', '500') : 'bg-slate-200'}`} />
            <div className={`w-1.5 h-5 rounded-sm ${isHighImpact ? config.priorityText.replace('text-', 'bg-').replace('700', '600') : 'bg-slate-200'}`} />
          </div>
        </div>

        {/* Data Context Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
          <BarChart3 className="w-3 h-3 text-slate-400" />
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider truncate max-w-[200px]">
            {item.chart_config?.title ? `Based on ${item.chart_config.title}` : "Multi-signal analysis"}
          </span>
        </div>
      </div>

      {/* Pattern Sources (hover tooltip) */}
      {patternInfo && patternInfo.sources && (
        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white shadow-lg p-2 rounded-lg border border-slate-100 z-20">
          <div className="text-[9px] text-slate-500 font-medium whitespace-nowrap">
            Found in: {patternInfo.sources.slice(0, 2).join(", ")}
            {patternInfo.sources.length > 2 && ` +${patternInfo.sources.length - 2} more`}
          </div>
        </div>
      )}
    </div>
  );
};

// Helper: Smart Tooltip with Portal (Fix Clipping & Match ScoreGauge Style)
const SmartTooltip: React.FC<{ label: string; definition: string; icon?: React.ReactNode }> = ({ label, definition, icon }) => {
  const [show, setShow] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState({ top: 0, left: 0 });

  const handleMouseEnter = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setCoords({
        top: rect.top - 10, // Position above by default (no scrollY added for fixed modal)
        left: rect.left + rect.width / 2
      });
      setShow(true);
    }
  };

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setShow(false)}
        className="group relative inline-flex items-center gap-1 cursor-help"
      >
        {icon}
        <span className="border-b border-dotted border-slate-400 hover:border-indigo-500 hover:text-indigo-600 transition-colors">
          {label}
        </span>
      </div>
      {show && createPortal(
        <AnimatePresence>
          <motion.div
            initial={{ opacity: 0, y: 5, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 5, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="fixed pointer-events-none z-[9999] w-72 bg-white/95 backdrop-blur-xl border border-white/40 shadow-2xl rounded-2xl p-5 text-left"
            style={{
              top: coords.top,
              left: coords.left,
              transform: 'translate(-50%, -100%)', // Anchor bottom-center (displays above)
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="font-bold text-slate-900 text-sm">{label}</div>
              <div className="text-[9px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full font-bold uppercase tracking-wide">
                Definition
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-medium">
              {definition}
            </p>
            {/* Arrow Pointer (Visual only) */}
            <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[1px] border-8 border-transparent border-t-white/95 filter drop-shadow-sm" />
          </motion.div>
        </AnimatePresence>,
        document.body
      )}
    </>
  );
};

// 2. Detail Detail (Full content)
const DetailContent: React.FC<{
  item: AdPilotAnalysis['strategic_grid'][0];
  category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
  globalData?: AdPilotAnalysis; // Added globalData for context
  onNavigateToActionCenter?: (actionIds: string[], strategicTitle: string) => void;
}> = ({ item, category, globalData, onNavigateToActionCenter }) => {
  const categoryConfig = {
    'Performance Drivers': {
      bgColor: 'bg-emerald-50',
      iconColor: 'text-emerald-500',
      borderColor: 'border-emerald-100',
      Icon: TrendingUp
    },
    'Watch-outs': {
      bgColor: 'bg-amber-50',
      iconColor: 'text-amber-500',
      borderColor: 'border-amber-100',
      Icon: ShieldAlert
    },
    'Opportunities': {
      bgColor: 'bg-indigo-50',
      iconColor: 'text-indigo-600',
      borderColor: 'border-indigo-100',
      Icon: ListChecks
    }
  };

  const config = categoryConfig[category];
  const Icon = config.Icon;
  // High contrast colors for charts
  const colors = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

  // Helper: Format Impact (No N/A allowed)
  const formatImpact = (val: string | undefined, cat: string) => {
    if (val && val !== 'N/A' && val.trim().length > 0) return val;
    // Safe Conservative Defaults
    if (cat === 'Performance Drivers') return '+1–3% Improvement (Est.)';
    if (cat === 'Opportunities') return '+2–5% Potential Uplift';
    if (cat === 'Watch-outs') return 'Risk: Efficiency Drag';
    return 'Impact: Directional';
  };

  const impactDisplay = formatImpact(item.projected_impact || item.impact, category);

  // Dynamic Chart Renderer
  const renderPrimaryChart = () => {
    // 1. Mandatory Data Handling (Concept Fallback)
    // If real data is missing, we MUST generate a "Concept Chart" to visualize the insight.
    // We never show an empty state.
    const hasData = item.chart_config?.data?.length > 0;

    // Concept Fallback Data
    const conceptData = [
      { name: 'Current State', value: 40, color: '#94a3b8' },
      { name: 'Potential', value: 85, color: config.iconColor.replace('text-', 'fill-') } // Rough color mapping attempt or use hardcoded hex
    ];
    // Fix color for specific categories if needed (using hex for safety)
    const fallbackColor = category === 'Watch-outs' ? '#f59e0b' : '#10b981';
    const cleanConceptData = [
      { name: 'Baseline', value: 50, color: '#cbd5e1' },
      { name: 'Target', value: 80, color: fallbackColor }
    ];

    const chartData = hasData ? item.chart_config.data : cleanConceptData;

    // 2. Strict Type Whitelist
    // Only allow 'pie', 'line', 'bar'. Map everything else (scatter, histogram, etc) to 'bar'.
    const rawType = item.chart_config?.type?.toLowerCase();
    const allowedTypes = ['pie', 'line', 'bar'];
    // If no data, force 'bar' for the concept chart.
    const chartType = hasData && allowedTypes.includes(rawType) ? rawType : 'bar';

    // 3. Formatter for Tooltips
    // Uses Y-Axis label as unit/metric name if available
    const formatTooltip = (value: number) => [
      value,
      item.chart_config?.yAxisLabel || 'Value'
    ];

    const CommonAxis = (
      <>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis
          dataKey="name"
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#64748b', fontSize: 10, fontWeight: 600 }}
          dy={10}
          label={{
            value: item.chart_config?.xAxisLabel || '',
            position: 'insideBottom',
            offset: -15,
            style: { fill: '#64748b', fontSize: 10, fontWeight: 700 }
          }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: '#94a3b8', fontSize: 10 }}
          label={{
            value: item.chart_config?.yAxisLabel || '',
            angle: -90,
            position: 'insideLeft',
            style: { fill: '#94a3b8', fontSize: 10, fontWeight: 700, textAnchor: 'middle' },
            dx: 0
          }}
        />
        <Tooltip
          cursor={{ fill: '#f8fafc' }}
          contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
          formatter={formatTooltip}
        />
      </>
    );

    return (
      <div className="h-full w-full min-h-[250px] relative">
        {/* Chart Title Overlay (if needed for clarity) */}
        {/* The header is usually enough, but user asked for chart title. Let's make sure context is clear. */}

        {/* Fallback Banner for Concept Charts */}
        <div className="absolute top-2 right-2 z-10 bg-slate-100 px-2 py-1 rounded text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Estimated Impact
        </div>
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'pie' ? (
            <PieChart>
              {/* Center Label for Donut */}
              <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle">
                <tspan x="50%" y="47%" dy="-0.5em" fontSize="24" fontWeight="900" fill="#1e293b">
                  {chartData.reduce((acc: any, curr: any) => acc + (curr.value || 0), 0).toLocaleString()}
                </tspan>
                <tspan x="50%" y="50%" dy="1.5em" fontSize="10" fontWeight="700" fill="#64748b" textAnchor="middle">
                  TOTAL
                </tspan>
              </text>
              <Pie
                data={chartData}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={80}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                labelLine={true}
              >
                {chartData.map((entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={entry.color || colors[index % colors.length]} strokeWidth={2} stroke="#fff" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                formatter={(value, name) => [value, `${name} (${item.chart_config?.yAxisLabel || 'Value'})`]}
              />
              {/* Legend removed to reduce clutter, using direct labels */}
            </PieChart>
          ) : chartType === 'line' ? (
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              {CommonAxis}
              <Line
                type="monotone"
                dataKey="value"
                stroke="#6366f1"
                strokeWidth={3}
                dot={{ r: 4, fill: '#6366f1', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 6 }}
                name={item.chart_config?.yAxisLabel || 'Value'}
              />
            </LineChart>
          ) : (
            // Default to Bar for 'bar' and any unknown/fallback types
            <BarChart data={chartData} barSize={40} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              {CommonAxis}
              <Bar dataKey="value" radius={[6, 6, 0, 0]} name={item.chart_config?.yAxisLabel || 'Value'} label={{ position: 'top', fill: '#64748b', fontSize: 10, fontWeight: 700 }}>
                {chartData.map((entry: any, index: number) => (
                  <Cell key={`cell-${index}`} fill={entry.color || colors[index % colors.length]} />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    );
  };

  // Render Secondary Chart (Mini)
  const renderSecondaryChart = () => {
    if (!item.secondary_chart_config?.data) return null;
    return (
      <div className="h-24 w-full mt-4 opacity-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={item.secondary_chart_config.data}>
            <Bar dataKey="value" fill="#cbd5e1" radius={[2, 2, 0, 0]} />
            <Tooltip cursor={false} contentStyle={{ fontSize: '10px' }} />
          </BarChart>
        </ResponsiveContainer>
        <div className="text-[9px] text-center text-slate-400 mt-1 uppercase tracking-wider">
          {item.secondary_chart_config.title}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl w-full mx-auto bg-white min-h-[80vh] flex flex-col">
      {/* 1. Senior Strategist Header */}
      <div className="p-8 pb-6 border-b border-slate-100">
        <div className="flex items-start justify-between gap-6">
          <div className="flex gap-4">
            <div className={`p-3 rounded-2xl ${config.bgColor} ${config.iconColor} h-fit`}>
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-2">
                <span className={`text-[10px] font-black uppercase tracking-widest ${config.iconColor}`}>
                  {category}
                </span>
                {item.tag && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[9px] font-bold uppercase tracking-wider">
                    {item.tag}
                  </span>
                )}
              </div>
              <h2 className="text-3xl font-black text-slate-900 leading-tight">
                {item.title}
              </h2>
            </div>
          </div>
          {/* Impact Badge */}
          <div className="flex flex-col items-end gap-1">
            <div className={`px-4 py-2 rounded-xl ${config.bgColor} ${config.iconColor} text-sm font-black uppercase tracking-wide`}>
              {impactDisplay}
            </div>
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
              Projected Impact
            </div>
          </div>
        </div>

        {/* 2. Thesis Statement (The "So What") */}
        {item.thesis && (
          <div className="mt-6 p-4 rounded-xl bg-slate-50 border border-slate-100 flex gap-4 items-start">
            <div className="mt-1">
              <Sparkles className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
                Strategic Thesis
              </div>
              <p className="text-lg font-bold text-slate-800 leading-snug">
                "{item.thesis}"
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 2.5 KPI Summary Block (Top Section) */}
      <div className="px-8 mb-6">
        <div className="grid grid-cols-4 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
          <div className="text-center border-r border-slate-200 last:border-r-0">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Total Leads</div>
            <div className="text-xl font-black text-slate-900">{globalData?.key_metrics?.conversions || '-'}</div>
          </div>
          <div className="text-center border-r border-slate-200 last:border-r-0">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">CTR</div>
            <div className="text-xl font-black text-slate-900">{globalData?.key_metrics?.ctr || '-'}</div>
          </div>
          <div className="text-center border-r border-slate-200 last:border-r-0">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">CPA</div>
            <div className="text-xl font-black text-slate-900">{globalData?.key_metrics?.cpa || '-'}</div>
          </div>
          <div className="text-center">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Spend Analyzed</div>
            <div className="text-xl font-black text-slate-900">{globalData?.key_metrics?.spend || '-'}</div>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row flex-1 overflow-hidden border-t border-slate-100">
        {/* 3. Visual Evidence Column (Left) */}
        <div className="lg:w-7/12 p-8 border-r border-slate-100 flex flex-col">


          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-slate-400" />
              {item.chart_config?.title || "Metric Breakdown"}
            </h3>
            {/* Chart Context Micro-copy */}
            {item.chart_config?.context_copy && (
              <div className="text-[11px] text-slate-500 bg-slate-50 px-3 py-1 rounded-full max-w-[60%] text-right truncate">
                {item.chart_config.context_copy}
              </div>
            )}
          </div>

          {/* Data Context Row (NEW) */}
          <div className="flex items-center gap-4 mb-4 px-1">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-slate-300"></div>
              <span className="text-[10px] uppercase tracking-wider text-slate-500 font-bold">
                Analysis Scope
              </span>
            </div>
            {globalData?.date_range && (
              <div className="text-[10px] text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                {globalData.date_range}
              </div>
            )}
            {globalData?.key_metrics?.spend && (
              <div className="text-[10px] text-slate-400 font-mono bg-slate-50 px-2 py-0.5 rounded border border-slate-100">
                {globalData.key_metrics.spend} Spend
              </div>
            )}
          </div>

          <div className="flex-1 min-h-[300px] bg-white rounded-2xl border border-slate-100 p-4 relative group shadow-sm">
            {renderPrimaryChart()}
            {/* Hover Instruction */}
            <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="text-[9px] bg-white shadow-sm border border-slate-100 px-2 py-1 rounded text-slate-400 pointer-events-none">
                Hover for details
              </div>
            </div>
          </div>
        </div>

        {/* 4. Deep Dive Logic Column (Right) */}
        <div className="lg:w-5/12 bg-white flex flex-col">
          {/* Secondary Visuals Panel (Slim) */}
          {(item.secondary_chart_config || item.supporting_signal) && (
            <div className="p-6 border-b border-slate-100 bg-slate-50/30 grid grid-cols-2 gap-4">
              {/* Supporting Signal */}
              {item.supporting_signal && (
                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                    Key Signal
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-2xl font-black text-slate-700">{item.supporting_signal.value}</div>
                    <div className={`text-[10px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${item.supporting_signal.trend === 'up' ? 'bg-emerald-100 text-emerald-700' :
                      item.supporting_signal.trend === 'down' ? 'bg-rose-100 text-rose-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                      {item.supporting_signal.trend === 'up' && <TrendingUp className="w-3 h-3" />}
                      {item.supporting_signal.trend === 'down' && <TrendingDown className="w-3 h-3" />}
                      {item.supporting_signal.trend === 'flat' && <Minus className="w-3 h-3" />}
                      {item.supporting_signal.trend.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-[10px] text-slate-500">{item.supporting_signal.label}</span>
                    {/* Tooltip for Flat/Trend */}
                    <SmartTooltip
                      label=""
                      definition={
                        item.supporting_signal.trend === 'flat' ? "Metric is stable. Consistent performance over time." :
                          item.supporting_signal.trend === 'up' ? "Metric is trending upwards significantly." :
                            "Metric is trending downwards, requiring attention."
                      }
                      icon={<HelpCircle className="w-3 h-3 text-slate-300 hover:text-indigo-500" />}
                    />
                  </div>
                </div>
              )}

              {/* Secondary Chart */}
              {item.secondary_chart_config && (
                <div>
                  {renderSecondaryChart()}
                </div>
              )}
            </div>
          )}

          {/* Logic Flow */}
          <div className="p-8 space-y-8 overflow-y-auto flex-1">
            {/* Observation */}
            <div className="relative pl-6 border-l-2 border-slate-200">
              <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-slate-300 ring-4 ring-white" />
              <div className="mb-2">
                <span className="font-bold text-slate-400 text-xs uppercase tracking-widest block mb-0.5">Observation</span>
                <p className="text-sm font-medium text-slate-900 leading-relaxed">
                  {item.observation}
                </p>
              </div>
            </div>

            {/* Meaning (NEW) */}
            {item.meaning && (
              <div className="relative pl-6 border-l-2 border-slate-200">
                <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-slate-300 ring-4 ring-white" />
                <div className="mb-2">
                  <span className="font-bold text-indigo-400 text-xs uppercase tracking-widest block mb-0.5">Meaning</span>
                  <p className="text-sm font-medium text-slate-700 leading-relaxed">
                    {item.meaning}
                  </p>
                </div>
              </div>
            )}

            {/* Conclusion (Implication) */}
            <div className="relative pl-6 border-l-2 border-slate-200">
              <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-slate-300 ring-4 ring-white" />
              <div className="mb-2">
                <span className={`font-bold text-xs uppercase tracking-widest block mb-0.5 ${config.iconColor}`}>Business Implication</span>
                <p className={`text-sm font-bold leading-relaxed ${config.iconColor}`}>
                  {item.conclusion}
                </p>
              </div>
            </div>

            {/* Recommendation (Action) */}
            <div className="relative pl-6 border-l-2 border-indigo-100">
              <div className="absolute -left-[5px] top-0 w-2.5 h-2.5 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
              <SmartTooltip
                label="ACTION PLAN"
                definition="Concrete next steps. These are hypothesis-driven actions you can take immediately."
                icon={<Zap className="w-3 h-3 text-indigo-500" />}
              />
              <div className="mt-3 p-6 rounded-2xl bg-white border-2 border-indigo-50 shadow-lg relative overflow-hidden group hover:shadow-xl transition-all cursor-default">
                <div className="flex gap-4 items-start relative z-10">
                  <div className="p-3 bg-indigo-50 rounded-xl flex-shrink-0">
                    <Zap className="w-6 h-6 text-indigo-600" />
                  </div>
                  <div className="flex-1">
                    <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-1">Recommended Action</div>
                    <p className="text-base font-bold text-slate-900 leading-relaxed mb-3">
                      {item.recommendation}
                    </p>

                    <div
                      onClick={() => {
                        if (onNavigateToActionCenter) {
                          onNavigateToActionCenter(item.executable_action_ids || [], item.title);
                        }
                      }}
                      className="inline-flex items-center gap-2 text-xs font-bold text-indigo-600 hover:text-indigo-700 transition-colors group/link cursor-pointer"
                    >
                      <span>{item.executable_action_ids?.length ? 'View Execution Details' : 'View Opportunity'} ({item.executable_action_ids?.length || 0})</span>
                      <ArrowDown className="w-3 h-3 -rotate-90 group-hover/link:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Collaboration */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/50">
        <AnalysisComments insightId={item.title} workspaceId="default" />
      </div>
    </div>
  );
};

export const AnalysisView: React.FC<AnalysisViewProps> = ({ data, previousData, isLoading, onNavigateToActionCenter }) => {
  const [selectedInsight, setSelectedInsight] = useState<{
    item: AdPilotAnalysis['strategic_grid'][0];
    category: 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
  } | null>(null);

  // Only show skeletons if we are loading AND have no data
  // If we have data (even partial), we want to show it.
  if (isLoading && !data) {
    return (
      <div className="space-y-12 animate-in fade-in duration-500">
        {/* Skeleton UI */}
        <div className="flex justify-between items-end border-b border-slate-200 pb-8">
          <div className="h-12 bg-slate-200 rounded-lg w-64 animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="h-64 bg-slate-200 rounded-[2.5rem] animate-pulse"></div>
          <div className="lg:col-span-2 h-64 bg-slate-200 rounded-[2.5rem] animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[1, 2, 3].map(i => (
            <div key={i} className="space-y-4">
              <div className="h-8 bg-slate-200 rounded-lg w-32 animate-pulse"></div>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!data) return null; // Or empty state

  // Defensive: ensure strategic_grid is always an array
  let safeGrid = Array.isArray(data.strategic_grid) ? [...data.strategic_grid] : [];

  // MAPPING: Always supplement with Deep Insights to ensure 3x3 grid (Backfill strategy)
  if (data.deepInsights && data.deepInsights.length > 0) {
    // @ts-ignore - Mapping types for fallback
    const mappedInsights = data.deepInsights.map(insight => {
      let category = 'Performance Drivers';
      if (insight.insightType === 'RISK') category = 'Watch-outs';
      if (insight.insightType === 'OPPORTUNITY') category = 'Opportunities';

      return {
        title: insight.title,
        observation: insight.observation,
        category: category,
        confidence: insight.confidence || 'Medium',
        projected_impact: insight.projectedImpact,
        impact: insight.projectedImpact,
        recommendation: 'See detailed action plan.',
        chart_config: {
          type: insight.chartType || 'bar',
          data: insight.chartData || [],
          title: insight.chartSpec?.metricName || 'Analysis'
        },
        meaning: "Identified via deep pattern analysis.",
        conclusion: "Significant business impact detected.",
        thesis: "Data-driven insight."
      };
    });

    // Merge: Add if not duplicate by title
    mappedInsights.forEach((insight: any) => {
      if (!safeGrid.find(g => g.title === insight.title)) {
        safeGrid.push(insight);
      }
    });
  }

  const [filterState, setFilterState] = useState<{
    category: 'ALL' | 'Performance Drivers' | 'Watch-outs' | 'Opportunities';
    confidence: 'ALL' | 'High' | 'Medium' | 'Low';
  }>({ category: 'ALL', confidence: 'ALL' });

  // Helper to filter individual items
  const shouldShow = (item: any) => {
    if (filterState.confidence !== 'ALL' && item.confidence !== filterState.confidence) return false;
    // Category is handled by column selection, but if we selected ONE category, others should be hidden (visually handled by empty arrays)
    return true;
  };

  // Group items strictly AND apply filters
  // If Filter Category is set to X, others become empty.
  const drivers = (filterState.category === 'ALL' || filterState.category === 'Performance Drivers')
    ? safeGrid.filter(i => i.category === 'Performance Drivers' && shouldShow(i)).slice(0, 3)
    : [];

  const risks = (filterState.category === 'ALL' || filterState.category === 'Watch-outs')
    ? safeGrid.filter(i => i.category === 'Watch-outs' && shouldShow(i)).slice(0, 3)
    : [];

  const opportunities = (filterState.category === 'ALL' || filterState.category === 'Opportunities')
    ? safeGrid.filter(i => i.category === 'Opportunities' && shouldShow(i)).slice(0, 3)
    : [];

  // Pad with placeholders if less than 3 (though prompt should enforce it, UI should be safe)
  // Or just render what we have. User requested "Always 3". Backend prompt update tries to ensure this.

  // Map insights to their pattern data from _meta
  const getPatternInfo = (insightTitle: string) => {
    const pattern = data._meta?.insights?.topPatterns?.find(
      (p: any) => p.title === insightTitle
    );
    return pattern ? {
      frequency: pattern.frequency,
      strength: pattern.strength as any, // Cast to match prop type if needed
      sources: [] // We don't have sources in topPatterns currently, but good for future
    } : undefined;
  };

  return (
    <div className="space-y-12 pb-48">

      {/* 0. Synthesis Status (If available) */}
      {data._meta?.type === 'synthesis' && (
        <SynthesisStatus meta={data._meta} />
      )}

      {/* 1. Executive Verdict & Score */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <ScoreGauge ais={data.integrated_score} microBridge={data.executive_verdict?.micro_bridge} />
        <div className="lg:col-span-2 liquid-glass-premium rounded-[2.5rem] p-10 shadow-sm hover-shine flex flex-col justify-center">
          {/* Context Label */}
          <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">
            INTEGRATED AUDIT VERDICT
          </div>

          {/* Headline (No Numbers) */}
          <h2 className="text-2xl font-black text-slate-900 leading-tight mb-3">
            {data.executive_verdict.headline}
            {isLoading && <Loader2 className="w-5 h-5 ml-3 inline animate-spin" />}
          </h2>

          {/* Sub-line (Numbers) */}
          {data.executive_verdict.sub_headline && (
            <p className="text-sm font-bold text-slate-700 mb-5 border-l-2 border-indigo-500 pl-4 py-1 bg-slate-50/80 rounded-r-lg">
              {data.executive_verdict.sub_headline}
            </p>
          )}

          {/* Interpretation */}
          <p className="text-lg text-slate-600 font-medium leading-relaxed mb-6">
            {data.executive_verdict.summary}
          </p>

          <div className="text-[10px] font-bold text-slate-400 border-t border-slate-100 pt-4 flex items-center gap-2">
            <ArrowDown className="w-3 h-3" /> Key drivers and risks are outlined below.
          </div>
        </div>
      </div>

      {/* 2. Key Metrics - 6 METRICS */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <MetricCard
          label="SPEND"
          value={data.key_metrics.spend || data.truthMetrics?.spend?.toFixed(2) || '-'}
          context={data.key_metrics_context?.spend}
          aisLogic="Input for Overall Scale"
          icon={<DollarSign className="w-5 h-5" />}
        />
        <MetricCard
          label="CONVERSIONS"
          value={data.key_metrics.conversions || data.truthMetrics?.conversions?.toString() || data.truthMetrics?.leads?.toString() || '-'}
          context={data.key_metrics_context?.conversions}
          aisLogic="Primary input for Performance score"
          icon={<Zap className="w-5 h-5" />}
        />
        <MetricCard
          label="CPA"
          value={data.key_metrics.cpa || (data.truthMetrics?.cpa ? `€${data.truthMetrics.cpa.toFixed(2)}` : '-')}
          context={data.key_metrics_context?.cpa}
          aisLogic="Primary input for Performance score"
          icon={<Target className="w-5 h-5" />}
        />
        <MetricCard
          label="CTR"
          value={data.key_metrics.ctr || (data.truthMetrics?.ctr ? `${data.truthMetrics.ctr.toFixed(2)}%` : '-')}
          context={data.key_metrics_context?.ctr}
          aisLogic="Primary input for Creative score"
          icon={<MousePointerClick className="w-5 h-5" />}
        />
        <MetricCard
          label="CPM"
          value={data.key_metrics.cpm || (data.truthMetrics?.cpm ? `€${data.truthMetrics.cpm.toFixed(2)}` : '-')}
          context={data.key_metrics_context?.cpm}
          aisLogic="Primary input for Delivery score"
          icon={<Eye className="w-5 h-5" />}
        />
        <MetricCard
          label="CPC"
          value={data.key_metrics.cpc || (data.truthMetrics?.cpc ? `€${data.truthMetrics.cpc.toFixed(2)}` : '-')}
          context={data.key_metrics_context?.cpc}
          aisLogic="Secondary input for Performance score"
          icon={<BarChart3 className="w-5 h-5" />}
        />
      </div>

      {/* Explanatory Footer */}
      <div className="flex justify-center mt-4">
        <p className="text-[10px] font-medium text-slate-400">
          These metrics inform the Integrated Score and audit verdict above.
        </p>
      </div>

      {/* Market Intelligence Panel */}
      {data._meta?.marketContext && (
        <MarketContextPanel
          marketContext={data._meta.marketContext}
          className="mb-8"
        />
      )}


      {/* 4. Strategic Grid (V2 Integration) */}
      <div className="space-y-4 pb-12">
        <StrategicActionsGrid
          strategicGrid={safeGrid}
          onViewExecutionDetails={(actionIds, index) => {
            const item = safeGrid[index];
            // Open Modal for details instead of navigating away immediately
            setSelectedInsight({
              item,
              category: item.category as any
            });
          }}
        />
      </div>

      {/* 4. Deep Patterns & Insights (HIDDEN) */}
      {/* {data.deepInsights && data.deepInsights.length > 0 && ( */}
      {false && (
        <div className="animate-in slide-in-from-bottom-4 duration-700 delay-200">
          {/* Section Header */}
          <div className="flex items-center gap-3 mb-6 px-2">
            <div className="p-2 bg-indigo-100 rounded-xl text-indigo-600">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-xl text-slate-900 leading-none">Deep Patterns & Insights</h3>
              <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-wide">
                AI-detected correlations across multiple dimensions
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.deepInsights.map((insight, idx) => (
              <div key={idx} className="h-full">
                <DeepInsightCard insight={insight} index={idx} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Performance Analytics Chart (Dual Axis) */}
      <div className="animate-in slide-in-from-bottom-4 duration-700 delay-300">
        <PerformanceAnalyticsChart data={data.trends || []} />
      </div>

      {/* 5. Audit AI Console */}
      <AuditAIConsole analysisData={data} />

      {/* 6. Modal for Details */}
      {
        selectedInsight && createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6">
            <div
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300"
              onClick={() => setSelectedInsight(null)}
            />
            <div className="relative w-full max-w-4xl bg-white/90 backdrop-blur-2xl liquid-glass border border-white/40 rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto">
              <button
                className="absolute top-6 right-6 p-2 bg-slate-100/50 hover:bg-slate-200/80 rounded-full transition-colors z-10 backdrop-blur-sm"
                onClick={() => setSelectedInsight(null)}
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>

              <DetailContent
                item={selectedInsight.item}
                category={selectedInsight.category}
                globalData={data} // Pass global data
                onNavigateToActionCenter={onNavigateToActionCenter}
              />
            </div>
          </div>,
          document.body
        )
      }

    </div >
  );
};
