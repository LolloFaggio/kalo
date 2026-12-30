import type { PackagedFoodProduct } from '../types/kalo';
import { analyzeIngredientsFodmap } from './fodmapEngine';

interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_it?: string;
  brands?: string | string[];
  serving_size?: string;
  serving_quantity?: number | string;
  ingredients_text?: string;
  ingredients_text_it?: string;
  nutriments?: Record<string, unknown>;
}

function parsePositiveNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n =
    typeof val === 'string' ? Number(val.replace(',', '.')) : Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

export function cleanOffBrand(rawBrands: string | string[] | undefined): string | undefined {
  if (!rawBrands) return undefined;
  const first = Array.isArray(rawBrands)
    ? rawBrands[0]
    : rawBrands.split(',')[0];
  if (!first) return undefined;

  // Search-a-licious prefixes brands with language tags like "xx:mulino-bianco" or "en:fage"
  const stripped = first.replace(/^[a-z]{2,3}:/i, '').replace(/-/g, ' ').trim();
  if (!stripped) return undefined;

  return stripped
    .split(/\s+/)
    .map((word) =>
      word.length > 1
        ? word[0].toUpperCase() + word.slice(1)
        : word.toUpperCase()
    )
    .join(' ');
}

export function mapOffProduct(raw: RawOffProduct): PackagedFoodProduct | null {
  const name = (raw.product_name_it || raw.product_name || '').trim();
  if (!name) return null;

  const nut = raw.nutriments ?? {};
  let kcal100 = parsePositiveNumber(nut['energy-kcal_100g']);
  if (kcal100 === null) {
    const kj100 = parsePositiveNumber(
      nut['energy-kj_100g'] ?? nut['energy_100g']
    );
    if (kj100 !== null) {
      kcal100 = Math.round(kj100 / 4.184);
    }
  }

  if (kcal100 === null || kcal100 > 950) return null;

  const protein100 = Math.min(
    100,
    parsePositiveNumber(nut['proteins_100g']) ?? 0
  );
  const carbs100 = Math.min(
    100,
    parsePositiveNumber(nut['carbohydrates_100g']) ?? 0
  );
  const fat100 = Math.min(100, parsePositiveNumber(nut['fat_100g']) ?? 0);

  const servingQty = parsePositiveNumber(raw.serving_quantity);
  const portionGrams =
    servingQty && servingQty >= 5 && servingQty <= 500
      ? Math.round(servingQty)
      : 100;
  const portionLabel =
    raw.serving_size && raw.serving_size.trim().length <= 28
      ? `${raw.serving_size.trim()}`
      : `1 porzione (${portionGrams}g)`;

  const ingredientsText = (
    raw.ingredients_text_it ||
    raw.ingredients_text ||
    ''
  )
    .replace(/_/g, '')
    .trim();

  const brand = cleanOffBrand(raw.brands);
  const analysis = analyzeIngredientsFodmap(
    ingredientsText,
    `${name} ${brand ?? ''}`
  );

  const code = (raw.code || '').trim();

  return {
    id: code
      ? `off-${code}`
      : `off-${name.toLowerCase().replace(/\s+/g, '-')}-${Math.round(kcal100)}`,
    barcode: code || undefined,
    name,
    brand,
    kcalPer100g: Math.round(kcal100),
    proteinPer100g: Math.round(protein100 * 10) / 10,
    carbsPer100g: Math.round(carbs100 * 10) / 10,
    fatPer100g: Math.round(fat100 * 10) / 10,
    portionLabel,
    portionGrams,
    ingredientsText: ingredientsText || undefined,
    fodmapPer100g: analysis.estimatedPer100g,
    detectedTriggers: Array.from(
      new Set(analysis.triggers.map((t) => t.label))
    ),
    source: 'openfoodfacts',
  };
}

function sanitizeLuceneTerm(query: string): string {
  // Strip special Lucene operators so user punctuation never causes HTTP 400 QueryCheckError
  return query.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ').replace(/\s+/g, ' ').trim();
}

export interface LiveFoodSearchResult {
  products: PackagedFoodProduct[];
  totalCount: number;
  hasMore: boolean;
  offline: boolean;
}

const SEARCH_FIELDS =
  'code,product_name,product_name_it,brands,nutriments,serving_size,serving_quantity,ingredients_text,ingredients_text_it';

async function querySearchALicious(
  luceneQuery: string,
  page: number,
  pageSize: number,
  signal?: AbortSignal
): Promise<{ hits: RawOffProduct[]; count: number; pageCount: number } | null> {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(
    luceneQuery
  )}&langs=it,en&page=${page}&page_size=${pageSize}&fields=${SEARCH_FIELDS}`;

  const res = await fetch(url, {
    method: 'GET',
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;

  const data = (await res.json()) as {
    hits?: RawOffProduct[];
    count?: number;
    page_count?: number;
  };

  return {
    hits: Array.isArray(data.hits) ? data.hits : [],
    count: typeof data.count === 'number' ? data.count : 0,
    pageCount: typeof data.page_count === 'number' ? data.page_count : 1,
  };
}

/**
 * Queries Open Food Facts' modern Search-a-licious v3 index (4,000,000+ foods, ~15ms latency),
 * prioritizing products sold in Italy and automatically blending the global 4M+ catalog
 * when an international brand or rare item is searched. Supports pagination (page 1, 2, 3...).
 */
export async function searchOpenFoodFacts(
  query: string,
  options: {
    page?: number;
    pageSize?: number;
    scope?: 'italy_first' | 'global';
    signal?: AbortSignal;
  } = {}
): Promise<LiveFoodSearchResult> {
  const {
    page = 1,
    pageSize = 24,
    scope = 'italy_first',
    signal,
  } = options;

  const cleanQuery = sanitizeLuceneTerm(query);
  if (cleanQuery.length < 2) {
    return { products: [], totalCount: 0, hasMore: false, offline: false };
  }

  try {
    const italyQuery = `${cleanQuery} countries:"en:italy"`;
    let primary =
      scope === 'italy_first'
        ? await querySearchALicious(italyQuery, page, pageSize, signal)
        : await querySearchALicious(cleanQuery, page, pageSize, signal);

    let totalCount = primary?.count ?? 0;
    let pageCount = primary?.pageCount ?? 1;
    let combinedHits: RawOffProduct[] = primary?.hits ?? [];

    // If Italian-specific hits on page 1 are sparse (< 8), seamlessly blend global 4M+ catalog!
    if (scope === 'italy_first' && page === 1 && combinedHits.length < 8) {
      const globalRes = await querySearchALicious(
        cleanQuery,
        1,
        pageSize,
        signal
      );
      if (globalRes) {
        combinedHits = [...combinedHits, ...globalRes.hits];
        totalCount = Math.max(totalCount, globalRes.count);
        pageCount = Math.max(pageCount, globalRes.pageCount);
      }
    }

    // Fallback to Open Food Facts API v2 if Search-a-licious is unreachable
    if (!primary) {
      const v2Url = `https://world.openfoodfacts.org/api/v2/search?search_terms=${encodeURIComponent(
        cleanQuery
      )}&countries_tags_en=italy&page=${page}&page_size=${pageSize}&fields=${SEARCH_FIELDS}`;
      const v2Res = await fetch(v2Url, {
        method: 'GET',
        signal,
        headers: { Accept: 'application/json' },
      });
      if (!v2Res.ok) {
        return { products: [], totalCount: 0, hasMore: false, offline: true };
      }
      const v2Json = (await v2Res.json()) as {
        products?: RawOffProduct[];
        count?: number;
        page_count?: number;
      };
      combinedHits = v2Json.products ?? [];
      totalCount = v2Json.count ?? combinedHits.length;
      pageCount = v2Json.page_count ?? 1;
    }

    const seen = new Set<string>();
    const products: PackagedFoodProduct[] = [];

    for (const item of combinedHits) {
      const mapped = mapOffProduct(item);
      if (!mapped) continue;
      const dedupeKey = mapped.barcode
        ? mapped.barcode
        : `${mapped.name.toLowerCase()}|${(mapped.brand ?? '').toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      products.push(mapped);
    }

    return {
      products,
      totalCount,
      hasMore: page < pageCount && products.length > 0,
      offline: false,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { products: [], totalCount: 0, hasMore: false, offline: false };
    }
    return { products: [], totalCount: 0, hasMore: false, offline: true };
  }
}

export type BarcodeLookupResult =
  | { status: 'found'; product: PackagedFoodProduct }
  | { status: 'not_found'; barcode: string }
  | { status: 'offline'; barcode: string };

export async function lookupOpenFoodFactsBarcode(
  rawBarcode: string,
  cachedProducts: PackagedFoodProduct[] = []
): Promise<BarcodeLookupResult> {
  const barcode = rawBarcode.replace(/\D/g, '').trim();
  if (!barcode || barcode.length < 6) {
    return { status: 'not_found', barcode };
  }

  const cached = cachedProducts.find((p) => p.barcode === barcode);
  if (cached) {
    return { status: 'found', product: cached };
  }

  const endpoints = [
    `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${SEARCH_FIELDS}`,
    `https://it.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${SEARCH_FIELDS}`,
  ];

  let anyNetworkSuccess = false;

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (res.status === 404) {
        anyNetworkSuccess = true;
        continue;
      }
      if (!res.ok) continue;
      anyNetworkSuccess = true;

      const data = (await res.json()) as {
        status?: number;
        product?: RawOffProduct;
      };
      if (data.status === 1 && data.product) {
        const mapped = mapOffProduct({ ...data.product, code: barcode });
        if (mapped) {
          return { status: 'found', product: mapped };
        }
      }
    } catch {
      // try fallback endpoint
    }
  }

  return anyNetworkSuccess
    ? { status: 'not_found', barcode }
    : { status: 'offline', barcode };
}
