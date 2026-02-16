import { CreativeAuditResult } from "../../types";

// ==========================================
// CONFIGURATION & CONSTANTS
// ==========================================

const CONFIG = {
  FUNCTIONS_BASE: import.meta.env.VITE_FUNCTIONS_BASE ?? "https://us-central1-gen-lang-client-0164773555.cloudfunctions.net",
  TIMEOUTS: {
    API_REQUEST: 180000,    // 180s (3m) for Smart Hybrid flow
    IMAGE_COMPRESSION: 10000, // 10s for compression
  },
  IMAGE_COMPRESSION: {
    MAX_SIZE_BYTES: 2 * 1024 * 1024, // 2MB
    MAX_DIMENSION: 1024,
    JPEG_QUALITY: 0.8,
  },
  RETRY: {
    MAX_RETRIES: 3,
    INITIAL_DELAY_MS: 1000,
    BACKOFF_FACTOR: 2,
  }
} as const;

// ==========================================
// TYPES
// ==========================================

export type UpgradeBrief = {
  market: string;
  goal: string;
  targetLanguage?: string;
};

export type GenerateBannerPayload = {
  uid: string;
  workspaceId: string;
  imageBase64: string;
  mimeType: string;
  prompt: string;
  auditResult?: CreativeAuditResult; // Strongly typed
  upgradeBrief?: UpgradeBrief;
};

export type ImageDNA = {
  brand?: { name?: string; logo_description?: string; logo_position?: string };
  products?: Array<{ name?: string; type?: string; color?: string; size?: string }>;
  colors?: { primary?: string; secondary?: string; background?: string; text_colors?: string[] };
  text_content?: { headline?: string; subheadline?: string; body?: string; language?: string };
  layout?: { structure?: string; visual_hierarchy?: string };
  style?: { aesthetic?: string; mood?: string };
};

export type QualityCheck = {
  score: number;
  brand_match: boolean;
  product_match: boolean;
  unwanted_elements: boolean;
  issues: string[];
  verdict: 'good' | 'acceptable' | 'poor' | 'unknown';
};

export type Recommendations = {
  headline?: { current?: string; suggested?: string; reason?: string };
  cta?: { add?: boolean; text?: string; color?: string; position?: string };
  layout_changes?: string[];
  quick_wins?: string[];
};

export type GenerateBannerResponse = {
  upgradedImageBase64: string | null; // Nullable if generation failed but we have recs
  generatedPrompt?: string;
  generationError?: string | null;

  qualityCheck?: QualityCheck;
  qualityWarning?: string | null;
  recommendations?: Recommendations;
  originalImageDNA?: ImageDNA;

  memoriesUsed?: any[];
};

// ==========================================
// CUSTOM ERRORS
// ==========================================

export class BannerGenerationError extends Error {
  constructor(message: string, public originalError?: unknown) {
    super(message);
    this.name = 'BannerGenerationError';
  }
}

export class ImageCompressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImageCompressionError';
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

// ==========================================
// UTILITIES
// ==========================================

/**
 * Compresses an image client-side to ensure it fits payload limits.
 * Has timeout and error handling.
 */
async function compressImage(base64: string, type: string): Promise<{ data: string; mime: string }> {
  // Pass-through if already small enough
  if (base64.length < CONFIG.IMAGE_COMPRESSION.MAX_SIZE_BYTES) {
    return { data: base64, mime: type };
  }

  return new Promise((resolve, reject) => {
    // Safety timeout
    const timeout = setTimeout(() => {
      reject(new ImageCompressionError('Image compression timed out (>10s)'));
    }, CONFIG.TIMEOUTS.IMAGE_COMPRESSION);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = `data:${type};base64,${base64}`;

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const canvas = document.createElement('canvas');
        const MAX_SIZE = CONFIG.IMAGE_COMPRESSION.MAX_DIMENSION;
        let w = img.width;
        let h = img.height;

        // Resize logic (maintain aspect ratio)
        if (w > MAX_SIZE || h > MAX_SIZE) {
          if (w > h) {
            h = Math.round((h * MAX_SIZE) / w);
            w = MAX_SIZE;
          } else {
            w = Math.round((w * MAX_SIZE) / h);
            h = MAX_SIZE;
          }
        }

        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          // Fallback to original if context fails (rare)
          resolve({ data: base64, mime: type });
          return;
        }

        // Fill white background (transparency safety)
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        const newDataUrl = canvas.toDataURL('image/jpeg', CONFIG.IMAGE_COMPRESSION.JPEG_QUALITY);
        resolve({
          data: newDataUrl.split(',')[1],
          mime: 'image/jpeg'
        });
      } catch (err) {
        reject(new ImageCompressionError(`Compression logic failed: ${err instanceof Error ? err.message : String(err)}`));
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      reject(new ImageCompressionError('Failed to load image for compression'));
    };
  });
}

/**
 * Retries a fetch operation with exponential backoff
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  attempt = 1
): Promise<Response> {
  try {
    const res = await fetch(url, options);

    // If successful or client error (4xx), return immediately (don't retry 4xx except 429)
    if (res.ok || (res.status < 500 && res.status !== 429)) {
      return res;
    }

    // Throw to trigger retry for 5xx or 429
    throw new Error(`HTTP Error: ${res.status} ${res.statusText}`);
  } catch (err) {
    if (attempt >= CONFIG.RETRY.MAX_RETRIES) {
      throw err;
    }

    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    if (isAbort) throw err; // Don't retry timeouts/aborts

    // Exponential Backoff
    const delay = CONFIG.RETRY.INITIAL_DELAY_MS * Math.pow(CONFIG.RETRY.BACKOFF_FACTOR, attempt - 1);
    console.warn(`[BannerService] Attempt ${attempt} failed. Retrying in ${delay}ms...`, err);

    await new Promise(r => setTimeout(r, delay));
    return fetchWithRetry(url, options, attempt + 1);
  }
}

// ==========================================
// MAIN SERVICE FUNCTION
// ==========================================

export async function generateUpgradedBanner(
  payload: GenerateBannerPayload
): Promise<GenerateBannerResponse> {
  // 1. Input Validation
  if (!payload.imageBase64) throw new ValidationError("Missing image data");
  if (!payload.mimeType) throw new ValidationError("Missing mime type");
  if (!payload.uid || !payload.workspaceId) throw new ValidationError("Missing user/workspace context");

  // 2. Client-side Compression (with cleanup/safety)
  const { data: compressedBase64, mime: compressedMime } = await compressImage(
    payload.imageBase64,
    payload.mimeType
  );

  // 3. API Call with Timeout & Retry
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), CONFIG.TIMEOUTS.API_REQUEST);

  try {
    const res = await fetchWithRetry(`${CONFIG.FUNCTIONS_BASE}/generateUpgradedBanner`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        imageBase64: compressedBase64,
        mimeType: compressedMime,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new BannerGenerationError(`API Error: ${res.status} ${txt}`);
    }

    const data = await res.json();

    // 4. Response Validation
    // We allow null upgradedImageBase64 if generation failed but we got recommendations
    if (!data.upgradedImageBase64 && !data.recommendations) {
      throw new BannerGenerationError("Invalid API response: Missing upgradedImageBase64 and recommendations");
    }

    return data as GenerateBannerResponse;

  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new BannerGenerationError("Request timed out (server took >60s)");
    }
    throw err instanceof BannerGenerationError ? err : new BannerGenerationError("Unknown error during banner generation", err);
  } finally {
    clearTimeout(timeoutId);
  }
}

export type GenerateSizePayload = {
  uid: string;
  workspaceId: string;
  imageBase64: string;
  mimeType: string;
  targetWidth: number;
  targetHeight: number;
  ratio: string;
};

export type GenerateSizeResponse = {
  imageBase64: string;
  width: number;
  height: number;
  ratio: string;
};

export async function generateBannerSize(
  payload: GenerateSizePayload
): Promise<GenerateSizeResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout

  try {
    const res = await fetch(`${CONFIG.FUNCTIONS_BASE}/generateBannerSize`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`API Error: ${res.status} ${txt}`);
    }

    return await res.json();
  } finally {
    clearTimeout(timeoutId);
  }
}
