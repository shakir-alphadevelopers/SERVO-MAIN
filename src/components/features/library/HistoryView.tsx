
import React, { useEffect, useState } from 'react';
import { getUserHistory, SavedReport } from '@/services/core/dbService';
import { getAuth } from 'firebase/auth';
import { ArrowLeft, Calendar, FileText, Loader2, Rocket, TrendingUp } from 'lucide-react';
import { AdPilotJson, AuditResult } from '@/types';
import "@/styles/liquid-glass.css";

interface HistoryViewProps {
  onSelectReport: (data: AdPilotJson | AuditResult, name: string) => void;
  onBack: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ onSelectReport, onBack }) => {
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchReports = async () => {
      const user = getAuth().currentUser;
      if (user) {
        const history = await getUserHistory(user.uid);
        setReports(history);
      }
      setLoading(false);
    };
    fetchReports();
  }, []);

  return (
    <div className="max-w-[1500px] mx-auto px-4 py-12 animate-in fade-in duration-500">
      <div className="flex items-center gap-4 mb-10">
        <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400 hover:text-slate-600">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-3xl font-black text-slate-900">Analysis History</h2>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 text-indigo-600 animate-spin" /></div>
      ) : reports.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 rounded-[3rem] border border-slate-200">
          <FileText className="w-16 h-16 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 font-bold">No saved reports found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reports.map((report) => (
            <div key={report.id} onClick={() => onSelectReport(report.data, report.datasetName)} className="liquid-glass-premium border border-white/20 p-8 rounded-[2rem] hover:shadow-xl transition-all cursor-pointer group hover:border-indigo-200 hover-lift">
              <div className="flex justify-between items-start mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                    <Rocket className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-black text-slate-900 line-clamp-1">{report.datasetName}</h4>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> {report.createdAt?.seconds ? new Date(report.createdAt.seconds * 1000).toLocaleDateString() : 'Unknown Date'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <p className="text-sm font-medium text-slate-600 line-clamp-2 leading-relaxed">{report.summary}</p>
                <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 border ${report.score >= 80 ? 'bg-emerald-50 text-emerald-600 border-emerald-200' :
                    report.score >= 60 ? 'bg-amber-50 text-amber-600 border-amber-200' :
                      'bg-red-50 text-red-600 border-red-200'
                  }`}>
                  <TrendingUp className="w-3 h-3" />
                  <span>Score: {report.score}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
