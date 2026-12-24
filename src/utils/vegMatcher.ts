import { VegetableItem } from '../types/farmio';

/**
 * Built-in alias groups covering English abbreviations, common typos,
 * Manglish transliterations, and Malayalam script variations used in Kerala markets.
 */
const ALIAS_GROUPS: string[][] = [
  ['tomato', 'tom', 'tomoto', 'tamato', 'tamatar', 'thakkali', 'thakali', 'thakkaly', 'തക്കാളി', 'തകാളി'],
  ['red onion', 'onion', 'big onion', 'onoin', 'onion big', 'savala', 'savola', 'savaala', 'svala', 'സവാള', 'സവോള', 'വലിയ ഉള്ളി', 'ഉള്ളി'],
  ['shallots', 'shallot', 'small onion', 'onion small', 'cheriya ulli', 'cheria ulli', 'chuvannulli', 'chuvanna ulli', 'ചെറിയ ഉള്ളി', 'ചുവന്നുള്ളി'],
  ['potato', 'pot', 'poteto', 'potatoes', 'alu', 'aloo', 'urulakizhangu', 'urulakkizhangu', 'kizhangu', 'കിഴങ്ങ്', 'ഉരുളക്കിഴങ്ങ്'],
  ['green chili', 'green chilli', 'g chilli', 'g.chilli', 'g chili', 'chilli', 'chili', 'chilly', 'green chilly', 'pachamulaku', 'pachamulak', 'mulaku', 'പച്ചമുളക്', 'മുളക്'],
  ['garlic', 'garlik', 'garlc', 'veluthulli', 'vellulli', 'veluthully', 'വെളുത്തുള്ളി'],
  ['ginger', 'ginjer', 'gingr', 'inji', 'inchi', 'ingy', 'ഇഞ്ചി'],
  ['carrot', 'carot', 'karot', 'carrat', 'കാരറ്റ്', 'കാററ്റ്'],
  ['beans', 'bean', 'beens', 'french beans', 'ബീൻസ്', 'ബീന്സ്'],
  ['cabbage', 'cabage', 'cabb', 'kabbage', 'cab', 'കാബേജ്', 'കബേജ്', 'മുട്ടക്കോസ്'],
  ['cauliflower', 'cauli', 'califlower', 'coliflower', 'couliflower', 'gobi', 'കോളിഫ്ലവർ', 'കോളീഫ്ലവർ'],
  ['beetroot', 'betroot', 'beet', 'beet root', 'ബീറ്റ്റൂട്ട്', 'ബീട്രൂട്ട്'],
  ['cucumber', 'cucmber', 'cucumb', 'vellarikka', 'vellari', 'vellarika', 'വെള്ളരിക്ക', 'വെള്ളരി'],
  ['okra', 'bhendi', 'bhindi', 'lady finger', 'ladies finger', 'ladyfinger', 'vendakka', 'vendakkaya', 'venda', 'വെണ്ടയ്ക്ക', 'വെണ്ടക്ക', 'വെണ്ട'],
  ['brinjal', 'eggplant', 'aubergine', 'vazhuthana', 'vazhuthananga', 'kathirikka', 'kathiri', 'വഴുതന', 'വഴുതനങ്ങ', 'കത്തിരിക്ക'],
  ['bitter gourd', 'bittergourd', 'pavakka', 'paavakka', 'pavakkaya', 'karela', 'പാവയ്ക്ക', 'പാവക്ക', 'കൈപ്പയ്ക്ക'],
  ['snake gourd', 'snakegourd', 'padavalanga', 'padavalam', 'padaval', 'പടവലങ്ങ', 'പടവലം'],
  ['drumstick', 'drumstik', 'muringa', 'muringakkaya', 'muringakaya', 'muringakka', 'മുരിങ്ങക്കായ', 'മുരിങ്ങക്ക', 'മുരിങ്ങ'],
  ['capsicum', 'capsicm', 'bell pepper', 'simla mirch', 'shimla mirch', 'കാപ്സിക്കം'],
  ['lemon', 'lime', 'naranga', 'cherunaranga', 'cheru naranga', 'നാരങ്ങ', 'ചെറുനാരങ്ങ'],
  ['coriander', 'cori', 'coriander leaves', 'malliyila', 'malli ila', 'malli', 'dhania', 'മല്ലിയില', 'മല്ലി'],
  ['curry leaves', 'curry leaf', 'curryleaf', 'kariveppila', 'karivepila', 'karivepp', 'കറിവേപ്പില'],
  ['mint', 'mint leaves', 'pudina', 'puthina', 'puthinayila', 'പുതിനയില', 'പുതിന'],
  ['spinach', 'cheera', 'chira', 'palak', 'red spinach', 'green spinach', 'ചീര', 'പാലക്'],
  ['pumpkin', 'mathanga', 'mathan', 'മത്തങ്ങ', 'മത്തൻ'],
  ['ash gourd', 'ashgourd', 'kumbalanga', 'kumbalam', 'കുമ്പളങ്ങ', 'കുമ്പളം'],
  ['elephant yam', 'yam', 'chena', 'ചേന'],
  ['taro root', 'taro', 'chembu', 'chemb', 'ചേമ്പ്'],
  ['raw banana', 'green banana', 'vazhakkaya', 'vazhakka', 'vazhakay', 'ethakka', 'nendran', 'pachakkaya', 'വാഴക്കായ', 'വാഴയ്ക്ക', 'ഏത്തക്ക'],
  ['long beans', 'payar', 'achinga', 'achingapayar', 'vanpayar', 'പയർ', 'അച്ചിങ്ങ', 'വൻപയർ'],
  ['bottle gourd', 'churakka', 'chura', 'lauki', 'sorakkai', 'ചുരയ്ക്ക', 'ചുരക്ക'],
  ['ivy gourd', 'kovakka', 'kovakkaya', 'tindora', 'കോവയ്ക്ക', 'കോവക്ക'],
  ['coconut', 'thenga', 'തേങ്ങ'],
  ['radish', 'mullangi', 'മുള്ളങ്കി'],
  ['green peas', 'peas', 'pattani', 'പട്ടാണി'],
];

export interface CatalogCandidate {
  id?: string;
  name: string;
  malayalamName?: string;
}

export interface CatalogMatchResult {
  matched: CatalogCandidate | null;
  matchType: 'exact' | 'alias' | 'fuzzy' | 'none';
  score: number;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function findAliasGroupIndex(normalized: string): number {
  if (!normalized) return -1;
  for (let i = 0; i < ALIAS_GROUPS.length; i++) {
    for (const alias of ALIAS_GROUPS[i]) {
      if (normalizeText(alias) === normalized) return i;
    }
  }
  return -1;
}

/**
 * Matches an extracted English or Malayalam vegetable name against the
 * existing FARMIO vegetable catalog using exact matching, Malayalam/English
 * spelling alias groups, and conservative Levenshtein fuzzy similarity.
 */
export function matchVegetableToCatalog(
  rawName: string,
  rawMalayalam: string | undefined,
  catalog: CatalogCandidate[]
): CatalogMatchResult {
  const queries = [rawName, rawMalayalam ?? '']
    .map(normalizeText)
    .filter((q) => q.length > 0);

  if (queries.length === 0 || catalog.length === 0) {
    return { matched: null, matchType: 'none', score: 0 };
  }

  // 1. Exact English or Malayalam name match
  for (const q of queries) {
    for (const item of catalog) {
      const en = normalizeText(item.name);
      const ml = item.malayalamName ? normalizeText(item.malayalamName) : '';
      if (q === en || (ml && q === ml)) {
        return { matched: item, matchType: 'exact', score: 1 };
      }
    }
  }

  // 2. Alias group match (Malayalam / Manglish / English abbreviations & spelling variations)
  for (const q of queries) {
    const qGroup = findAliasGroupIndex(q);
    if (qGroup >= 0) {
      for (const item of catalog) {
        const enGroup = findAliasGroupIndex(normalizeText(item.name));
        const mlGroup = item.malayalamName
          ? findAliasGroupIndex(normalizeText(item.malayalamName))
          : -1;
        if (enGroup === qGroup || mlGroup === qGroup) {
          return { matched: item, matchType: 'alias', score: 0.96 };
        }
      }
    }
  }

  // 3. Conservative fuzzy match against catalog names and known aliases
  let best: CatalogCandidate | null = null;
  let bestScore = 0;

  for (const q of queries) {
    if (q.length < 3) continue;
    for (const item of catalog) {
      const targets = [item.name, item.malayalamName ?? ''].map(normalizeText).filter(Boolean);
      const enGroup = findAliasGroupIndex(normalizeText(item.name));
      if (enGroup >= 0) {
        for (const alias of ALIAS_GROUPS[enGroup]) {
          targets.push(normalizeText(alias));
        }
      }
      for (const t of targets) {
        if (t.length < 3) continue;
        const sim = similarity(q, t);
        if (sim > bestScore) {
          bestScore = sim;
          best = item;
        }
      }
    }
  }

  if (best && bestScore >= 0.78) {
    return { matched: best, matchType: 'fuzzy', score: Number(bestScore.toFixed(2)) };
  }

  return { matched: null, matchType: 'none', score: Number(bestScore.toFixed(2)) };
}
