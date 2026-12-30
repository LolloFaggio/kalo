import type {
  DietPreference,
  FoodCategory,
  FoodItem,
} from '../types/kalo';
import type { CompactFoodRow } from './foods/types';
import { COLAZIONE_FOODS } from './foods/colazione';
import { CEREALI_PRIMI_FOODS } from './foods/cerealiPrimi';
import { PROTEINE_LATTICINI_FOODS } from './foods/proteineLatticini';
import { VERDURA_FRUTTA_FOODS } from './foods/verduraFrutta';
import { CONDIMENTI_DOLCI_FOODS } from './foods/condimentiDolci';
import { SPECIALITA_E_ONNIVORO_FOODS } from './foods/specialitaOnnivoro';
import { SUPERMERCATO_ITALIANO_FOODS } from './foods/supermercatoItaliano';
import { DISPENSA_RISTORANTE_FOODS } from './foods/dispensaRistorante';
import { CUCINA_QUOTIDIANA_FOODS } from './foods/cucinaQuotidiana';
import { GENERIC_VARIANTS_FOODS } from './foods/variantiGeneriche';

export const FOOD_CATEGORY_LABELS: Record<FoodCategory | 'tutti', string> = {
  tutti: 'Tutti',
  colazione: 'Colazione & Bar',
  cereali_primi: 'Primi, Pane & Pizza',
  proteine_veg: 'Legumi, Tofu & Veg',
  latticini_uova: 'Uova & Latticini',
  verdura: 'Verdure & Contorni',
  frutta: 'Frutta Fresca & Secca',
  condimenti_semi: 'Oli, Semi & Salse',
  dolci_bevande: 'Dolci, Snack & Drink',
  onnivoro: 'Carne & Pesce',
};

const ALL_RAW_ROWS: CompactFoodRow[] = [
  ...COLAZIONE_FOODS,
  ...CEREALI_PRIMI_FOODS,
  ...PROTEINE_LATTICINI_FOODS,
  ...VERDURA_FRUTTA_FOODS,
  ...CONDIMENTI_DOLCI_FOODS,
  ...SPECIALITA_E_ONNIVORO_FOODS,
  ...SUPERMERCATO_ITALIANO_FOODS,
  ...DISPENSA_RISTORANTE_FOODS,
  ...CUCINA_QUOTIDIANA_FOODS,
  ...GENERIC_VARIANTS_FOODS,
];

function buildDeduplicatedCatalog(rows: CompactFoodRow[]): FoodItem[] {
  const seenIds = new Set<string>();
  const catalog: FoodItem[] = [];

  for (const [
    id,
    name,
    category,
    kcalPer100g,
    proteinPer100g,
    carbsPer100g,
    fatPer100g,
    portionLabel,
    portionGrams,
    vegMode,
    fodmapPer100g,
    keywords,
    fodmapTip,
  ] of rows) {
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    catalog.push({
      id,
      name,
      category,
      kcalPer100g,
      proteinPer100g,
      carbsPer100g,
      fatPer100g,
      portionLabel,
      portionGrams,
      vegetarian: vegMode === 'vegan' || vegMode === 'vegetarian',
      vegan: vegMode === 'vegan',
      fodmapPer100g,
      keywords,
      fodmapTip,
    });
  }

  return catalog;
}

export const ITALIAN_FOODS: FoodItem[] = buildDeduplicatedCatalog(ALL_RAW_ROWS);

function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’'/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SEARCH_INDEX = ITALIAN_FOODS.map((item) => {
  const normName = normalizeSearchText(item.name);
  const normKeywords = normalizeSearchText((item.keywords ?? []).join(' '));
  return {
    item,
    normName,
    normWords: normName.split(' '),
    fullHaystack: `${normName} ${normKeywords}`,
  };
});

export function searchItalianFoods(
  query: string,
  options: {
    category?: FoodCategory | 'tutti';
    dietPreference?: DietPreference;
    onlyLowFodmapAtPortion?: boolean;
  } = {}
): FoodItem[] {
  const {
    category = 'tutti',
    dietPreference = 'omnivore',
    onlyLowFodmapAtPortion = false,
  } = options;

  let candidates = SEARCH_INDEX;

  if (dietPreference === 'vegan') {
    candidates = candidates.filter((c) => c.item.vegan);
  } else if (dietPreference === 'vegetarian') {
    candidates = candidates.filter((c) => c.item.vegetarian);
  }

  if (category !== 'tutti') {
    candidates = candidates.filter((c) => c.item.category === category);
  }

  if (onlyLowFodmapAtPortion) {
    candidates = candidates.filter(({ item }) => {
      const factor = item.portionGrams / 100;
      const p = item.fodmapPer100g;
      const maxLoad =
        Math.max(
          p.fructans,
          p.gos,
          p.lactose,
          p.fructose,
          p.sorbitol,
          p.mannitol
        ) * factor;
      return maxLoad < 0.7;
    });
  }

  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return candidates.map((c) => c.item);

  const tokens = normalizedQuery.split(' ').filter(Boolean);

  return candidates
    .map((entry) => {
      const matchesAll = tokens.every((tok) => entry.fullHaystack.includes(tok));
      if (!matchesAll) return null;

      let score = 0;
      if (entry.normName === normalizedQuery) score += 80;
      else if (entry.normName.startsWith(normalizedQuery)) score += 45;
      else if (entry.normName.includes(normalizedQuery)) score += 22;

      for (const tok of tokens) {
        if (entry.normWords[0] === tok) score += 25;
        else if (entry.normWords.some((w) => w === tok)) score += 16;
        else if (entry.normWords.some((w) => w.startsWith(tok))) score += 10;
      }

      return { item: entry.item, score };
    })
    .filter((entry): entry is { item: FoodItem; score: number } => entry !== null)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
}
