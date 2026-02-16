import React, { useMemo, useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { saveAnalysisReport, uploadBannerImage } from "@/services/core/dbService";
import { StorageService, StorageError, CreativeMetadataMinimal } from '@/services/storage';
import { AnalysisLanguage, CreativeAuditResult } from '@/types';
import { generateUpgradedBanner } from '@/services/api/imageGeneratorService';
import { analyzeAdCreative, detectCreativeContext } from '@/services/api/geminiService';
import { trackUserAction } from '@/services/core/learningService';
import { useUserProfile } from '@/hooks/useUserProfile';
import { prepareImageForGemini, base64ToBlob } from '@/utils/imageHelper';
import { showToast } from '@/utils/toast';

// function imported or defined later
import { MagneticButton, MagneticCard } from '@/components/shared/ui/MagneticComponents';
import {
  ArrowLeft,
  UploadCloud,
  Loader2,
  Target,
  CheckCircle2,
  Lightbulb,
  ArrowRight,
  Image as ImageIcon,
  RefreshCw,
  Wand2,
  Copy,
  Download,
  Save,
  AlertTriangle,
  Sparkles,
  Layout,
  Type,
  Palette,
  Settings,
  Info,
  ClipboardCheck,
  ShieldAlert,
  FileText,
  ChevronDown,
  ChevronUp,
  Layers, // Added icon
  Maximize // Added icon
} from "lucide-react";
import "@/styles/liquid-glass.css";
import { FeedbackButtons } from '../learning/FeedbackButtons';
import { MemoryIndicator } from '../learning/MemoryIndicator';
import { MultiSizeGenerator } from './MultiSizeGenerator';
import { UploadTab } from '../../creatives/upload/UploadTab'; // Import UploadTab

/**
 * CreativeStudio – improved
 * + FIX: store both DataURL (preview) and clean base64 (API)
 * + FIX: rerun + generate use clean base64
 * + better error message extraction
 */

interface CreativeStudioProps {
  language: AnalysisLanguage;
  context: any;
  onBack: () => void;
  initialTab?: 'audit' | 'upload' | 'gallery';
}

type PillarKey =
  | "stopping_power"
  | "messaging_clarity"
  | "brand_recall"
  | "visual_hierarchy";

const PILLARS: Array<{ key: PillarKey; labelEN: string; labelLV: string; icon: any }> = [
  { key: "stopping_power", labelEN: "Stopping Power", labelLV: "Piesaistes Spēks", icon: Sparkles },
  { key: "messaging_clarity", labelEN: "Message Clarity", labelLV: "Ziņas Skaidrība", icon: Type },
  { key: "brand_recall", labelEN: "Brand Recall", labelLV: "Zīmola Atceramība", icon: Palette },
  { key: "visual_hierarchy", labelEN: "Visual Hierarchy", labelLV: "Vizuālā Hierarhija", icon: Layout },
];

const MAX_MB = 5;

const clampScore = (n: unknown) => {
  const v = typeof n === "number" && Number.isFinite(n) ? n : 0;
  return Math.max(0, Math.min(100, Math.round(v)));
};

const scoreTone = (score: number) => {
  if (score >= 80) return { pill: "bg-emerald-100 text-emerald-700", bar: "bg-emerald-500" };
  if (score >= 60) return { pill: "bg-amber-100 text-amber-700", bar: "bg-amber-500" };
  return { pill: "bg-rose-100 text-rose-700", bar: "bg-rose-500" };
};

const RecommendationCard: React.FC<{
  item: any;
  isExpanded: boolean;
  isSelected: boolean;
  onToggleExpand: () => void;
  onToggleSelect: () => void;
}> = ({ item, isExpanded, isSelected, onToggleExpand, onToggleSelect }) => {
  const impactColor = item.impact === "High" ? "text-rose-600 bg-rose-50" : item.impact === "Medium" ? "text-amber-600 bg-amber-50" : "text-emerald-600 bg-emerald-50";
  const effortColor = item.effort === "High" ? "text-rose-600" : item.effort === "Medium" ? "text-amber-600" : "text-emerald-600";

  return (
    <div className={`liquid-glass-premium rounded-[2rem] p-6 transition-all duration-300 hover-shine ${isExpanded ? 'ring-2 ring-indigo-500 shadow-xl' : 'shadow-sm'}`}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 cursor-pointer" onClick={onToggleExpand}>
          <div className="flex items-center gap-2 mb-2">
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${impactColor}`}>
              Impact: {item.impact}
            </span>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
              Effort: <span className={effortColor}>{item.effort}</span>
            </span>
          </div>
          <h5 className="text-sm font-black text-slate-800 leading-tight group-hover:text-indigo-600 transition-colors">
            {item.edit}
          </h5>
        </div>
        <button
          onClick={onToggleSelect}
          className={`shrink-0 w-10 h-10 rounded-2xl flex items-center justify-center transition-all ${isSelected ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'bg-slate-50 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'}`}
          title={isSelected ? "Remove from upgrade" : "Apply to Banner Upgrade"}
        >
          {isSelected ? <CheckCircle2 className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-slate-50 space-y-4 animate-in fade-in slide-in-from-top-2">
          <p className="text-xs text-slate-600 font-medium leading-relaxed">
            <span className="font-black text-slate-900 block mb-1">Why it matters:</span>
            {item.reason}
          </p>
          {item.targets?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {item.targets.map((t: string, i: number) => (
                <span key={i} className="px-2 py-1 bg-slate-50 text-slate-500 text-[10px] font-bold rounded-lg border border-slate-100">
                  {t}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PillarScore: React.FC<{ label: string; score: number; feedback: string; icon?: any }> = ({
  label,
  score,
  feedback,
  icon: Icon,
}) => {
  const s = clampScore(score);
  const tone = scoreTone(s);

  return (
    <div className="liquid-glass-premium p-6 rounded-2xl shadow-sm hover-lift">
      <div className="flex justify-between items-center mb-4 gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {Icon ? (
            <span className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4 text-slate-700" />
            </span>
          ) : null}
          <h4 className="font-black text-slate-900 text-sm uppercase tracking-wider truncate">{label}</h4>
        </div>

        <div className={`px-3 py-1 rounded-full text-xs font-black shrink-0 ${tone.pill}`}>{s}/100</div>
      </div>

      <div className="w-full bg-slate-100 h-2 rounded-full mb-4 overflow-hidden">
        <div className={`h-full ${tone.bar} transition-all duration-1000`} style={{ width: `${s}%` }} />
      </div>

      <p className="text-xs text-slate-600 font-medium leading-relaxed">{feedback || "N/A"}</p>
    </div>
  );
};

const PortalTooltip: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  anchorRect: DOMRect | null;
  children: React.ReactNode;
}> = ({ isOpen, anchorRect, children }) => {
  if (!isOpen || !anchorRect) return null;

  const style: React.CSSProperties = {
    position: "fixed",
    top: anchorRect.bottom + 12,
    left: Math.max(12, Math.min(window.innerWidth - 332, anchorRect.left - 150)),
    width: "320px",
    zIndex: 9999,
  };

  return createPortal(
    <div
      style={style}
      className="liquid-glass-premium rounded-2xl shadow-xl p-6 animate-in zoom-in-95 duration-200"
      role="dialog"
      aria-label="Score Details"
    >
      <div className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-white border-t border-l border-slate-200 rotate-45" />
      {children}
    </div>,
    document.body
  );
};

function cleanMarkdown(text: string): string {
  return text
    .replace(/\*\*DIAGNOSIS:\*\*/gi, "")
    .replace(/\*DIAGNOSIS:\*/gi, "")
    .replace(/DIAGNOSIS:/gi, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/__/g, "")
    .trim();
}

function safeList(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items.filter((x) => typeof x === "string" && x.trim().length > 0);
}


function humanError(e: unknown): string {
  if (!e) return "Unknown error";
  if (typeof e === "string") return e;

  const anyE = e as any;
  // common shapes: Error.message, axios/fetch response data, custom fields
  const msg =
    anyE?.message ||
    anyE?.error?.message ||
    anyE?.details?.error?.message ||
    anyE?.details?.message ||
    anyE?.response?.data?.error ||
    anyE?.response?.data?.message ||
    anyE?.response?.data?.details?.error?.message;

  if (msg) return String(msg);

  try {
    return JSON.stringify(e);
  } catch {
    return "Unknown error";
  }
}

function buildUpgradePrompt(args: {
  language: AnalysisLanguage;
  context: CreativeStudioProps["context"];
  audit: CreativeAuditResult;
  imageMimeType?: string | null;
  selectedEdits?: string[]; // NEW: User-selected edits to prioritize
}): { title: string; prompt: string; checklist: string[] } {
  const { language, context, audit, selectedEdits = [] } = args;

  const pillars = audit?.pillars || ({} as any);
  const weakest = Object.entries(pillars).sort((a: any, b: any) => a[1].score - b[1].score)[0];
  const weakestName = weakest ? weakest[0].replace("_", " ") : "performance";

  const summary = parseSummaryBullets(audit.summary);
  const primaryRisk = summary.risky[0] || "Sub-optimal visual performance";
  const nextAction = summary.next[0] || "Optimize creative hierarchy";

  // Use user-selected edits if available, otherwise fall back to all suggested edits
  const allEdits = (audit as any).suggested_edits || [];
  const editsToUse = selectedEdits.length > 0
    ? selectedEdits
    : allEdits.map((e: any) => e.edit).slice(0, 3);
  const topFixes = editsToUse.slice(0, 5).join(", ");

  const title =
    language === "LV" ? "Uzlabotais banera brief" : "Upgraded Banner Brief";

  const checklist =
    language === "LV"
      ? [
        "1 primārais virsraksts (≤ 7 vārdi) – skaidrs ieguvums",
        "1 sekundārais teikums (≤ 12 vārdi) – pierādījums / atšķirība",
        "1 CTA poga – kontrastējoša, īsa (piem., “Uzzināt vairāk”)",
        "Zīmols redzams pirmajās 0.5 sekundēs (logo/brand block)",
        "Hierarhija: Hook → Benefit → Proof → CTA",
        "Kontrasts: tekstam jābūt salasāmam mobilajā",
        "1 dominējošais vizuālais elements, bez “troksņa”",
      ]
      : [
        "One primary headline (≤ 7 words) – clear benefit",
        "One secondary line (≤ 12 words) – proof / differentiation",
        "One CTA button – high contrast, short (e.g., “Learn more”)",
        "Brand visible within first 0.5 seconds (logo/brand block)",
        "Hierarchy: Hook → Benefit → Proof → CTA",
        "Contrast: readable on mobile",
        "One dominant visual element, no clutter",
      ];

  // Build priority fixes section if user has selected specific edits
  const prioritySection = selectedEdits.length > 0
    ? selectedEdits.slice(0, 5).map((edit, i) => `${i + 1}. ${edit}`).join("\n")
    : "";

  const prompt =
    language === "LV"
      ? `Uzdevums: Uzģenerēt uzlabotu reklāmas baneri.
Konteksts: ${context.product} | ${context.audience} | ${context.offer}
${prioritySection ? `
**KRITISKĀS INSTRUKCIJAS (PIEMĒRO VISPIRMS):**
${prioritySection}
` : ""}
Atklājumi:
- Vājākā dimensija: ${weakestName}
- Galvenais risks: ${primaryRisk}
- Prioritārais uzlabojums: ${nextAction}
- Iekļautie labojumi: ${topFixes}

Instrukcijas:
1. Saglabā esošo izmēru/ratio un zīmola identitāti.
2. Risini galveno risku (${primaryRisk}) kā prioritāti.
3. Ievies augstāk minētos labojumus (${topFixes}).
4. Izveido modernu, augsta kontrasta un fokusētu dizainu.
`
      : `Task: Generate an upgraded ad banner.
Context: ${context.product} | ${context.audience} | ${context.offer}
${prioritySection ? `
**CRITICAL INSTRUCTIONS (APPLY FIRST):**
${prioritySection}
` : ""}
Insights:
- Weakest Dimension: ${weakestName}
- Primary Risk: ${primaryRisk}
- Priority Action: ${nextAction}
- Included Fixes: ${topFixes}

Instructions:
1. Maintain existing aspect ratio and brand identity.
2. Address the primary risk (${primaryRisk}) as a priority.
3. Implement the suggested fixes (${topFixes}).
4. Create a modern, high-contrast, and focused design.
`;

  return { title, prompt, checklist };
}

function deriveSummary(args: {
  audit: CreativeAuditResult;
  language: AnalysisLanguage;
}): { good: string[]; risky: string[]; next: string[] } {
  const { audit, language } = args;
  const pillars = audit?.pillars || ({} as any);

  const scores: Array<{ key: PillarKey; score: number; en: string; lv: string }> = [
    { key: "stopping_power", score: clampScore(pillars?.stopping_power?.score), en: "Stopping power", lv: "Piesaistes spēks" },
    { key: "messaging_clarity", score: clampScore(pillars?.messaging_clarity?.score), en: "Message clarity", lv: "Ziņas skaidrība" },
    { key: "brand_recall", score: clampScore(pillars?.brand_recall?.score), en: "Brand recall", lv: "Zīmola atceramība" },
    { key: "visual_hierarchy", score: clampScore(pillars?.visual_hierarchy?.score), en: "Visual hierarchy", lv: "Vizuālā hierarhija" },
  ];

  const good: string[] = [];
  const risky: string[] = [];
  const next: string[] = [];

  for (const s of scores) {
    const name = language === "LV" ? s.lv : s.en;

    if (s.score >= 80) {
      good.push(language === "LV" ? `${name}: ļoti spēcīgi.` : `${name}: very strong.`);
    } else if (s.score >= 60) {
      good.push(language === "LV" ? `${name}: ok, bet ir potenciāls.` : `${name}: decent, room to improve.`);
      next.push(
        language === "LV"
          ? `Pacel ${name.toLowerCase()} no ${s.score}/100 uz 80+ ar 1 konkrētu uzlabojumu.`
          : `Raise ${name.toLowerCase()} from ${s.score}/100 to 80+ with 1 specific change.`
      );
    } else {
      risky.push(
        language === "LV"
          ? `${name}: vājākais posms (${s.score}/100) – tas var “nogalināt” CTR/CPA.`
          : `${name}: weakest link (${s.score}/100) – may hurt CTR/CPA.`
      );
      next.push(
        language === "LV"
          ? `Prioritāte: salabo ${name.toLowerCase()} (īss teksts, lielāks kontrasts, labāka kārtība).`
          : `Priority: fix ${name.toLowerCase()} (shorter text, stronger contrast, better ordering).`
      );
    }
  }

  const suggestedEdits = safeList((audit as any)?.suggested_edits);
  if (suggestedEdits.length) {
    const top = suggestedEdits.slice(0, 3);
    for (const e of top) {
      next.unshift(language === "LV" ? `Ievies šo: ${e}` : `Implement: ${e}`);
    }
  }

  const uniq = (arr: string[]) => Array.from(new Set(arr));
  return { good: uniq(good), risky: uniq(risky), next: uniq(next).slice(0, 6) };
}

function getFallbackSuggestions(audit: any, language: AnalysisLanguage): any[] {
  const current = audit?.suggested_edits || [];
  if (current.length >= 3) return current;

  const fallbacks = [
    {
      edit: language === "LV" ? "Palielināt teksta kontrastu" : "Increase text contrast",
      reason: language === "LV" ? "Uzlabo lasāmību feed vidē" : "Improves readability in feed environments",
      impact: "High",
      effort: "Low",
      targets: ["CTR", "Stopping Power"]
    },
    {
      edit: language === "LV" ? "Izcelt Brand Logo" : "Make Brand Logo prominent",
      reason: language === "LV" ? "Nodrošina tūlītēju atpazīstamību" : "Ensures immediate brand recognition",
      impact: "Medium",
      effort: "Low",
      targets: ["Brand Recall"]
    },
    {
      edit: language === "LV" ? "Vienkāršot vizuālo hierarhiju" : "Simplify visual hierarchy",
      reason: language === "LV" ? "Samazina kognitīvo slodzi" : "Reduces cognitive load",
      impact: "High",
      effort: "Medium",
      targets: ["Visual Hierarchy", "CTR"]
    },
    {
      edit: language === "LV" ? "Pievienot skaidrāku CTA" : "Add clearer CTA",
      reason: language === "LV" ? "Nodrošina nākamo darbību" : "Drives the next user action",
      impact: "High",
      effort: "Low",
      targets: ["CVR", "Next Best Action"]
    }
  ];

  const needed = 3 - current.length;
  // Pick fallbacks that aren't already represented (simple overlap check)
  const existingTitles = current.map((s: any) => (s.edit || "").toLowerCase());
  const pool = fallbacks.filter(f => !existingTitles.some(t => t.includes(f.edit.toLowerCase()) || f.edit.toLowerCase().includes(t)));

  return [...current, ...pool.slice(0, needed)];
}

function parseSummaryBullets(text: string): { good: string[], risky: string[], next: string[] } {
  const result = { good: [] as string[], risky: [] as string[], next: [] as string[] };
  if (!text) return result;

  const sections = text.split(/(WHAT'S GOOD:|WHAT WORKS:|WHAT'S RISKY:|PRIMARY RISK:|NEXT ACTIONS:|NEXT BEST ACTION:)/i);
  let currentKey: "good" | "risky" | "next" | null = null;

  for (const part of sections) {
    const p = part.trim().toUpperCase();
    if (p === "WHAT'S GOOD:" || p === "WHAT WORKS:") { currentKey = "good"; continue; }
    if (p === "WHAT'S RISKY:" || p === "PRIMARY RISK:") { currentKey = "risky"; continue; }
    if (p === "NEXT ACTIONS:" || p === "NEXT BEST ACTION:") { currentKey = "next"; continue; }

    if (currentKey && part.trim()) {
      const bullets = part.split(/\n-|\n\*|\n\d+\.|\r?\n/).map(b => cleanMarkdown(b.replace(/^[-*•\d+.]\s*/, ""))).filter(Boolean);
      result[currentKey] = [...result[currentKey], ...bullets];
    }
  }

  // Ensure 3 bullets per section
  const fallbackBullets = {
    good: ["Performance-driven visual layout", "High brand visibility", "Clear messaging foundation"],
    risky: ["Sub-optimal contrast levels", "Visual clutter in key areas", "Missed opportunity for urgency"],
    next: ["Increase CTA prominence", "Simplify background noise", "Validate with A/B testing"]
  };

  (["good", "risky", "next"] as const).forEach(k => {
    if (result[k].length < 3) {
      result[k] = [...result[k], ...fallbackBullets[k].slice(0, 3 - result[k].length)];
    }
  });

  return result;
}

function downloadDataUrl(dataUrl: string, filename: string) {
  try {
    const parts = dataUrl.split(";base64,");
    if (parts.length !== 2) throw new Error("Invalid data URL");

    const mime = parts[0].split(":")[1];
    const b64 = parts[1];
    const bin = atob(b64);
    const len = bin.length;
    const u8 = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      u8[i] = bin.charCodeAt(i);
    }

    const blob = new Blob([u8], { type: mime });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1000);
  } catch (err) {
    console.error("Download failed", err);
    throw err;
  }
}

function downloadJson(filename: string, obj: unknown) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export const CreativeStudio: React.FC<CreativeStudioProps> = ({ language, context, onBack, initialTab }) => {
  const { profile } = useUserProfile();
  // ✅ image = DataURL for preview
  const [image, setImage] = useState<string | null>(null);
  // ✅ imageBase64 = clean base64 for API calls
  const [imageBase64, setImageBase64] = useState<string | null>(null);

  const [mimeType, setMimeType] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [audit, setAudit] = useState<CreativeAuditResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [isDetecting, setIsDetecting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [copied, setCopied] = useState<null | "prompt" | "json">(null);

  // ✅ Calibration & Context
  const [isLocked, setIsLocked] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false);
  const [calibration, setCalibration] = useState({
    targetLanguage: "lv" as "en" | "lv" | "ru" | "mixed",
    market: "Latvia",
    goal: "Conversion",
  });
  const [detection, setDetection] = useState<{
    detectedLanguage: string;
    confidence: number;
    textPresent: boolean;
    textDensity: string;
    notes: string;
  } | null>(null);

  // ✅ Auto-upgrade states
  const [isGenerating, setIsGenerating] = useState(false);
  const [upgradedImage, setUpgradedImage] = useState<string | null>(null);
  const [generatedPrompt, setGeneratedPrompt] = useState<string>("");
  const [memoriesUsed, setMemoriesUsed] = useState<any[]>([]);
  const [loadingMessage, setLoadingMessage] = useState<string>(""); // For rotating messages
  const [redesignMode, setRedesignMode] = useState<'subtle' | 'moderate' | 'professional'>('moderate'); // New State

  // Smart Hybrid States
  const [qualityCheck, setQualityCheck] = useState<any>(null);
  const [qualityWarning, setQualityWarning] = useState<string | null>(null);
  const [smartRecommendations, setSmartRecommendations] = useState<any>(null);
  const [imageDNA, setImageDNA] = useState<any>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(true);

  const [tooltipOpen, setTooltipOpen] = useState(false);
  const [tooltipAnchor, setTooltipAnchor] = useState<DOMRect | null>(null);
  const [selectedEdits, setSelectedEdits] = useState<string[]>([]);
  const [expandedEdit, setExpandedEdit] = useState<string | null>(null);
  const [editablePrompt, setEditablePrompt] = useState<string>(''); // User-editable prompt
  const infoRef = useRef<HTMLButtonElement>(null);

  // Multi-Size Generator State
  const [showMultiSize, setShowMultiSize] = useState(false);
  const [multiSizeSource, setMultiSizeSource] = useState<'original' | 'upgraded'>('original');
  const [activeTab, setActiveTab] = useState<'audit' | 'upload' | 'gallery'>('audit'); // Tab state

  // Sync initialTab when it changes or on mount
  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  const handleTooltipToggle = () => {
    if (infoRef.current) {
      setTooltipAnchor(infoRef.current.getBoundingClientRect());
      setTooltipOpen(!tooltipOpen);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = useMemo(() => {
    const isLV = language === "LV";
    return {
      back: isLV ? "Atpakaļ" : "Back",
      title: isLV ? "Creative Studio" : "Creative Studio",
      uploadTitle: isLV ? "Augšupielādē baneri" : "Upload Creative",
      uploadHint: isLV ? "PNG, JPG līdz 5MB" : "PNG, JPG up to 5MB",
      analyzing: isLV ? "Analizē..." : "Analyzing...",
      overall: isLV ? "Kopējais vērtējums" : "Overall score",
      observations: isLV ? "Galvenie novērojumi" : "Key observations",
      edits: isLV ? "Ieteicamie uzlabojumi" : "Suggested edits",
      summary: isLV ? "Lēmumu bloks" : "Decision Block",
      good: isLV ? "Kas strādā" : "What works",
      risky: isLV ? "Primārie riski" : "Primary risks",
      next: isLV ? "Nākamais labākais solis" : "Next best action",
      rerun: isLV ? "Pāranalizēt" : "Re-run analysis",
      replace: isLV ? "Nomainīt attēlu" : "Replace image",
      promptTitle: isLV ? "Banera uzlabošana" : "Banner upgrade",
      promptBtn: isLV ? "Kopēt prompt" : "Copy prompt",
      jsonBtn: isLV ? "Eksportēt JSON" : "Export JSON",
      readyTitle: isLV ? "Gatavs auditam" : "Ready to audit",
      readyBody: isLV
        ? "Augšupielādē reklāmas vizuāli, lai saņemtu AI vērtējumu un uzlabojumu plānu."
        : "Upload an ad creative to get AI scoring and an improvement plan.",
      fileErrTooBig: isLV ? `Fails par lielu (max ${MAX_MB}MB).` : `File too large (max ${MAX_MB}MB).`,
      fileErrType: isLV
        ? "Atbalstīti tikai attēli (PNG/JPG/WebP)."
        : "Only image files are supported (PNG/JPG/WebP).",
      analysisErr: isLV ? "Neizdevās analizēt." : "Failed to analyze.",
      copied: isLV ? "Nokopēts!" : "Copied!",
      checklist: isLV ? "Checklist" : "Checklist",
      generate: isLV ? "Uzģenerēt uzlabotu baneri" : "Generate upgraded banner",
      before: isLV ? "Pirms" : "Before",
      after: isLV ? "Pēc" : "After",
      afterHint: isLV
        ? "Nospied ģenerēt, lai redzētu uzlaboto versiju."
        : "Press generate to see the improved version.",
      genErr: isLV ? "Neizdevās uzģenerēt uzlaboto baneri." : "Failed to generate upgraded banner.",
      // Loading states
      loadingSteps: isLV
        ? ["Analizējam zīmola DNS...", "Veidojam jaunu dizainu...", "Pārbaudām kvalitāti...", "Pielāgojam detaļas..."]
        : ["Analyzing Brand DNA...", "Generatin updated design...", "Verifying quality...", "Refining details..."],
    };
  }, [language]);

  const pillarsForRender = useMemo(() => {
    const p = (audit as any)?.pillars || {};
    return PILLARS.map((x) => {
      const pillar = p?.[x.key];
      return {
        key: x.key,
        label: language === "LV" ? x.labelLV : x.labelEN,
        score: clampScore(pillar?.score),
        feedback: (pillar?.feedback as string) ?? "N/A",
        icon: x.icon,
      };
    });
  }, [audit, language]);

  const derived = useMemo(() => {
    if (!audit) return null;
    return deriveSummary({ audit, language });
  }, [audit, language]);

  const upgrade = useMemo(() => {
    if (!audit) return null;

    // Pass selectedEdits directly to buildUpgradePrompt
    // The function will prioritize user-selected edits if any are selected
    return buildUpgradePrompt({
      language,
      context,
      audit,
      imageMimeType: mimeType,
      selectedEdits // Pass user selections directly
    });
  }, [audit, language, context, mimeType, selectedEdits]);

  // Sync editablePrompt with upgrade.prompt, but only when upgrade changes
  useEffect(() => {
    if (upgrade?.prompt) {
      setEditablePrompt(upgrade.prompt);
    }
  }, [upgrade?.prompt]);

  // ... (inside component)

  const runAnalysis = async (cleanB64: string, type: string, calib = calibration) => {
    setIsAnalyzing(true);
    setError(null);
    const toastId = showToast.loading(language === "LV" ? "Analizē..." : "Analyzing...");

    try {
      // Validate profile is loaded
      if (!profile?.uid) {
        throw new Error(
          language === "LV"
            ? "Lietotāja profils nav ielādēts. Lūdzu, atsvaidziniet lapu."
            : "User profile not loaded. Please refresh the page."
        );
      }

      // Validate workspace is available
      const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;
      if (!workspaceId) {
        throw new Error(
          language === "LV"
            ? "Workspace vēl tiek inicializēts. Lūdzu, pagaidiet dažas sekundes un mēģiniet vēlreiz."
            : "Workspace is still initializing. Please wait a few seconds and try again."
        );
      }

      // IMPORTANT: analyzeAdCreative expects CLEAN base64 (no data:image/... prefix)
      // We now pass confirmed calibration settings with approved=true.
      const result = await analyzeAdCreative(
        profile.uid,
        workspaceId,
        cleanB64,
        type,
        {
          ...context,
          calibration: {
            ...calib,
            approved: true
          }
        },
        language
      );
      setAudit(result);

      // AUTO-SAVE AS ASSET
      // 1. Upload Image
      const blob = base64ToBlob(cleanB64, type);
      const file = new File([blob], `audit_${Date.now()}.jpg`, { type: type }); // Assuming jpg/png
      const assetId = `audit_${Date.now()}`;

      const { imageUrl } = await uploadBannerImage(workspaceId, "uploads", assetId, file); // collectionId 'uploads' is dummy/default

      // 2. Save Report
      await saveAnalysisReport(profile.uid, {
        name: `Audited Creative ${new Date().toLocaleDateString()}`,
        source: 'CREATIVE_ASSET', // Correct source for Assets tab
        id: assetId,
        files: []
      } as any, {
        verified_result: {
          creative_url: imageUrl,
          score: result.score
        },
        score: result.score,
        executiveSummary: { period: "Initial Audit" },
        // Store full audit so we can retrieve it later
        detailed_verdict: result
      } as any);

      showToast.dismiss(toastId);
      showToast.success(language === "LV" ? "Analīze pabeihta un saglabāta!" : "Analysis complete & saved!");

    } catch (e) {
      console.error("Image analysis error:", e);
      showToast.dismiss(toastId);
      const msg = humanError(e);
      setError(`${t.analysisErr} ${msg ? `(${msg})` : ""}`.trim());
      showToast.error(language === "LV" ? "Analīze neizdevās" : "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setAudit(null);
    setUpgradedImage(null);

    const file = e.target.files?.[0];
    if (!file) return;

    const mb = file.size / (1024 * 1024);
    if (mb > MAX_MB) {
      setError(t.fileErrTooBig);
      return;
    }

    const okTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!okTypes.includes(file.type)) {
      setError(t.fileErrType);
      return;
    }

    setMimeType(file.type);

    try {
      const { base64, mimeType: resolvedMime } = await prepareImageForGemini(file);
      const dataUrl = `data:${resolvedMime};base64,${base64}`;

      setMimeType(resolvedMime);
      setImage(dataUrl);          // preview
      setImageBase64(base64);     // API
      setIsLocked(false);
      setIsDetecting(true);

      // 1. Run fast detection
      try {
        // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
        const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;

        if (profile?.uid && workspaceId) {
          const detectRes = await detectCreativeContext(profile.uid, workspaceId, base64, resolvedMime);
          setDetection(detectRes);

          // Auto-prefill if confidence is high
          if (detectRes.confidence >= 0.7 && detectRes.detectedLanguage !== "unknown") {
            setCalibration(prev => ({
              ...prev,
              targetLanguage: detectRes.detectedLanguage as any,
              market: detectRes.detectedLanguage === "lv" ? "Latvia" :
                detectRes.detectedLanguage === "ru" ? "Baltics" : "Global"
            }));
          }
        }
      } catch (err) {
        console.warn("Detection failed, falling back to manual", err);
      } finally {
        setIsDetecting(false);
      }

      // 2. Trigger calibration modal
      setShowCalibration(true);
    } catch (err) {
      console.error(err);
      setError(t.analysisErr);
    }
  };

  const handleRerun = async () => {
    if (!imageBase64 || !mimeType) return;
    setUpgradedImage(null);
    await runAnalysis(imageBase64, mimeType, calibration);
  };

  const handleGenerateUpgrade = async () => {
    if (!imageBase64 || !mimeType || !upgrade?.prompt) return;

    setIsGenerating(true);
    setError(null);
    setQualityCheck(null);
    setQualityWarning(null);
    setSmartRecommendations(null);
    setGenerationError(null);

    try {
      // Use defaultWorkspaceId as fallback if activeWorkspaceId not yet set
      const workspaceId = profile?.activeWorkspaceId || profile?.defaultWorkspaceId;

      if (!profile?.uid || !workspaceId) {
        throw new Error("User profile not loaded correctly. Please refresh the page.");
      }

      const res = await generateUpgradedBanner({
        uid: profile.uid,
        workspaceId: workspaceId,
        imageBase64, // ✅ clean base64 only
        mimeType,
        prompt: editablePrompt || upgrade.prompt, // Use user-edited prompt if available
        auditResult: audit, // Pass the previous audit result for context
        upgradeBrief: {
          market: calibration.market || "Latvia",
          goal: calibration.goal || "Conversion",
          targetLanguage: calibration.targetLanguage || "lv"
        }
      });

      setUpgradedImage(res.upgradedImageBase64); // Logic handles null if generation failed
      setGeneratedPrompt(res.generatedPrompt || "");
      setMemoriesUsed(res.memoriesUsed || []);

      // New fields from Smart Hybrid
      setQualityCheck(res.qualityCheck);
      setQualityWarning(res.qualityWarning || null);
      setSmartRecommendations(res.recommendations);
      setImageDNA(res.originalImageDNA);
      setGenerationError(res.generationError || null);

      if (res.generationError && !res.upgradedImageBase64) {
        setError("Image generation failed, but here are some recommendations based on the analysis.");
      }

    } catch (e) {
      console.error(e);
      const msg = humanError(e);
      setError(`${t.genErr} ${msg ? `(${msg})` : ""}`.trim());
    } finally {
      setIsGenerating(false);
      setLoadingMessage("");
    }
  };

  // Rotating loading message effect
  useEffect(() => {
    if (!isGenerating) return;

    let step = 0;
    setLoadingMessage(t.loadingSteps[0]);

    const interval = setInterval(() => {
      step = (step + 1) % t.loadingSteps.length;
      setLoadingMessage(t.loadingSteps[step]);
    }, 4000); // Change every 4 seconds

    return () => clearInterval(interval);
  }, [isGenerating, t.loadingSteps]);

  const copyRecommendationsToClipboard = async () => {
    if (!smartRecommendations) return;

    const text = `
BANNER IMPROVEMENT PLAN
-----------------------
HEADLINE:
Current: ${smartRecommendations.headline?.current || 'N/A'}
Suggested: ${smartRecommendations.headline?.suggested || 'N/A'}
Reason: ${smartRecommendations.headline?.reason || 'N/A'}

CTA:
${smartRecommendations.cta?.add ? `Add CTA: "${smartRecommendations.cta?.text}" (${smartRecommendations.cta?.color})` : 'Keep existing CTA'}

QUICK WINS:
${smartRecommendations.quick_wins?.map((w: string) => `- ${w}`).join('\n') || 'None'}

LAYOUT CHANGES:
${smartRecommendations.layout_changes?.map((l: string) => `- ${l}`).join('\n') || 'None'}
    `.trim();

    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied("json"); // Recovering "json" state for checkmark temporarily
      setTimeout(() => setCopied(null), 2000);
    }
  };

  // TRACKING HELPER
  const trackAction = (actionType: string, contentType: string) => {
    if (!profile?.uid || !profile?.activeWorkspaceId) return;

    // Fire and forget
    trackUserAction({
      workspaceId: profile.activeWorkspaceId,
      actionType,
      contentType,
      contentData: {
        score: (audit as any)?.score,
        summary: (audit as any)?.summary
      },
      promptUsed: generatedPrompt || upgrade?.prompt
    }).catch(e => console.warn("Tracking failed", e));
  };


  const handleSaveToLibrary = async () => {
    if (!upgradedImage || !profile?.uid) return;
    setIsSaving(true);
    try {
      const workspaceId = profile.activeWorkspaceId || profile.defaultWorkspaceId;
      if (!workspaceId) throw new Error("No active workspace found");

      // 1. Convert Base64 to Blob
      const response = await fetch(upgradedImage);
      const blob = await response.blob();
      const file = new File([blob], `banner_${Date.now()}.jpg`, { type: blob.type });

      // 2. Upload to Storage via Service
      const bannerId = `banner_${Date.now()}`;
      const url = await StorageService.uploadBanner(workspaceId, bannerId, file);

      // 3. Save Metadata
      // Get dimensions from current image state if possible, or create a temporary image
      let width = 0;
      let height = 0;
      try {
        const img = new Image();
        img.src = upgradedImage;
        await new Promise((resolve) => { img.onload = resolve; });
        width = img.width;
        height = img.height;
      } catch (e) {
        console.warn("Could not determine dimensions", e);
      }

      const metadata: CreativeMetadataMinimal = {
        id: bannerId,
        type: 'banner',
        uploaded_at: new Date().toISOString(),
        file_url: url,
        dimensions: { width, height },
        file_size: blob.size,
        content_type: blob.type
      };

      await StorageService.saveCreativeMetadata(workspaceId, bannerId, metadata);

      // 4. Save Report (Legacy integration)
      // We essentially "link" this report to the new storage system
      await saveAnalysisReport(profile.uid, {
        name: `Upgraded Creative ${new Date().toLocaleDateString()}`,
        source: 'CREATIVE_ASSET',
        id: `gen_${Date.now()}`,
        files: []
      } as any, {
        verified_result: {
          creative_url: url,
          original_audit: audit,
          upgrade_prompt: upgrade?.prompt,
          // New Integration Fields
          bannerId,
          workspaceId,
          metadataPath: `workspaces/${workspaceId}/creatives/images/${bannerId}/metadata.json`
        },
        score: { value: 100 },
        executiveSummary: { period: "Creative Upgrade" }
      } as any);

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      trackAction('save_to_library', 'upgraded_creative');

    } catch (err) {
      console.error("Save failed:", err);
      if (err instanceof StorageError) {
        setError(err.message);
      } else {
        setError(language === "LV" ? "Neizdevās saglabāt bibliotēkā" : "Failed to save to library");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadUpgrade = () => {
    if (!upgradedImage) return;

    try {
      const mime = upgradedImage.split(";")[0].split(":")[1] || "image/png";
      let ext = ".png";
      if (mime === "image/jpeg" || mime === "image/jpg") ext = ".jpg";
      else if (mime === "image/webp") ext = ".webp";

      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}-${pad(now.getHours())}-${pad(now.getMinutes())}-${pad(now.getSeconds())}`;
      const filename = `upgraded-banner-${timestamp}${ext}`;

      downloadDataUrl(upgradedImage, filename);
      trackAction('download', 'upgraded_creative');
    } catch (err) {
      setError(language === "LV" ? "Lejupielāde neizdevās" : "Download failed");
    }
  };

  const auditRecommendations = useMemo(() => {
    const list = getFallbackSuggestions(audit, language);
    const groups = {
      doFirst: [] as any[],
      thenDo: [] as any[],
      polish: [] as any[]
    };

    list.forEach(item => {
      const isHighImpact = item.impact === "High";
      const isLowEffort = item.effort === "Low";

      if (isHighImpact && isLowEffort) groups.doFirst.push(item);
      else if (isHighImpact || (item.impact === "Medium" && isLowEffort)) groups.thenDo.push(item);
      else groups.polish.push(item);
    });

    return groups;
  }, [audit, language]);

  useEffect(() => {
    if (auditRecommendations.doFirst.length > 0 && !expandedEdit) {
      setExpandedEdit(auditRecommendations.doFirst[0].edit);
    } else if (auditRecommendations.thenDo.length > 0 && !expandedEdit) {
      setExpandedEdit(auditRecommendations.thenDo[0].edit);
    }
  }, [auditRecommendations, expandedEdit]);

  const handleToggleSelectEdit = (edit: string) => {
    setSelectedEdits(prev =>
      prev.includes(edit) ? prev.filter(e => e !== edit) : [...prev, edit]
    );
  };

  const overallScore = useMemo(() => clampScore((audit as any)?.score), [audit]);

  const scoreStars = useMemo(() => {
    const filled = Math.round(overallScore / 20);
    return filled;
  }, [overallScore]);

  // Dynamic score breakdown for tooltip - using backend weights (30/30/25/15)
  const scoreBreakdown = useMemo(() => {
    if (!audit?.pillars) return null;
    const p = audit.pillars;
    const weights: Record<PillarKey, { weight: number; labelEN: string; labelLV: string }> = {
      stopping_power: { weight: 0.30, labelEN: 'Stopping Power', labelLV: 'Piesaistes Spēks' },
      messaging_clarity: { weight: 0.30, labelEN: 'Message Clarity', labelLV: 'Ziņas Skaidrība' },
      visual_hierarchy: { weight: 0.25, labelEN: 'Visual Hierarchy', labelLV: 'Vizuālā Hierarhija' },
      brand_recall: { weight: 0.15, labelEN: 'Brand Recall', labelLV: 'Zīmola Atceramība' }
    };

    const breakdown = (Object.keys(weights) as PillarKey[]).map((key) => {
      const config = weights[key];
      const pillar = p[key];
      const score = clampScore(pillar?.score);
      return {
        key,
        label: language === 'LV' ? config.labelLV : config.labelEN,
        score,
        contribution: Math.round(score * config.weight),
        weight: Math.round(config.weight * 100)
      };
    });

    // Find weakest and strongest for dynamic explanation
    const sorted = [...breakdown].sort((a, b) => a.score - b.score);
    const weakest = sorted[0];
    const strongest = sorted[sorted.length - 1];

    return { breakdown, weakest, strongest };
  }, [audit, language]);

  return (
    <div className="animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex items-center gap-4 mb-8">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-widest text-xs hover:text-slate-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> {t.back}
        </button>

        <div className="flex-1 flex items-center justify-between">
          <h2 className="text-2xl font-black text-slate-900">{t.title}</h2>

          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab('audit')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'audit' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Audit
            </button>
            <button
              onClick={() => setActiveTab('upload')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'upload' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Upload Set
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeTab === 'gallery' ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'}`}
            >
              Gallery
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'audit' && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Upload Column */}
            <div className="lg:col-span-1 space-y-6">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col items-center justify-center cursor-pointer hover:bg-white hover:border-indigo-200 hover:shadow-xl transition-all group overflow-hidden relative"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  className="hidden"
                  accept="image/*"
                />

                {image ? (
                  <img src={image} alt="Upload" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-8">
                    <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-4 mx-auto group-hover:scale-110 transition-transform">
                      <UploadCloud className="w-8 h-8 text-indigo-500" />
                    </div>
                    <p className="font-bold text-slate-600 mb-2">{t.uploadTitle}</p>
                    <p className="text-xs text-slate-400">{t.uploadHint}</p>
                  </div>
                )}

                {isAnalyzing && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-10">
                    <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
                    <span className="text-xs font-black uppercase tracking-widest text-indigo-900 animate-pulse">
                      {t.analyzing}
                    </span>
                  </div>
                )}
              </div>

              {/* Error */}
              {error && (
                <div className="bg-rose-50 border border-rose-100 text-rose-800 p-4 rounded-2xl flex gap-3">
                  <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0" />
                  <div className="text-sm font-bold leading-relaxed">{error}</div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 bg-white border border-slate-200 hover:border-indigo-200 hover:shadow-sm rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-widest text-slate-700 transition-all flex items-center justify-center gap-2"
                >
                  <UploadCloud className="w-4 h-4" />
                  {t.replace}
                </button>

                <button
                  onClick={handleRerun}
                  disabled={!imageBase64 || !mimeType || isAnalyzing}
                  className="flex-1 bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 hover:bg-slate-800"
                >
                  <RefreshCw className="w-4 h-4" />
                  {t.rerun}
                </button>
              </div>

              {/* Overall score */}
              {audit && (
                <div className="bg-slate-900 text-white p-8 rounded-[2rem] text-center relative overflow-hidden">
                  <div className="absolute -top-10 -right-10 w-40 h-40 bg-indigo-500/20 blur-3xl rounded-full" />
                  <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 mb-2 flex items-center justify-center gap-2">
                    {t.overall}
                    <button
                      ref={infoRef}
                      onClick={handleTooltipToggle}
                      onMouseEnter={handleTooltipToggle}
                      onMouseLeave={() => setTooltipOpen(false)}
                      onFocus={handleTooltipToggle}
                      onBlur={() => setTooltipOpen(false)}
                      className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-white/10 transition-colors focus:ring-2 focus:ring-indigo-400 outline-none"
                      aria-label="Score explanation"
                    >
                      <Info className="w-4 h-4 cursor-help text-indigo-400" />
                    </button>

                    <PortalTooltip
                      isOpen={tooltipOpen}
                      onClose={() => setTooltipOpen(false)}
                      anchorRect={tooltipAnchor}
                    >
                      <div className="flex items-center gap-2 mb-3 text-indigo-600 border-b border-indigo-50 pb-2">
                        <Sparkles className="w-4 h-4" />
                        <span className="uppercase tracking-widest text-[10px] font-black">
                          {language === 'LV' ? 'Vērtējuma sadalījums' : 'Score Breakdown'}
                        </span>
                      </div>

                      {scoreBreakdown ? (
                        <>
                          <ul className="space-y-2 mb-4">
                            {scoreBreakdown.breakdown.map((item, i) => (
                              <li key={i} className="flex justify-between items-center">
                                <span className="text-slate-600 font-bold text-sm">{item.label}</span>
                                <span className="flex items-center gap-2">
                                  <span className={`font-black ${item.score >= 70 ? 'text-emerald-600' : item.score >= 50 ? 'text-amber-600' : 'text-rose-600'}`}>
                                    {item.score}/100
                                  </span>
                                  <span className="text-slate-400 text-xs">×{item.weight}%</span>
                                </span>
                              </li>
                            ))}
                          </ul>

                          <div className="text-xs text-slate-700 font-medium leading-relaxed bg-slate-50 p-3 rounded-xl">
                            {language === 'LV'
                              ? `Vērtējums balstās uz ${scoreBreakdown.strongest.score >= 70 ? 'spēcīgu' : 'vidēju'} ${scoreBreakdown.strongest.label} (${scoreBreakdown.strongest.score}/100), bet ${scoreBreakdown.weakest.label} (${scoreBreakdown.weakest.score}/100) ir galvenā uzlabojumu zona.`
                              : `Score based on ${scoreBreakdown.strongest.score >= 70 ? 'strong' : 'moderate'} ${scoreBreakdown.strongest.label} (${scoreBreakdown.strongest.score}/100), but ${scoreBreakdown.weakest.label} (${scoreBreakdown.weakest.score}/100) is the main area for improvement.`
                            }
                          </div>
                        </>
                      ) : (
                        <p className="text-[10px] text-slate-500 font-medium leading-relaxed">
                          {language === 'LV' ? 'Analizējam...' : 'Analyzing...'}
                        </p>
                      )}
                    </PortalTooltip>
                  </div>
                  <div className="text-6xl font-black tracking-tighter mb-2">{overallScore}</div>
                  <div className="flex justify-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <div
                        key={i}
                        className={`w-2 h-2 rounded-full ${i < scoreStars ? "bg-indigo-400" : "bg-white/20"}`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Results Column */}
            <div className="lg:col-span-2 space-y-8">
              {!audit ? (
                <div className="h-full bg-slate-50 rounded-[3rem] border border-slate-200 flex flex-col items-center justify-center text-center p-12">
                  <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-sm mb-6">
                    <ImageIcon className="w-10 h-10 text-slate-300" />
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mb-2">{t.readyTitle}</h3>
                  <p className="text-slate-600 max-w-sm">{t.readyBody}</p>
                </div>
              ) : (
                <div className="space-y-8 animate-in slide-in-from-bottom-8">
                  {/* Pillars */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {pillarsForRender.map((p) => (
                      <PillarScore key={p.key} label={p.label} score={p.score} feedback={p.feedback} icon={p.icon} />
                    ))}
                  </div>

                  {/* Decision Block (Actionable IA) */}
                  {(audit as any)?.summary && (
                    <div className="bg-white border border-slate-100 rounded-[3rem] p-10 space-y-8 shadow-sm relative overflow-visible">
                      <div className="flex items-center justify-between">
                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                          <Target className="w-4 h-4" /> {t.summary}
                        </h4>
                        <span className="text-[10px] font-black text-indigo-500 bg-indigo-50 px-3 py-1 rounded-full uppercase tracking-wider">High Impact Analysis</span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {(() => {
                          const sections = parseSummaryBullets((audit as any).summary);
                          return (
                            <>
                              <div className="space-y-4">
                                <div className="flex items-center gap-2 text-emerald-600">
                                  <CheckCircle2 className="w-4 h-4" />
                                  <span className="text-xs font-black uppercase tracking-widest">{t.good}</span>
                                </div>
                                <ul className="space-y-3">
                                  {sections.good.map((b, i) => (
                                    <li key={i} className="text-sm font-bold text-slate-700 leading-relaxed pl-3 border-l-2 border-emerald-100">{b}</li>
                                  ))}
                                </ul>
                              </div>

                              <div className="space-y-4">
                                <div className="flex items-center gap-2 text-rose-500">
                                  <AlertTriangle className="w-4 h-4" />
                                  <span className="text-xs font-black uppercase tracking-widest">{t.risky}</span>
                                </div>
                                <ul className="space-y-3">
                                  {sections.risky.map((b, i) => (
                                    <li key={i} className="text-sm font-bold text-slate-700 leading-relaxed pl-3 border-l-2 border-rose-100">{b}</li>
                                  ))}
                                </ul>
                              </div>

                              <div className="space-y-4 bg-indigo-50/50 p-6 rounded-[2rem] border border-indigo-100/50">
                                <div className="flex items-center gap-2 text-indigo-600">
                                  <Sparkles className="w-4 h-4" />
                                  <span className="text-xs font-black uppercase tracking-widest">{t.next}</span>
                                </div>
                                <ul className="space-y-3">
                                  {sections.next.map((b, i) => (
                                    <li key={i} className="text-sm font-black text-indigo-900 leading-relaxed flex gap-2">
                                      <ArrowRight className="w-3 h-3 text-indigo-400 shrink-0 mt-1" />
                                      <span>{b}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}

                  {/* ROI Backlog */}
                  <div className="space-y-8">
                    <div className="flex items-center justify-between">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        <Lightbulb className="w-4 h-4" /> {language === "LV" ? "Izpildes rindas (ROI)" : "Fix order (highest ROI first)"}
                      </h4>
                    </div>

                    <div className="space-y-12">
                      {/* Do First */}
                      {auditRecommendations.doFirst.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 text-indigo-600">
                            <span className="w-3 h-3 rounded-full bg-indigo-600" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{language === "LV" ? "Darīt vispirms" : "Do first (highest ROI)"}</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {auditRecommendations.doFirst.map((item, i) => (
                              <RecommendationCard
                                key={i}
                                item={item}
                                isExpanded={expandedEdit === item.edit}
                                isSelected={selectedEdits.includes(item.edit)}
                                onToggleExpand={() => setExpandedEdit(expandedEdit === item.edit ? null : item.edit)}
                                onToggleSelect={() => handleToggleSelectEdit(item.edit)}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Then Do */}
                      {auditRecommendations.thenDo.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 text-slate-400">
                            <span className="w-3 h-3 rounded-full bg-slate-300" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{language === "LV" ? "Pēc tam" : "Then do"}</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {auditRecommendations.thenDo.map((item, i) => (
                              <RecommendationCard
                                key={i}
                                item={item}
                                isExpanded={expandedEdit === item.edit}
                                isSelected={selectedEdits.includes(item.edit)}
                                onToggleExpand={() => setExpandedEdit(expandedEdit === item.edit ? null : item.edit)}
                                onToggleSelect={() => handleToggleSelectEdit(item.edit)}
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Polish */}
                      {auditRecommendations.polish.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 text-slate-400">
                            <span className="w-3 h-3 rounded-full bg-slate-200" />
                            <span className="text-[10px] font-black uppercase tracking-widest">{language === "LV" ? "Uzspodrināšana" : "Polish (optional)"}</span>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            {auditRecommendations.polish.map((item, i) => (
                              <RecommendationCard
                                key={i}
                                item={item}
                                isExpanded={expandedEdit === item.edit}
                                isSelected={selectedEdits.includes(item.edit)}
                                onToggleExpand={() => setExpandedEdit(expandedEdit === item.edit ? null : item.edit)}
                                onToggleSelect={() => handleToggleSelectEdit(item.edit)}
                              />
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Upgrade prompt */}
                  {upgrade && (
                    <div className="bg-slate-900 text-white rounded-[3rem] p-10 space-y-6 relative overflow-hidden">
                      <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-indigo-500/20 blur-3xl rounded-full" />

                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-xl font-black tracking-tight flex items-center gap-3">
                            <span className="w-10 h-10 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center">
                              <Wand2 className="w-5 h-5 text-indigo-300" />
                            </span>
                            {t.promptTitle}
                          </h3>
                          <p className="text-sm text-white/70 font-medium mt-2 max-w-2xl">
                            {language === "LV"
                              ? "Šo var iedot dizainerim, Canva/PS vai arī attēlu ģeneratoram."
                              : "Give this to a designer, Canva/PS, or an image generator."}
                          </p>
                        </div>

                        <div className="flex gap-2 shrink-0">
                          <button
                            onClick={async () => {
                              const ok = await copyToClipboard(editablePrompt || upgrade.prompt);
                              setCopied(ok ? "prompt" : null);
                              setTimeout(() => setCopied(null), 1200);
                            }}
                            className="bg-indigo-500 hover:bg-indigo-600 border border-indigo-400 rounded-2xl px-6 py-4 text-sm font-black uppercase tracking-widest flex items-center gap-3 transition-all shadow-xl shadow-indigo-500/20"
                          >
                            <Copy className="w-5 h-5" />
                            {copied === "prompt" ? t.copied : (language === "LV" ? "Kopēt uzlaboto promptu" : "Copy Upgrade Prompt")}
                          </button>

                          <button
                            onClick={() => downloadJson("creative-audit.json", { context, audit, upgrade })}
                            className="bg-white text-slate-900 hover:bg-white/90 rounded-2xl px-4 py-3 text-xs font-black uppercase tracking-widest flex items-center gap-2 transition-all"
                          >
                            <Download className="w-4 h-4" />
                            {t.jsonBtn}
                          </button>
                        </div>
                      </div>

                      {/* Included Insights Chips */}
                      {selectedEdits.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-4 animate-in fade-in duration-500">
                          <div className="text-[10px] font-black uppercase tracking-widest text-indigo-400 w-full mb-1">Included Insights:</div>
                          {selectedEdits.map((edit, idx) => (
                            <div key={idx} className="flex items-center gap-2 bg-indigo-500/20 border border-indigo-500/30 px-3 py-1.5 rounded-xl text-[11px] font-bold text-indigo-200">
                              <CheckCircle2 className="w-3 h-3 text-indigo-400" />
                              {edit}
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Redesign Level Toggle */}
                      <div className="flex flex-col gap-2 mb-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-300">
                          {language === "LV" ? "Pārveides līmenis" : "Redesign Level"}
                        </span>
                        <div className="flex bg-slate-800/50 p-1 rounded-xl border border-white/10 w-fit">
                          {(['subtle', 'moderate', 'professional'] as const).map((mode) => (
                            <button
                              key={mode}
                              onClick={() => setRedesignMode(mode)}
                              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${redesignMode === mode
                                ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                                }`}
                            >
                              {mode}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Auto-upgrade */}
                      <div className="flex flex-col gap-3">
                        <div className="flex gap-3">
                          <button
                            onClick={handleGenerateUpgrade}
                            disabled={!imageBase64 || !mimeType || !upgrade?.prompt || isGenerating}
                            title={!audit ? (language === "LV" ? "Vispirms veiciet analīzi" : "Run analysis first") : ""}
                            className="flex-1 mt-4 bg-white text-slate-900 hover:bg-white/90 rounded-2xl px-6 py-4 text-sm font-black uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-xl shadow-white/10"
                          >
                            {isGenerating ? (
                              <div className="flex items-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                                <span className="text-indigo-600 animate-pulse">{loadingMessage}</span>
                              </div>
                            ) : (
                              <>
                                <Wand2 className="w-5 h-5" />
                                {language === "LV" ? "Ģenerēt uzlaboto baneri" : "Generate Upgraded Banner"}
                              </>
                            )}
                          </button>

                          {upgradedImage && (
                            <div className="mt-4 flex gap-3">
                              <button
                                onClick={handleDownloadUpgrade}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl px-6 py-4 text-sm font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-xl shadow-emerald-500/20"
                              >
                                <Download className="w-5 h-5" />
                                {language === "LV" ? "LEJUPIELĀDĒT" : "DOWNLOAD"}
                              </button>

                              <button
                                onClick={() => {
                                  setMultiSizeSource('upgraded');
                                  setShowMultiSize(true);
                                }}
                                className="bg-indigo-500 hover:bg-indigo-600 border border-indigo-400 text-white w-14 rounded-2xl flex items-center justify-center transition-all shadow-xl shadow-indigo-500/20"
                                title="Generate other sizes"
                              >
                                <Layers className="w-6 h-6" />
                              </button>

                              <button
                                onClick={handleSaveToLibrary}
                                disabled={isSaving || saveSuccess}
                                className={`flex-1 rounded-2xl px-6 py-4 text-sm font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-xl ${saveSuccess
                                  ? 'bg-indigo-100 text-indigo-700 shadow-indigo-200'
                                  : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-500/20'
                                  }`}
                              >
                                {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> :
                                  saveSuccess ? <CheckCircle2 className="w-5 h-5" /> :
                                    <Sparkles className="w-5 h-5" />}
                                {saveSuccess
                                  ? (language === "LV" ? "SAGLABĀTS!" : "SAVED!")
                                  : (language === "LV" ? "SAGLABĀT BIBLIOTĒKĀ" : "SAVE TO LIBRARY")}
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="text-[10px] text-white/40 font-bold uppercase tracking-widest ml-1">
                          {language === "LV" ? "Precizēts kopš pēdējā atjauninājuma." : "Included insights automatically refine the generation prompt."}
                        </div>
                      </div>

                      {/* Before / After */}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                        <div className="bg-white/5 border border-white/10 rounded-[2rem] p-6 relative group">
                          <div className="flex items-center justify-between mb-3">
                            <div className="text-[10px] font-black uppercase tracking-widest text-indigo-300">{t.before}</div>
                            {image && (
                              <button
                                onClick={() => {
                                  setMultiSizeSource('original');
                                  setShowMultiSize(true);
                                }}
                                className="text-[10px] font-bold text-white/60 hover:text-white bg-white/10 hover:bg-white/20 px-2 py-1 rounded-lg transition-colors flex items-center gap-1.5 opacity-0 group-hover:opacity-100"
                                title="Generate other sizes from original"
                              >
                                <Layers className="w-3 h-3" />
                                RESIZE
                              </button>
                            )}
                          </div>
                          {image ? (
                            <img src={image} className="w-full rounded-2xl border border-white/10" alt="Before" />
                          ) : (
                            <div className="text-sm text-white/60 font-medium">{t.afterHint}</div>
                          )}
                        </div>

                        <div className="bg-white/5 border border-white/10 rounded-[2rem] p-6 relative group overflow-hidden">
                          <div className="text-[10px] font-black uppercase tracking-widest text-indigo-300 mb-3">{t.after}</div>

                          {isGenerating && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/50 backdrop-blur-sm z-20 rounded-[2rem]">
                              <Loader2 className="w-10 h-10 text-white animate-spin mb-4" />
                              <div className="text-white font-bold text-sm tracking-widest uppercase animate-pulse">Generating...</div>
                            </div>
                          )}

                          {upgradedImage ? (
                            <>
                              <img src={upgradedImage} className="w-full rounded-2xl border border-white/10" alt="After" />

                              {/* Quality Badge */}
                              {qualityCheck && (
                                <div className="absolute top-6 right-6 z-20">
                                  <div className={`
                                backdrop-blur-xl border border-white/20 px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2
                                ${qualityCheck.score >= 70 ? 'bg-emerald-500/90 text-white' :
                                      qualityCheck.score >= 50 ? 'bg-amber-500/90 text-white' : 'bg-rose-500/90 text-white'}
                              `}>
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    <span className="text-xs font-black uppercase tracking-wider">
                                      Score: {qualityCheck.score}/100
                                    </span>
                                  </div>
                                </div>
                              )}

                              <div className="absolute top-4 right-4 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                {/* Actions hidden in hover, but we have main actions below */}
                              </div>

                              {/* Learning Feedback & Actions */}
                              <div className="mt-4 bg-white/5 backdrop-blur-sm p-3 rounded-xl border border-white/10 shadow-lg">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs font-medium text-white/70">AI Quality:</span>
                                    <FeedbackButtons
                                      originalOutput={generatedPrompt}
                                      context={`Market: ${calibration.market}, Goal: ${calibration.goal}`}
                                      actionType="creative_generation"
                                      className="text-white"
                                    />
                                  </div>
                                  <MemoryIndicator memoryCount={memoriesUsed.length} className="bg-indigo-500/20 text-indigo-200 border-indigo-500/30" />
                                </div>
                              </div>
                            </>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-full min-h-[300px] text-center">
                              {generationError ? (
                                <div className="bg-white/5 rounded-2xl p-6 border border-white/10 max-w-xs mx-auto">
                                  <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto mb-3" />
                                  <p className="text-white font-bold mb-1">Generation Failed</p>
                                  <p className="text-white/60 text-xs">{generationError}</p>
                                </div>
                              ) : (
                                <div className="text-sm text-white/60 font-medium">{t.afterHint}</div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>



                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
                        <div className="bg-white/5 border border-white/10 rounded-[2rem] p-6">
                          <div className="text-[10px] font-black uppercase tracking-widest text-indigo-300 mb-3">{t.checklist}</div>
                          <ul className="space-y-2">
                            {upgrade.checklist.map((x, i) => (
                              <li key={i} className="text-sm font-bold text-white/85 leading-relaxed flex gap-3">
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                                {x}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="bg-white/5 border border-white/10 rounded-[2rem] p-6">
                          <div className="flex items-center justify-between mb-3">
                            <div className="text-[10px] font-black uppercase tracking-widest text-indigo-300">
                              {language === 'LV' ? 'Rediģējams Prompt' : 'Editable Prompt'}
                            </div>
                            <button
                              onClick={() => setEditablePrompt(upgrade.prompt)}
                              className="text-[10px] font-bold text-white/50 hover:text-white/80 transition-colors"
                            >
                              {language === 'LV' ? 'Atiestatīt' : 'Reset'}
                            </button>
                          </div>
                          <textarea
                            value={editablePrompt}
                            onChange={(e) => setEditablePrompt(e.target.value)}
                            className="w-full text-xs text-white/90 leading-relaxed whitespace-pre-wrap font-mono bg-black/30 border border-white/15 rounded-2xl p-4 min-h-[200px] max-h-80 overflow-auto resize-y focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
                            placeholder={language === 'LV' ? 'Rediģējiet promptu pirms ģenerēšanas...' : 'Edit the prompt before generating...'}
                          />
                          <p className="text-[10px] text-white/40 mt-2">
                            {language === 'LV'
                              ? '✏️ Rediģējiet šo promptu, lai pielāgotu ģenerēšanas instrukcijas'
                              : '✏️ Edit this prompt to customize the generation instructions'}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {isDetecting && createPortal(
            <div className="fixed inset-0 z-[9999] bg-white/80 backdrop-blur-md flex flex-col items-center justify-center animate-in fade-in duration-300">
              <div className="relative">
                <div className="w-24 h-24 rounded-full border-4 border-slate-100 border-t-indigo-500 animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Sparkles className="w-8 h-8 text-indigo-500 animate-pulse" />
                </div>
              </div>
              <h3 className="mt-6 text-xl font-black text-slate-900 tracking-tight">
                {language === "LV" ? "Analizējam Kontekstu..." : "Detecting Context..."}
              </h3>
              <p className="text-slate-500 font-medium mt-2">
                {language === "LV" ? "Mākslīgais intelekts skenē vizuāļus" : "AI is scanning visual elements"}
              </p>
            </div>,
            document.body
          )}

          {/* Calibration Modal */}
          {showCalibration && (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center z-[100] p-4">
              <div className="bg-white rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden border border-white/20 animate-in zoom-in-95 fade-in duration-300">
                <div className="p-8">
                  <div className="flex items-center gap-4 mb-8">
                    <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center shrink-0">
                      <Target className="w-6 h-6 text-indigo-600" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-slate-900">Creative Calibration</h3>
                      <p className="text-sm text-slate-500 font-medium">Configure context for precise analysis</p>
                    </div>
                  </div>

                  {detection && (
                    <div className="bg-slate-50 rounded-2xl p-4 mb-6 border border-slate-100">
                      <div className="flex items-center gap-2 mb-2">
                        <Sparkles className="w-4 h-4 text-indigo-500" />
                        <span className="text-xs font-black uppercase tracking-widest text-slate-600">AI Detection</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5">Likely Language</p>
                          <p className="text-sm font-bold text-slate-700 capitalize">
                            {detection.detectedLanguage === "lv" ? "Latvian" :
                              detection.detectedLanguage === "en" ? "English" :
                                detection.detectedLanguage === "ru" ? "Russian" : "Unknown"}
                            <span className="text-[10px] text-slate-400 ml-1">({Math.round(detection.confidence * 100)}%)</span>
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase font-black text-slate-400 mb-0.5">Text Density</p>
                          <p className="text-sm font-bold text-slate-700 capitalize">{detection.textDensity}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3 ml-1">Target Language (Outcome)</label>
                      <div className="grid grid-cols-2 gap-2">
                        {["en", "lv", "ru", "mixed"].map((lang) => (
                          <button
                            key={lang}
                            onClick={() => setCalibration(c => ({ ...c, targetLanguage: lang as any }))}
                            className={`px-4 py-3 rounded-xl text-sm font-bold border transition-all ${calibration.targetLanguage === lang
                              ? "bg-slate-900 border-slate-900 text-white shadow-lg"
                              : "bg-white border-slate-100 text-slate-600 hover:border-slate-200"
                              }`}
                          >
                            {lang === "en" ? "English" : lang === "lv" ? "Latvian" : lang === "ru" ? "Russian" : "Mixed/Multi"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-3 ml-1">Target Market</label>
                      <div className="flex flex-wrap gap-2 mb-3">
                        {["Latvia", "Baltics", "Nordics", "EU", "Global", "Other"].map((m) => (
                          <button
                            key={m}
                            onClick={() => setCalibration(c => ({ ...c, market: m }))}
                            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${calibration.market === m || (m === "Other" && !["Latvia", "Baltics", "Nordics", "EU", "Global"].includes(calibration.market))
                              ? "bg-slate-900 border-slate-900 text-white shadow-md"
                              : "bg-white border-slate-100 text-slate-600 hover:border-slate-200"
                              }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>

                      {(calibration.market === "Other" || !["Latvia", "Baltics", "Nordics", "EU", "Global"].includes(calibration.market)) && (
                        <input
                          type="text"
                          value={calibration.market === "Other" ? "" : calibration.market}
                          placeholder="Enter custom market..."
                          onChange={(e) => setCalibration(c => ({ ...c, market: e.target.value }))}
                          className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all animate-in slide-in-from-top-2 duration-200"
                        />
                      )}
                    </div>

                    <div>
                      <label className="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2 ml-1">Campaign Goal</label>
                      <select
                        value={calibration.goal}
                        onChange={(e) => setCalibration(c => ({ ...c, goal: e.target.value }))}
                        className="w-full bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all appearance-none"
                      >
                        <option value="Awareness">Brand Awareness</option>
                        <option value="Consideration">Consideration / Traffic</option>
                        <option value="Conversion">High Intent Conversion</option>
                        <option value="Retention">Customer Retention</option>
                      </select>
                    </div>
                  </div>

                  <div className="mt-8">
                    <button
                      onClick={async () => {
                        setIsLocked(true);
                        setShowCalibration(false);
                        if (imageBase64 && mimeType) {
                          await runAnalysis(imageBase64, mimeType, calibration);
                        }
                      }}
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl p-4 font-black uppercase tracking-wider text-sm shadow-xl shadow-indigo-200 transition-all active:scale-[0.98] flex items-center justify-center gap-2"
                    >
                      Confirm & Start Analysis
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}


      {
        activeTab === 'upload' && (
          <UploadTab />
        )
      }

      {
        activeTab === 'gallery' && (
          <div className="text-center py-20">
            <h3 className="text-xl font-bold text-slate-400">Gallery View Coming Soon</h3>
          </div>
        )
      }

      {
        showMultiSize && imageBase64 && mimeType && (
          <MultiSizeGenerator
            sourceImage={multiSizeSource === 'original' ? imageBase64 : (upgradedImage || '')}
            sourceMimeType={mimeType}
            sourceLabel={multiSizeSource === 'original' ? 'Original Creative' : 'AI Upgraded Creative'}
            onClose={() => setShowMultiSize(false)}
            language={language === "LV" ? 'LV' : 'EN'}
            uid={profile?.uid || ''}
            workspaceId={profile?.activeWorkspaceId || profile?.defaultWorkspaceId || ''}
          />
        )
      }
    </div >
  );
};
