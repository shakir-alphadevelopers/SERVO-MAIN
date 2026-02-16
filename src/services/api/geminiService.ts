// src/services/geminiService.ts
// Frontend-safe service layer.
// IMPORTANT: Do NOT call Gemini directly from the browser (API keys will leak).
// All AI requests must go through Firebase Functions HTTP endpoints.

import type {
  AnalysisLanguage,
  CreativeAuditResult,
  Dataset,
  AnalysisResult,
  SimulationInputs,
  SimulationResult,
  GeneratedCampaign,
  GenerationConfig,
  GroundingSource,
} from '@/types';
import { exportToCSV } from '@/utils/csvHelper';
import { runAiQuery } from "./aiRunner";

// Small helper: ensure we NEVER accidentally send a DataURL to backend.
// Backend expects clean base64 string (no "data:image/...;base64,").
function cleanBase64(b64: string): string {
  const s = String(b64 || "");
  const idx = s.indexOf(",");
  return idx >= 0 ? s.slice(idx + 1) : s;
}

// ----------------------------------------------------------------------------
// 1) Creative audit (IMAGE analysis)
// ----------------------------------------------------------------------------
export async function analyzeAdCreative(
  uid: string,
  workspaceId: string,
  imageBase64: string,
  mimeType: string,
  context: {
    product: string;
    audience: string;
    offer: string;
    targetLanguage?: string;
    market?: string;
    goal?: string;
    calibration?: {
      targetLanguage: string;
      market: string;
      goal: string;
      approved: boolean;
    };
  },
  language: AnalysisLanguage
): Promise<CreativeAuditResult> {
  return runAiQuery<CreativeAuditResult>("/geminiAnalyzeImage", {
    uid,
    workspaceId,
    imageBase64: cleanBase64(imageBase64),
    mimeType,
    ...context,
    language,
    model: "gemini-2.0-flash", // Using 2.0 Flash for image analysis
  });
}

// ----------------------------------------------------------------------------
// 2) Dataset analysis (Wired to /geminiAnalyzeCsv)
// ----------------------------------------------------------------------------
export const analyzeDataset = async (
  uid: string,
  workspaceId: string,
  dataset: Dataset,
  language: AnalysisLanguage
): Promise<AnalysisResult> => {
  // Convert the main dataset file to CSV text to send to the CSV analysis endpoint.
  // We prefer 'DAILY' or take the first available file.
  const mainFile = dataset.files.find((f) => f.type === "DAILY") || dataset.files[0];

  if (!mainFile || !mainFile.data || mainFile.data.length === 0) {
    throw new Error("Dataset is empty or invalid.");
  }

  // Increased limit to 5000 rows as requested.
  // Gemini 3 Flash has a ~1M token window, so 5000 rows is well within limits.
  const cappedData = mainFile.data.slice(0, 5000);
  const csvText = exportToCSV(cappedData);

  return runAiQuery<AnalysisResult>("/geminiAnalyzeCsv", {
    uid,
    workspaceId,
    csvText,
    analysisType: dataset.source === "META" ? "META_API" : "GENERIC_CSV",
    language,
    model: "gemini-3-flash-preview", // Flash is required for large context/high row counts
  });
};

// ----------------------------------------------------------------------------
// 3) Q&A assistant
// ----------------------------------------------------------------------------
export const askAdPilot = async (
  uid: string,
  workspaceId: string,
  dataset: Dataset,
  question: string,
  currencyCode: string,
  language: AnalysisLanguage,
  deepThinking: boolean
): Promise<{ text: string; sources: GroundingSource[] }> => {
  return runAiQuery<{ text: string; sources: GroundingSource[] }>("/geminiAnalyze", {
    uid,
    workspaceId,
    task: "askAdPilot",
    dataset,
    question,
    currencyCode,
    language,
    deepThinking,
    model: "gemini-3-pro-preview", // Pro is better for reasoning/chat
  });
};

// ----------------------------------------------------------------------------
// 4) Simulation
// ----------------------------------------------------------------------------
export const runAiSimulation = async (
  uid: string,
  workspaceId: string,
  inputs: SimulationInputs,
  language: AnalysisLanguage
): Promise<SimulationResult> => {
  return runAiQuery<SimulationResult>("/geminiAnalyze", {
    uid,
    workspaceId,
    task: "runAiSimulation",
    inputs,
    language,
    model: "gemini-3-pro-preview",
  });
};

// ----------------------------------------------------------------------------
// 5) Campaign generator
// ----------------------------------------------------------------------------
export const generateCampaignStructure = async (
  uid: string,
  workspaceId: string,
  inputs: { product: string; goal: string; audience: string; tone: string },
  language: AnalysisLanguage
): Promise<GeneratedCampaign> => {
  return runAiQuery<GeneratedCampaign>("/geminiAnalyze", {
    uid,
    workspaceId,
    task: "generateCampaignStructure",
    inputs,
    language,
    model: "gemini-3-pro-preview",
  });
};

// ----------------------------------------------------------------------------
// 6) Marketing image generation
// ----------------------------------------------------------------------------
export const generateMarketingImage = async (args: {
  uid: string;
  workspaceId: string;
  prompt: string;
  language: AnalysisLanguage;
  aspectRatio?: string;
}): Promise<{ imageDataUrl: string }> => {
  const { uid, workspaceId, ...rest } = args;
  return runAiQuery<{ imageDataUrl: string }>("/geminiAnalyze", {
    uid,
    workspaceId,
    task: "generateMarketingImage",
    ...rest,
    model: "gemini-2.5-flash-image",
  });
};

// ----------------------------------------------------------------------------
// 7) Marketing video generation
// ----------------------------------------------------------------------------
export const generateMarketingVideo = async (
  uid: string,
  workspaceId: string,
  prompt: string,
  config: GenerationConfig,
  baseImage?: string
): Promise<{ videoUrl?: string; videoBase64?: string }> => {
  return runAiQuery<{ videoUrl?: string; videoBase64?: string }>("/geminiAnalyze", {
    uid,
    workspaceId,
    task: "generateMarketingVideo",
    prompt,
    config,
    baseImage,
    model: "veo-3.1-fast-generate-preview",
  });
};

// ----------------------------------------------------------------------------
// 8) Image edit / upgrade
// ----------------------------------------------------------------------------
export const editMarketingImage = async (args: {
  uid: string;
  workspaceId: string;
  imageBase64: string; // WITHOUT data:... prefix
  mimeType: string;
  prompt: string;
  language: AnalysisLanguage;
}): Promise<{ imageDataUrl: string }> => {
  // Uses your backend:
  //   POST /generateUpgradedBanner
  // which returns: { upgradedImageBase64: "data:image/...;base64,..." }
  const r = await runAiQuery<{ upgradedImageBase64: string }>("/generateUpgradedBanner", {
    uid: args.uid,
    workspaceId: args.workspaceId,
    imageBase64: cleanBase64(args.imageBase64),
    mimeType: args.mimeType,
    prompt: args.prompt,
    language: args.language,
    model: "gemini-2.5-flash-image",
  });

  return { imageDataUrl: r.upgradedImageBase64 };
};

export async function detectCreativeContext(
  uid: string,
  workspaceId: string,
  imageBase64: string,
  mimeType: string
): Promise<{
  detectedLanguage: "lv" | "en" | "ru" | "unknown";
  confidence: number;
  textPresent: boolean;
  textDensity: "low" | "medium" | "high";
  notes: string;
}> {
  return runAiQuery<any>("/detectCreativeContext", {
    uid,
    workspaceId,
    imageBase64: cleanBase64(imageBase64),
    mimeType,
  });
}
