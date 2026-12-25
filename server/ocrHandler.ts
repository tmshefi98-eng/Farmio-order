import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { matchVegetableToCatalog } from '../src/utils/vegMatcher.ts';

export interface OcrRequestPayload {
  imageBase64?: string;
  mimeType?: string;
  shopName?: string;
  imageHash?: string;
  knownVegetables?: Array<{
    id?: string;
    name: string;
    malayalamName?: string;
    defaultUnit?: string;
  }>;
}

export interface OcrExtractedItem {
  vegetable: string;
  malayalamName?: string;
  quantity: number | null;
  unit: 'Box' | 'KG' | 'PCS' | null;
  confidence: 'high' | 'medium' | 'low';
  originalText?: string;
  matchedFromCatalog: boolean;
  matchType: 'exact' | 'alias' | 'fuzzy' | 'none';
  nameUnclear: boolean;
  quantityUnclear: boolean;
  unitUnclear: boolean;
  needsReview: boolean;
  reviewReason?: string;
}

export interface OcrMetrics {
  model: string;
  aiMs: number;
  serverMs: number;
  imageBytes: number;
  cached: boolean;
  deduplicated: boolean;
}

export interface OcrResult {
  detectedLanguage: 'ml' | 'en' | 'mixed';
  rawText: string;
  items: OcrExtractedItem[];
  metrics: OcrMetrics;
}

const OCR_MODEL = 'gemini-3.5-flash-lite';
const AI_TIMEOUT_MS = 20_000;
const CACHE_TTL_MS = 30 * 60_000;
const CACHE_MAX_ENTRIES = 40;

const COMPACT_SYSTEM_INSTRUCTION = `Extract every vegetable order line from handwritten Malayalam, English, or Manglish slips.
Never guess unclear fields: use "" for illegible name, "UNCLEAR" for unclear qty, "UNCLEAR" for missing/ambiguous unit.
Units: Box (box/bx/crate/പെട്ടി/ബോക്സ്), KG (kg/kilo/കിലോ; convert grams e.g. 500g->"0.5" KG), PCS (pcs/no/bundle/എണ്ണം/പീസ്/കെട്ട്), or UNCLEAR.
Ignore crossed-out lines. Return English name in n (or original if unsure), Malayalam in m if present, qty string in q, unit in u, exact snippet in r, confidence c (0=high,1=med,2=low).`;

const COMPACT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    l: { type: 'string', enum: ['ml', 'en', 'mixed'] },
    i: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          n: { type: 'string' },
          m: { type: 'string' },
          q: { type: 'string' },
          u: { type: 'string', enum: ['Box', 'KG', 'PCS', 'UNCLEAR'] },
          r: { type: 'string' },
          c: { type: 'integer' },
        },
        required: ['n', 'q', 'u', 'c'],
      },
    },
  },
  required: ['l', 'i'],
};

interface CompactRawExtraction {
  detectedLanguage: 'ml' | 'en' | 'mixed';
  rawItems: Array<{
    n: string;
    m?: string;
    q: string;
    u: string;
    r?: string;
    c: number;
  }>;
  aiMs: number;
  model: string;
}

interface CacheEntry {
  extraction: CompactRawExtraction;
  expiresAt: number;
}

// Reuse a single SDK client instance so TLS/HTTP keep-alive connections stay warm.
let cachedApiKey = '';
let cachedClient: GoogleGenAI | null = null;

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: AI_TIMEOUT_MS,
      },
    });
  }
  return cachedClient;
}

const ocrCache = new Map<string, CacheEntry>();
const inFlightRequests = new Map<string, Promise<CompactRawExtraction>>();

function getCachedExtraction(hash: string): CompactRawExtraction | null {
  const entry = ocrCache.get(hash);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    ocrCache.delete(hash);
    return null;
  }
  // Refresh LRU recency
  ocrCache.delete(hash);
  ocrCache.set(hash, entry);
  return entry.extraction;
}

function setCachedExtraction(hash: string, extraction: CompactRawExtraction): void {
  if (ocrCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = ocrCache.keys().next().value;
    if (oldestKey) ocrCache.delete(oldestKey);
  }
  ocrCache.set(hash, { extraction, expiresAt: Date.now() + CACHE_TTL_MS });
}

function normalizeUnitToken(raw: unknown): 'Box' | 'KG' | 'PCS' | null {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toLowerCase();
  if (!s || s === 'null' || s === 'unknown' || s === 'unclear') return null;

  if (/^(box|boxes|bx|bxs|crate|crates|ctn|carton|case|പെട്ടി|ബോക്സ്|ബോക്‌സ്)$/.test(s)) {
    return 'Box';
  }
  if (/^(kg|kgs|k|kilo|kilos|kilogram|kilograms|കിലോ|കിലോഗ്രാം|കി\.?ഗ്രാം?)$/.test(s)) {
    return 'KG';
  }
  if (/^(pc|pcs|piece|pieces|no|nos|num|number|bundle|bunch|packet|pkt|എണ്ണം|പീസ്|കെട്ട്)$/.test(s)) {
    return 'PCS';
  }
  return null;
}

function parseHandwrittenQuantity(raw: unknown): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Number(raw.toFixed(2)) : null;
  }
  const s = String(raw ?? '')
    .trim()
    .replace(/½/g, ' 1/2')
    .replace(/¼/g, ' 1/4')
    .replace(/¾/g, ' 3/4')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s || /^(unclear|unknown|null|\?|-+)$/i.test(s)) return null;

  // Mixed fraction e.g. "1 1/2"
  const mixed = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (mixed) {
    const whole = Number(mixed[1]);
    const num = Number(mixed[2]);
    const den = Number(mixed[3]);
    if (den > 0) {
      const val = whole + num / den;
      return val > 0 ? Number(val.toFixed(2)) : null;
    }
  }

  // Simple fraction e.g. "1/2"
  const frac = /^(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (frac) {
    const num = Number(frac[1]);
    const den = Number(frac[2]);
    if (den > 0) {
      const val = num / den;
      return val > 0 ? Number(val.toFixed(2)) : null;
    }
  }

  const parsed = Number(s);
  return Number.isFinite(parsed) && parsed > 0 ? Number(parsed.toFixed(2)) : null;
}

function mapConfidence(code: number): 'high' | 'medium' | 'low' {
  if (code <= 0) return 'high';
  if (code === 1) return 'medium';
  return 'low';
}

function buildResultFromExtraction(
  extraction: CompactRawExtraction,
  catalog: Array<{ id?: string; name: string; malayalamName?: string; defaultUnit?: string }>,
  metrics: OcrMetrics
): OcrResult {
  const rawSnippets: string[] = [];
  const items: OcrExtractedItem[] = extraction.rawItems.map((raw): OcrExtractedItem => {
    const extractedVeg = raw.n.trim();
    const extractedMl = raw.m?.trim() || undefined;
    const originalText = raw.r?.trim() || undefined;
    if (originalText) rawSnippets.push(originalText);

    // Match against the user's real FARMIO vegetable catalog locally (<1 ms)
    const match = matchVegetableToCatalog(
      extractedVeg || originalText || '',
      extractedMl,
      catalog
    );

    const finalVeg = match.matched ? match.matched.name : extractedVeg;
    const finalMl = match.matched?.malayalamName || extractedMl;

    const quantity = parseHandwrittenQuantity(raw.q);
    const unit = normalizeUnitToken(raw.u);

    let confidence = mapConfidence(raw.c);
    const nameUnclear = !finalVeg;
    const quantityUnclear = quantity === null;
    const unitUnclear = unit === null;

    if (nameUnclear || quantityUnclear) {
      confidence = 'low';
    } else if (unitUnclear && confidence === 'high') {
      confidence = 'medium';
    }

    const reasons: string[] = [];
    if (nameUnclear) reasons.push('Vegetable name unclear');
    if (quantityUnclear) reasons.push('Quantity unclear — enter manually');
    if (unitUnclear) reasons.push('Unit missing — select Box, KG, or PCS');
    if (!match.matched && finalVeg) reasons.push('Not in FARMIO catalog yet — verify spelling');

    const needsReview =
      nameUnclear ||
      quantityUnclear ||
      unitUnclear ||
      confidence === 'low' ||
      match.matchType === 'fuzzy';

    return {
      vegetable: finalVeg,
      malayalamName: finalMl,
      quantity,
      unit,
      confidence,
      originalText,
      matchedFromCatalog: Boolean(match.matched),
      matchType: match.matchType,
      nameUnclear,
      quantityUnclear,
      unitUnclear,
      needsReview,
      reviewReason: reasons.length > 0 ? reasons.join(' · ') : undefined,
    };
  });

  return {
    detectedLanguage: extraction.detectedLanguage,
    rawText: rawSnippets.join('\n'),
    items,
    metrics,
  };
}

class OcrTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OcrTimeoutError';
  }
}

async function callGeminiVision(
  apiKey: string,
  mimeType: string,
  base64: string
): Promise<CompactRawExtraction> {
  const ai = getGeminiClient(apiKey);
  const tAiStart = performance.now();

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new OcrTimeoutError('OCR timed out after 20 seconds. Try a closer or clearer photo.'));
    }, AI_TIMEOUT_MS);
  });

  try {
    const interaction = await Promise.race([
      ai.interactions.create({
        model: OCR_MODEL,
        system_instruction: COMPACT_SYSTEM_INSTRUCTION,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64,
          },
          {
            type: 'text',
            text: 'Extract order lines.',
          },
        ],
        store: false,
        generation_config: {
          thinking_level: 'minimal',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: COMPACT_RESPONSE_SCHEMA,
        },
      }),
      timeoutPromise,
    ]);

    const aiMs = Math.round(performance.now() - tAiStart);
    const text = interaction.output_text?.trim();
    if (!text) {
      throw new Error('EMPTY_OCR_RESPONSE');
    }

    const parsed = JSON.parse(text) as {
      l?: string;
      i?: Array<Record<string, unknown>>;
    };

    const detectedLanguage: 'ml' | 'en' | 'mixed' =
      parsed.l === 'ml' || parsed.l === 'en' || parsed.l === 'mixed' ? parsed.l : 'mixed';

    const rawItems = Array.isArray(parsed.i)
      ? parsed.i.map((entry) => ({
          n: String(entry?.n ?? '').trim(),
          m: typeof entry?.m === 'string' && entry.m.trim() ? entry.m.trim() : undefined,
          q: String(entry?.q ?? 'UNCLEAR').trim(),
          u: String(entry?.u ?? 'UNCLEAR').trim(),
          r: typeof entry?.r === 'string' && entry.r.trim() ? entry.r.trim() : undefined,
          c: typeof entry?.c === 'number' && Number.isFinite(entry.c) ? entry.c : 1,
        }))
      : [];

    return {
      detectedLanguage,
      rawItems,
      aiMs,
      model: OCR_MODEL,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function runHandwritingOcr(
  payload: OcrRequestPayload
): Promise<{ status: number; body: OcrResult | { error: string } }> {
  const tServerStart = performance.now();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      status: 503,
      body: {
        error:
          'Handwriting OCR requires GEMINI_API_KEY to be configured on the server (Settings > Secrets). You can still attach photos and enter items manually.',
      },
    };
  }

  if (!payload || typeof payload !== 'object' || typeof payload.imageBase64 !== 'string') {
    return { status: 400, body: { error: 'No image data was provided for OCR.' } };
  }

  const rawData = payload.imageBase64.trim();
  if (!rawData) {
    return { status: 400, body: { error: 'No image data was provided for OCR.' } };
  }

  let mimeType =
    typeof payload.mimeType === 'string' && payload.mimeType.trim()
      ? payload.mimeType.trim().toLowerCase()
      : 'image/jpeg';
  let base64 = rawData;
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/s.exec(rawData);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1].trim().toLowerCase();
    base64 = dataUrlMatch[2].trim();
  }

  const allowedMime = [
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
  ];
  if (!allowedMime.includes(mimeType)) {
    return {
      status: 400,
      body: {
        error: 'Unsupported image format. Please upload a JPEG, PNG, WebP, or GIF image.',
      },
    };
  }

  if (!base64 || base64.length > 14_000_000) {
    return {
      status: base64 ? 413 : 400,
      body: {
        error: base64
          ? 'Image is too large. Please upload a smaller photo.'
          : 'No image data was provided for OCR.',
      },
    };
  }

  const catalog = Array.isArray(payload.knownVegetables)
    ? payload.knownVegetables
        .filter((v) => v && typeof v.name === 'string' && v.name.trim())
        .slice(0, 120)
        .map((v) => ({
          id: typeof v.id === 'string' ? v.id.slice(0, 64) : undefined,
          name: v.name.trim().slice(0, 80),
          malayalamName:
            typeof v.malayalamName === 'string' && v.malayalamName.trim()
              ? v.malayalamName.trim().slice(0, 80)
              : undefined,
          defaultUnit:
            typeof v.defaultUnit === 'string' ? v.defaultUnit.trim().slice(0, 10) : undefined,
        }))
    : [];

  const imageBytes = Math.floor((base64.length * 3) / 4);
  const imageHash = crypto.createHash('sha256').update(base64).digest('hex');

  // 1. Serve cached result instantly if the exact same image was already scanned.
  const cached = getCachedExtraction(imageHash);
  if (cached) {
    const serverMs = Math.round(performance.now() - tServerStart);
    return {
      status: 200,
      body: buildResultFromExtraction(cached, catalog, {
        model: cached.model,
        aiMs: 0,
        serverMs,
        imageBytes,
        cached: true,
        deduplicated: false,
      }),
    };
  }

  // 2. Coalesce identical concurrent requests so Gemini is never called twice for the same image.
  const existingInFlight = inFlightRequests.get(imageHash);
  if (existingInFlight) {
    try {
      const extraction = await existingInFlight;
      const serverMs = Math.round(performance.now() - tServerStart);
      return {
        status: 200,
        body: buildResultFromExtraction(extraction, catalog, {
          model: extraction.model,
          aiMs: extraction.aiMs,
          serverMs,
          imageBytes,
          cached: false,
          deduplicated: true,
        }),
      };
    } catch (err) {
      return mapOcrError(err);
    }
  }

  const workPromise = callGeminiVision(apiKey, mimeType, base64);
  inFlightRequests.set(imageHash, workPromise);

  try {
    const extraction = await workPromise;
    setCachedExtraction(imageHash, extraction);
    const serverMs = Math.round(performance.now() - tServerStart);
    return {
      status: 200,
      body: buildResultFromExtraction(extraction, catalog, {
        model: extraction.model,
        aiMs: extraction.aiMs,
        serverMs,
        imageBytes,
        cached: false,
        deduplicated: false,
      }),
    };
  } catch (err) {
    return mapOcrError(err);
  } finally {
    inFlightRequests.delete(imageHash);
  }
}

function mapOcrError(err: unknown): { status: number; body: { error: string } } {
  if (err instanceof OcrTimeoutError) {
    return {
      status: 504,
      body: { error: err.message },
    };
  }
  const message = err instanceof Error ? err.message : 'OCR request failed.';
  if (message === 'EMPTY_OCR_RESPONSE') {
    return {
      status: 502,
      body: { error: 'OCR returned an empty response. Please try a clearer photo.' },
    };
  }
  if (/abort|timeout|timed out/i.test(message)) {
    return {
      status: 504,
      body: { error: 'OCR request timed out. Check your internet signal and try again.' },
    };
  }
  if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
    return {
      status: 403,
      body: {
        error: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
      },
    };
  }
  if (/429|RESOURCE_EXHAUSTED|rate limit/i.test(message)) {
    return {
      status: 429,
      body: {
        error: 'OCR rate limit reached temporarily. Please wait a minute and try again.',
      },
    };
  }
  return {
    status: 502,
    body: {
      error:
        'Handwriting OCR failed temporarily. Please retry with a clearer photo or enter items manually.',
    },
  };
}

