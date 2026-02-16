
import React, { useState, useMemo, useEffect } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { LineChart as LineChartIcon, BarChart as BarChartIcon } from 'lucide-react';

interface PerformanceChartProps {
  data: any[];
  currency: string;
  goal: 'SALES' | 'LEADS' | 'TRAFFIC';
  isPrint?: boolean;
  availableMetrics?: { key: string; label: string; type: string }[];
}

const DEFAULT_METRICS = [
  { key: 'spend', label: 'Spend', type: 'currency' },
  { key: 'conversions', label: 'Results', type: 'number' },
  { key: 'cpa', label: 'CPA', type: 'currency' },
  { key: 'cpc', label: 'CPC', type: 'currency' },
  { key: 'ctr', label: 'CTR', type: 'percent' },
  { key: 'roas', label: 'ROAS', type: 'float' }
];

// Robust date parser
const parseRobustDate = (dateStr: any): Date | null => {
    if (!dateStr) return null;
    const s = String(dateStr).trim();
    let d = new Date(s);
    if (!isNaN(d.getTime())) return d;
    
    // Try DD.MM.YYYY
    const partsDot = s.split('.');
    if (partsDot.length === 3) {
        d = new Date(`${partsDot[2]}-${partsDot[1]}-${partsDot[0]}`);
        if (!isNaN(d.getTime())) return d;
    }
    return null;
};

export const PerformanceChart: React.FC<PerformanceChartProps> = ({ data, currency, goal, isPrint = false, availableMetrics }) => {
  const metricsList = availableMetrics || DEFAULT_METRICS;
  const [chartType, setChartType] = useState<'line' | 'bar'>('line');
  const [metric1, setMetric1] = useState<string>('spend'); 
  const [metric2, setMetric2] = useState<string>('cpa'); 

  useEffect(() => {
    // Smart default selection logic
    // Goal: Primary = Spend, Secondary = Efficiency Metric (CPA or ROAS)
    
    const hasMetric = (key: string) => metricsList.some(m => m.key === key);

    // Set Primary (Left Axis)
    if (hasMetric('spend')) {
        setMetric1('spend');
    } else if (metricsList.length > 0) {
        setMetric1(metricsList[0].key);
    }

    // Set Secondary (Right Axis) - Ensure it's different from Primary
    if (hasMetric('cpa') && metric1 !== 'cpa') {
        setMetric2('cpa');
    } else if (hasMetric('roas') && metric1 !== 'roas') {
        setMetric2('roas');
    } else if (hasMetric('conversions') && metric1 !== 'conversions') {
        setMetric2('conversions');
    } else if (metricsList.length > 1) {
        // Fallback to the second available metric if it exists and isn't the first one
        const alt = metricsList.find(m => m.key !== metric1);
        if (alt) setMetric2(alt.key);
    }
  }, [metricsList]); // Removed metric1 dependency to prevent loops, relying on list changes

  const normalizedData = useMemo(() => {
    if (!data || data.length === 0) return [];

    return data.map((item, idx) => {
      let dateLabel = `Row ${idx + 1}`;
      let timestamp = idx;
      
      const keys = Object.keys(item);
      const dateKey = keys.find(k => /date|day|starts|laiks|datums/i.test(k));
      if (dateKey && item[dateKey]) {
          const parsed = parseRobustDate(item[dateKey]);
          if (parsed) {
              dateLabel = parsed.toISOString().split('T')[0];
              timestamp = parsed.getTime();
          } else {
              dateLabel = String(item[dateKey]);
          }
      }

      const row: any = { ...item, date: dateLabel, timestamp };
      
      // Ensure all metrics are numbers
      metricsList.forEach(m => {
          let val = item[m.key];
          if (val === undefined || val === null) val = 0;
          if (typeof val === 'string') val = parseFloat(val.replace(/[^0-9.-]/g, ''));
          row[m.key] = val || 0;
      });

      return row;
    }).sort((a, b) => a.timestamp - b.timestamp);
  }, [data, metricsList]);

  const formatValue = (val: number, key: string) => {
    const metric = metricsList.find(m => m.key === key);
    if (!metric) return val.toLocaleString();
    if (metric.type === 'currency') return val.toLocaleString(undefined, { style: 'currency', currency });
    if (metric.type === 'percent') return `${val.toFixed(2)}%`;
    if (metric.type === 'float' || key === 'roas') return val.toFixed(2);
    return val.toLocaleString();
  };

  const formatDateLabel = (timestamp: number) => {
    try {
      const date = new Date(timestamp);
      if (isNaN(date.getTime())) return ""; 
      return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);
    } catch (e) { return ""; }
  };

  const MetricSelect = ({ value, onChange, label }: { value: string, onChange: (v: string) => void, label: string }) => (
    <div className="flex flex-col gap-1.5 text-left">
      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">{label}</label>
      <select 
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 font-extrabold hover:border-indigo-300 outline-none cursor-pointer shadow-sm transition-all min-w-[120px]"
      >
        {metricsList.map(m => (
          <option key={m.key} value={m.key}>{m.label}</option>
        ))}
      </select>
    </div>
  );

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload;
      return (
        <div className="bg-slate-900/95 p-6 rounded-[2rem] border border-white/10 shadow-2xl text-[11px] text-white text-left min-w-[280px] backdrop-blur-xl z-50">
          <p className="font-black text-slate-400 mb-4 border-b border-white/10 pb-3 uppercase tracking-[0.2em]">{formatDateLabel(label)}</p>
          <div className="space-y-2">
            {metricsList.map((m) => {
                const isSelected = m.key === metric1 || m.key === metric2;
                const valueColor = isSelected ? (m.key === metric1 ? '#6366f1' : '#ec4899') : '#ffffff';
                
                return (
                    <div key={m.key} className={`flex justify-between gap-8 items-center py-1 ${isSelected ? 'bg-white/5 -mx-2 px-2 rounded-lg' : ''}`}>
                        <span className={`font-bold uppercase tracking-wider text-[10px] ${isSelected ? 'text-white' : 'text-slate-500'}`}>{m.label}</span>
                        <span className="font-mono font-black text-xs leading-none" style={{ color: valueColor }}>{formatValue(dataPoint[m.key] || 0, m.key)}</span>
                    </div>
                );
            })}
          </div>
        </div>
      );
    }
    return null;
  };

  if (normalizedData.length === 0) return null;

  return (
    <div className={`bg-white rounded-[3.5rem] border border-slate-100 shadow-sm p-12 mb-12 overflow-hidden ${isPrint ? 'h-[400px] p-0 border-0 shadow-none rounded-none mb-0' : ''}`}>
      {!isPrint && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-10 mb-12">
          <div className="flex items-center gap-5">
            <div className="p-4 bg-indigo-50 rounded-[1.8rem] text-indigo-600 shadow-inner border border-indigo-100">
               {chartType === 'line' ? <LineChartIcon className="w-8 h-8" /> : <BarChartIcon className="w-8 h-8" />}
            </div>
            <div className="text-left">
              <h3 className="font-extrabold text-slate-900 text-3xl tracking-tight leading-none mb-2">Performance Analytics</h3>
              <p className="text-slate-400 text-[11px] font-black uppercase tracking-[0.2em] leading-none">Real-time auction intelligence & trends</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6">
               <div className="flex bg-slate-100 p-1.5 rounded-2xl shadow-inner border border-slate-200">
                  <button onClick={() => setChartType('line')} className={`px-8 py-2.5 text-[11px] font-black uppercase rounded-xl transition-all ${chartType === 'line' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}>Line</button>
                  <button onClick={() => setChartType('bar')} className={`px-8 py-2.5 text-[11px] font-black uppercase rounded-xl transition-all ${chartType === 'bar' ? 'bg-white shadow-md text-indigo-600' : 'text-slate-500 hover:text-slate-800'}`}>Bar</button>
               </div>
               <div className="flex gap-6 bg-slate-50 p-4 rounded-[1.8rem] border border-slate-100 shadow-sm">
                  <MetricSelect label="Axis Primary" value={metric1} onChange={setMetric1} />
                  <MetricSelect label="Axis Secondary" value={metric2} onChange={setMetric2} />
               </div>
          </div>
        </div>
      )}

      <div className={`${isPrint ? 'h-[300px]' : 'h-[500px]'} w-full px-4`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={normalizedData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
            <defs>
                <linearGradient id="colorPr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis 
              dataKey="timestamp" 
              type="number"
              domain={['dataMin', 'dataMax']}
              scale="time"
              tick={{ fontSize: 12, fill: '#94a3b8', fontWeight: 900 }} 
              tickMargin={15} 
              axisLine={false} 
              tickLine={false}
              tickFormatter={formatDateLabel}
              minTickGap={30} 
            />
            <YAxis yAxisId="left" tick={{ fontSize: 12, fill: '#6366f1', fontWeight: 900 }} axisLine={false} tickLine={false} tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(1)}k` : val} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12, fill: '#ec4899', fontWeight: 900 }} axisLine={false} tickLine={false} tickFormatter={(val) => val >= 1000 ? `${(val/1000).toFixed(1)}k` : val} />
            {!isPrint && <Tooltip content={<CustomTooltip />} />}
            
            {chartType === 'bar' ? (
                <Bar yAxisId="right" dataKey={metric2} fill="#ec4899" radius={[8, 8, 0, 0]} barSize={36} isAnimationActive={!isPrint} />
            ) : (
                <Area yAxisId="right" type="monotone" dataKey={metric2} stroke="#ec4899" fill="#ec4899" fillOpacity={0.1} strokeWidth={4} connectNulls isAnimationActive={!isPrint} />
            )}
            
            {/* Primary Line is now an Area for the 'Light Background' effect requested */}
            <Area yAxisId="left" type="monotone" dataKey={metric1} stroke="#6366f1" strokeWidth={5} fill="url(#colorPr)" fillOpacity={1} dot={{ r: 5, strokeWidth: 4, fill: '#fff' }} activeDot={{ r: 8, strokeWidth: 4, fill: '#6366f1' }} connectNulls isAnimationActive={!isPrint} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
