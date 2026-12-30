import type { PackagedFoodProduct } from '../types/kalo';
import { analyzeIngredientsFodmap } from './fodmapEngine';

interface RawOffProduct {
  code?: string;
  product_name?: string;
  product_name_it?: string;
  brands?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  ingredients_text?: string;
  ingredients_text_it?: string;
  nutriments?: Record<string, unknown>;
}

function parsePositiveNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'string' ? Number(val.replace(',', '.')) : Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return n;
}

function mapOffProduct(raw: RawOffProduct): PackagedFoodProduct | null {
  const name = (raw.product_name_it || raw.product_name || '').trim();
  if (!name) return null;

  const nut = raw.nutriments ?? {};
  let kcal100 = parsePositiveNumber(nut['energy-kcal_100g']);
  if (kcal100 === null) {
    const kj100 = parsePositiveNumber(nut['energy-kj_100g'] ?? nut['energy_100g']);
    if (kj100 !== null) {
      kcal100 = Math.round(kj100 / 4.184);
    }
  }

  if (kcal100 === null || kcal100 > 950) return null;

  const protein100 = Math.min(100, parsePositiveNumber(nut['proteins_100g']) ?? 0);
  const carbs100 = Math.min(100, parsePositiveNumber(nut['carbohydrates_100g']) ?? 0);
  const fat100 = Math.min(100, parsePositiveNumber(nut['fat_100g']) ?? 0);

  const servingQty = parsePositiveNumber(raw.serving_quantity);
  const portionGrams =
    servingQty && servingQty >= 5 && servingQty <= 500
      ? Math.round(servingQty)
      : 100;
  const portionLabel =
    raw.serving_size && raw.serving_size.trim().length <= 28
      ? `${raw.serving_size.trim()} (${portionGrams}g)`
      : `1 porzione (${portionGrams}g)`;

  const ingredientsText = (
    raw.ingredients_text_it ||
    raw.ingredients_text ||
    ''
  ).trim();
  const brand = raw.brands ? raw.brands.split(',')[0].trim() : undefined;
  const analysis = analyzeIngredientsFodmap(
    ingredientsText,
    `${name} ${brand ?? ''}`
  );

  const code = (raw.code || '').trim();

  return {
    id: code ? `off-${code}` : `off-${name.toLowerCase().replace(/\s+/g, '-')}-${Math.round(kcal100)}`,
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
    detectedTriggers: Array.from(new Set(analysis.triggers.map((t) => t.label))),
    source: 'openfoodfacts',
  };
}

export async function searchOpenFoodFacts(
  query: string,
  signal?: AbortSignal
): Promise<{ products: PackagedFoodProduct[]; offline: boolean }> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { products: [], offline: false };
  }

  const fields =
    'code,product_name,product_name_it,brands,nutriments,serving_size,serving_quantity,ingredients_text,ingredients_text_it';
  const url = `https://it.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(
    trimmed
  )}&search_simple=1&action=process&json=1&page_size=18&lc=it&cc=it&fields=${fields}`;

  try {
    const res = await fetch(url, {
      method: 'GET',
      signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return { products: [], offline: true };
    }
    const json = (await res.json()) as { products?: RawOffProduct[] };
    const seen = new Set<string>();
    const products: PackagedFoodProduct[] = [];

    for (const item of json.products ?? []) {
      const mapped = mapOffProduct(item);
      if (!mapped) continue;
      const dedupeKey = `${mapped.name.toLowerCase()}|${(mapped.brand ?? '').toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      products.push(mapped);
      if (products.length >= 12) break;
    }

    return { products, offline: false };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { products: [], offline: false };
    }
    return { products: [], offline: true };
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

  const fields =
    'code,product_name,product_name_it,brands,nutriments,serving_size,serving_quantity,ingredients_text,ingredients_text_it';
  const endpoints = [
    `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${fields}`,
    `https://it.openfoodfacts.org/api/v2/product/${barcode}.json?fields=${fields}`,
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
