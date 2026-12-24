import { GoogleGenAI } from '@google/genai';
import { matchVegetableToCatalog } from '../src/utils/vegMatcher';

export interface OcrRequestPayload {
  imageBase64?: string;
  mimeType?: string;
  shopName?: string;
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

export interface OcrResult {
  detectedLanguage: 'ml' | 'en' | 'mixed';
  rawText: string;
  items: OcrExtractedItem[];
}

const VALID_CONFIDENCE = new Set(['high', 'medium', 'low']);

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

export async function runHandwritingOcr(
  payload: OcrRequestPayload
): Promise<{ status: number; body: OcrResult | { error: string } }> {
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

  const rawData = (payload.imageBase64 ?? '').trim();
  if (!rawData) {
    return { status: 400, body: { error: 'No image data was provided for OCR.' } };
  }

  let mimeType = payload.mimeType || 'image/jpeg';
  let base64 = rawData;
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/.exec(rawData);
  if (dataUrlMatch) {
    mimeType = dataUrlMatch[1];
    base64 = dataUrlMatch[2];
  }

  const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowedMime.includes(mimeType)) {
    mimeType = 'image/jpeg';
  }

  if (base64.length > 14_000_000) {
    return { status: 413, body: { error: 'Image is too large. Please upload a smaller photo.' } };
  }

  const catalog = Array.isArray(payload.knownVegetables)
    ? payload.knownVegetables.filter((v) => v && typeof v.name === 'string' && v.name.trim())
    : [];

  const vocabLines = catalog
    .slice(0, 80)
    .map((v) =>
      v.malayalamName
        ? `${v.name} (${v.malayalamName}) [${v.defaultUnit ?? 'KG'}]`
        : `${v.name} [${v.defaultUnit ?? 'KG'}]`
    )
    .join(', ');

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const systemInstruction = `You are a careful wholesale vegetable order OCR engine specializing in handwritten Malayalam (മലയാളം), English, and mixed Manglish/Malayalam order slips from camera, gallery, or WhatsApp.

CRITICAL NO-GUESSING RULE:
- NEVER invent, fabricate, or guess a quantity, unit, or vegetable name if it is illegible, smeared, crossed out, ambiguous, or missing.
- If a quantity is unclear or missing, return quantityText: "UNCLEAR" and set quantityUnclear: true.
- If a unit is unclear or not written, return unit: "UNCLEAR" and set unitUnclear: true.
- If a vegetable name is smeared, cut off, or unsure, return your best literal reading (or "") and set nameUnclear: true with confidence: "low".

Reading rules:
1. Transcribe EVERY visible order line (ignore crossed-out lines unless clearly replaced beside them).
2. Recognize Malayalam names and spelling variations (e.g., തക്കാളി/തകാളി = Tomato, സവാള/സവോള/ഉള്ളി = Red Onion, ചെറിയ ഉള്ളി/ചുവന്നുള്ളി = Shallots, ഉരുളക്കിഴങ്ങ്/കിഴങ്ങ് = Potato, പച്ചമുളക് = Green Chili, വെളുത്തുള്ളി = Garlic, ഇഞ്ചി = Ginger, കാരറ്റ് = Carrot, ബീൻസ് = Beans, കാബേജ്/മുട്ടക്കോസ് = Cabbage, കോളിഫ്ലവർ = Cauliflower, ബീറ്റ്റൂട്ട്/ബീട്രൂട്ട് = Beetroot, വെള്ളരിക്ക = Cucumber, വെണ്ടയ്ക്ക/വെണ്ട = Okra, വഴുതന/കത്തിരിക്ക = Brinjal, പാവയ്ക്ക/പാവക്ക = Bitter Gourd, പടവലങ്ങ = Snake Gourd, മുരിങ്ങക്കായ = Drumstick, കാപ്സിക്കം = Capsicum, നാരങ്ങ = Lemon, മല്ലിയില = Coriander, കറിവേപ്പില = Curry Leaves, പുതിനയില = Mint, ചീര = Spinach, മത്തങ്ങ = Pumpkin, കുമ്പളങ്ങ = Ash Gourd, ചേന = Elephant Yam, ചേമ്പ് = Taro Root, പയർ/അച്ചിങ്ങ = Long Beans, വാഴക്കായ/ഏത്തക്ക = Raw Banana) plus English/Manglish abbreviations ("Tom", "Pot", "Oni", "G.Chilli", "Cori", "Savala", "Vendakka", "Pavakka").
3. Unit mapping (ONLY "Box", "KG", "PCS", or "UNCLEAR"):
   - Box / bx / പെട്ടി / ബോക്സ് / crate / ctn / case -> "Box"
   - kg / k / kilo / കിലോ -> "KG"
   - grams (e.g., 500g, 250gm, 500 ഗ്രാം) -> convert to KG decimal in quantityText (500g = "0.5", unit = "KG")
   - pcs / pc / no / nos / എണ്ണം / പീസ് / കെട്ട് / bundle -> "PCS"
   - If NO unit is written and it is ambiguous, return unit: "UNCLEAR" and unitUnclear: true (do NOT guess!).
4. Preserve decimals and fractions clearly in quantityText (e.g., "0.5", "1.5", "2.25", "1 1/2", or "UNCLEAR").
5. Always populate originalText with the exact snippet written on that line so the user can double-check it against the photo.
6. Set reviewReason to a short note whenever nameUnclear, quantityUnclear, unitUnclear, or confidence !== "high".
7. If the photo contains no vegetable order list at all, return items: [].`;

  const userPrompt = `Read this handwritten/WhatsApp vegetable order image${
    payload.shopName ? ` for shop "${payload.shopName}"` : ''
  } and extract each line accurately.
${vocabLines ? `Existing FARMIO vegetable catalog (use exact matching English names when clearly the same vegetable): ${vocabLines}` : ''}
Do NOT guess unclear quantities, units, or vegetable names — return "UNCLEAR" and set the unclear flag for manual correction.`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: systemInstruction,
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: base64,
        },
        {
          type: 'text',
          text: userPrompt,
        },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedLanguage: {
              type: 'string',
              enum: ['ml', 'en', 'mixed'],
            },
            rawText: {
              type: 'string',
              description: 'Exact line-by-line transcription as visible on the image.',
            },
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  vegetable: {
                    type: 'string',
                    description: 'English vegetable name or "" if illegible.',
                  },
                  malayalamName: {
                    type: 'string',
                    description: 'Malayalam name if written or known.',
                  },
                  quantityText: {
                    type: 'string',
                    description: 'Exact positive number/fraction string (e.g. "2", "0.5", "1 1/2"), or "UNCLEAR".',
                  },
                  unit: {
                    type: 'string',
                    enum: ['Box', 'KG', 'PCS', 'UNCLEAR'],
                    description: 'Box, KG, PCS, or UNCLEAR if missing/ambiguous.',
                  },
                  confidence: {
                    type: 'string',
                    enum: ['high', 'medium', 'low'],
                  },
                  nameUnclear: { type: 'boolean' },
                  quantityUnclear: { type: 'boolean' },
                  unitUnclear: { type: 'boolean' },
                  reviewReason: {
                    type: 'string',
                    description: 'Short explanation if anything is unclear or uncertain.',
                  },
                  originalText: {
                    type: 'string',
                    description: 'Exact handwritten snippet from that line.',
                  },
                },
                required: ['vegetable', 'quantityText', 'unit', 'confidence'],
              },
            },
          },
          required: ['detectedLanguage', 'rawText', 'items'],
        },
      },
    });

    const text = interaction.output_text?.trim();
    if (!text) {
      return {
        status: 502,
        body: { error: 'OCR returned an empty response. Please try a clearer photo.' },
      };
    }

    const parsed = JSON.parse(text) as {
      detectedLanguage?: string;
      rawText?: string;
      items?: Array<Record<string, unknown>>;
    };

    const normalizedItems: OcrExtractedItem[] = Array.isArray(parsed.items)
      ? parsed.items.map((raw): OcrExtractedItem => {
          const extractedVeg = String(raw?.vegetable ?? '').trim();
          const extractedMl = raw?.malayalamName ? String(raw.malayalamName).trim() : undefined;
          const originalText = raw?.originalText ? String(raw.originalText).trim() : undefined;

          // Match against the user's real FARMIO vegetable list
          const match = matchVegetableToCatalog(
            extractedVeg || originalText || '',
            extractedMl,
            catalog
          );

          const finalVeg = match.matched ? match.matched.name : extractedVeg;
          const finalMl = match.matched?.malayalamName || extractedMl;

          const quantity = parseHandwrittenQuantity(raw?.quantityText ?? raw?.quantity);
          const unit = normalizeUnitToken(raw?.unit);

          const rawConf = String(raw?.confidence ?? 'medium');
          let confidence: 'high' | 'medium' | 'low' = VALID_CONFIDENCE.has(rawConf)
            ? (rawConf as 'high' | 'medium' | 'low')
            : 'medium';

          const nameUnclear = Boolean(raw?.nameUnclear) || !finalVeg;
          const quantityUnclear = Boolean(raw?.quantityUnclear) || quantity === null;
          const unitUnclear = Boolean(raw?.unitUnclear) || unit === null;

          if (nameUnclear || quantityUnclear) {
            confidence = 'low';
          } else if (unitUnclear && confidence === 'high') {
            confidence = 'medium';
          }

          const reasons: string[] = [];
          if (typeof raw?.reviewReason === 'string' && raw.reviewReason.trim()) {
            reasons.push(raw.reviewReason.trim());
          }
          if (nameUnclear && !reasons.some((r) => /name|veg|spell/i.test(r))) {
            reasons.push('Vegetable name unclear');
          }
          if (quantityUnclear && !reasons.some((r) => /qty|quant/i.test(r))) {
            reasons.push('Quantity unclear — enter manually');
          }
          if (unitUnclear && !reasons.some((r) => /unit/i.test(r))) {
            reasons.push('Unit missing — select Box, KG, or PCS');
          }
          if (!match.matched && finalVeg && !reasons.some((r) => /catalog|match/i.test(r))) {
            reasons.push('Not in FARMIO catalog yet — verify spelling');
          }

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
        })
      : [];

    const detectedLanguage =
      parsed.detectedLanguage === 'ml' ||
      parsed.detectedLanguage === 'en' ||
      parsed.detectedLanguage === 'mixed'
        ? parsed.detectedLanguage
        : 'mixed';

    return {
      status: 200,
      body: {
        detectedLanguage,
        rawText: typeof parsed.rawText === 'string' ? parsed.rawText : '',
        items: normalizedItems,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'OCR request failed.';
    if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
      return {
        status: 403,
        body: {
          error: 'Gemini API key is invalid or unauthorized. Please check Settings > Secrets.',
        },
      };
    }
    if (/429|RESOURCE_EXHAUSTED/i.test(message)) {
      return {
        status: 429,
        body: {
          error: 'OCR quota reached temporarily. Please wait a moment and try again.',
        },
      };
    }
    return {
      status: 502,
      body: {
        error: `Handwriting OCR error: ${message}`,
      },
    };
  }
}
