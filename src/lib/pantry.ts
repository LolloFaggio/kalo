import type {
  CustomRecipeData,
  FodmapSubgroup,
  FoodItem,
  MealType,
  PantryState,
  Recipe,
} from '../types/kalo';
import { FOOD_MAP, computeScaledRecipe, ing } from '../data/recipeKit';
import { FODMAP_SUBGROUPS, FODMAP_SUBGROUP_META } from './fodmapEngine';

/** Basi che quasi tutti hanno in cucina (attivabili con un interruttore). */
export const PANTRY_STAPLE_IDS = [
  'olio-evo',
  'pepe-nero-peperoncino',
  'origano-rosmarino-timo-secco',
  'erba-cipollina-zenzero',
  'limone-succo',
];

/** Ingredienti comuni proposti come scorciatoie da toccare. */
export const QUICK_PANTRY_IDS = [
  'uovo-intero',
  'pasta-semola-grano',
  'riso-carnaroli',
  'patate-gialle',
  'zucchine',
  'pomodorini-ciliegino',
  'passata-pomodoro-semplice',
  'carote',
  'spinaci-baby',
  'parmigiano-reggiano',
  'mozzarella-senza-lattosio',
  'tonno-naturale',
  'petto-pollo',
  'salmone-fresco',
  'prosciutto-cotto',
  'tofu-naturale-sodo',
  'quinoa-secca',
  'pasta-senza-glutine-mais-riso',
  'pane-senza-glutine',
  'lattuga-romana-iceberg',
  'olive-verdi-nere',
  'fiocchi-avena',
  'yogurt-greco-0-senza-lattosio',
  'burro-senza-lattosio-ghee',
].filter((id) => FOOD_MAP.has(id));

export const DEFAULT_PANTRY: PantryState = { items: [], staples: true };

/**
 * Raggruppa alimenti equivalenti in dispensa: chi ha "pasta di semola" può
 * cucinare una ricetta con "pasta senza glutine", chi ha "uova" ha anche i tuorli.
 */
const FAMILY_RULES: Array<[RegExp, string]> = [
  [/^(pasta-|lasagne-sfoglie)/, 'pasta'],
  [/^riso-(?!basmati-pollo)/, 'riso'],
  [/^(uovo-|uova-|tuorlo-|albume-)/, 'uova'],
  [/^(pomodorini|pomodori-comuni|passata-pomodoro|polpa-pomodoro)/, 'pomodoro'],
  [/^zucchin/, 'zucchine'],
  [/^(patate-gialle|pure-patate|patate-arrosto)/, 'patate'],
  [/^carot/, 'carote'],
  [/^spinac/, 'spinaci'],
  [/^(lattuga|insalata-mista-busta|valeriana)/, 'insalata'],
  [/^mozzarella/, 'mozzarella'],
  [/^(parmigiano|grana-padano)/, 'grana'],
  [/^pecorino/, 'pecorino'],
  [/^ricotta/, 'ricotta'],
  [/^(philadelphia|formaggio-spalmabile)/, 'spalmabile'],
  [/^(yogurt-greco|skyr)/, 'yogurt-greco'],
  [/^panna-/, 'panna'],
  [/^burro-/, 'burro'],
  [/^(olio-evo|olio-infuso-aglio)/, 'olio'],
  [/^tonno-(naturale|olio)/, 'tonno-scatola'],
  [/^(petto-pollo|coscia-sovracoscia-pollo)/, 'pollo'],
  [/^(fesa-tacchino|tacchino-fettine)/, 'tacchino'],
  [/^(pane-senza-glutine|pane-casereccio|pane-rosetta|pane-tostato)/, 'pane'],
  [/^piadina-/, 'piadina'],
  [/^quinoa-/, 'quinoa'],
  [/^(fiocchi-avena|avena-)/, 'avena'],
  [/^tofu-(naturale|affumicato)/, 'tofu'],
  [/^ceci-/, 'ceci'],
  [/^lenticchie-/, 'lenticchie'],
  [/^fagioli-/, 'fagioli'],
  [/^(bevanda-mandorla|bevanda-soia|bevanda-avena|bevanda-riso)/, 'bevanda-vegetale'],
  [/^latte-(?!cocco)/, 'latte'],
];

export function ingredientFamily(foodId: string): string {
  for (const [rule, family] of FAMILY_RULES) {
    if (rule.test(foodId)) return family;
  }
  return foodId;
}

export interface PantryMatch {
  recipe: Recipe;
  have: number;
  total: number;
  missing: string[];
}

/** Ordina le ricette per quanto sono già cucinabili con la dispensa attuale. */
export function matchRecipesToPantry(
  recipes: Recipe[],
  pantry: PantryState,
  options: { minCoverage?: number; limit?: number } = {}
): PantryMatch[] {
  const { minCoverage = 0.6, limit = 8 } = options;
  if (pantry.items.length === 0) return [];
  const families = new Set(pantry.items.map(ingredientFamily));
  const stapleFamilies = new Set(PANTRY_STAPLE_IDS.map(ingredientFamily));

  const matches: PantryMatch[] = [];
  for (const recipe of recipes) {
    let have = 0;
    let total = 0;
    let usesPantry = false;
    const missing: string[] = [];
    for (const item of recipe.ingredients) {
      if (!item.foodId) continue;
      const fam = ingredientFamily(item.foodId);
      if (pantry.staples && stapleFamilies.has(fam)) continue;
      total += 1;
      if (families.has(fam)) {
        have += 1;
        usesPantry = true;
      } else {
        missing.push(item.name);
      }
    }
    if (!usesPantry || total === 0) continue;
    if (have / total < minCoverage) continue;
    matches.push({ recipe, have, total, missing });
  }

  return matches
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.have - a.have ||
        a.recipe.prepMinutes - b.recipe.prepMinutes
    )
    .slice(0, limit);
}

/**
 * Grammi massimi di un alimento che restano sotto il 45% della soglia di ogni
 * sottogruppo FODMAP (lascia spazio agli altri ingredienti del piatto).
 */
export function lowFodmapMaxGrams(food: FoodItem): number {
  const peak = Math.max(...FODMAP_SUBGROUPS.map((sg) => food.fodmapPer100g[sg] ?? 0));
  if (peak <= 0) return 600;
  return Math.max(0, Math.min(600, Math.floor((0.45 / peak) * 100)));
}

export function suggestedMealForNow(date = new Date()): MealType {
  const h = date.getHours();
  if (h < 11) return 'colazione';
  if (h < 15) return 'pranzo';
  if (h < 18) return 'spuntini';
  return 'cena';
}

function describeFodmap(recipe: Recipe): string {
  const scaled = computeScaledRecipe(recipe, 1);
  const evalResult = scaled.fodmapEval;
  if (evalResult.level === 'low') {
    return 'Calcolato da Kalo sui grammi della ricetta: Low-FODMAP su tutti e 6 i sottogruppi.';
  }
  const top = evalResult.elevatedSubgroups[0]?.subgroup as FodmapSubgroup | undefined;
  if (!top) return 'Calcolato da Kalo sui grammi della ricetta.';
  const culprit = [...scaled.ingredients].sort((a, b) => b.fodmap[top] - a.fodmap[top])[0];
  const label = FODMAP_SUBGROUP_META[top].label.toLowerCase();
  return `Calcolato da Kalo: ${label} ${
    evalResult.level === 'high' ? 'sopra' : 'vicino alla'
  } soglia${culprit ? `, soprattutto per ${culprit.name.toLowerCase()} (${culprit.grams}g)` : ''}. Riducilo o sostituiscilo per alleggerire.`;
}

/** Ricostruisce una ricetta salvata/generata con valori e FODMAP calcolati dal database. */
export function buildCustomRecipe(data: CustomRecipeData): Recipe | null {
  const valid = data.ingredients.filter((i) => FOOD_MAP.has(i.foodId) && i.grams > 0);
  if (valid.length < 2) return null;
  const ingredients = valid.map((i) => {
    const full = FOOD_MAP.get(i.foodId)!.name;
    const short = full.split(' (')[0].trim();
    return ing(i.foodId, Math.round(i.grams), short || full);
  });
  const foods = valid.map((i) => FOOD_MAP.get(i.foodId)!);
  const base: Recipe = {
    id: data.id,
    title: data.title,
    subtitle: data.subtitle,
    mealTypes: data.mealTypes.length ? data.mealTypes : ['pranzo'],
    prepMinutes: data.prepMinutes,
    vegetarian: foods.every((f) => f.vegetarian),
    vegan: foods.every((f) => f.vegan),
    strictLowFodmap: false,
    ingredients,
    steps: data.tip ? [...data.steps, `Consiglio: ${data.tip}`] : data.steps,
    fodmapNote: '',
    tags: ['Creata da te'],
    custom: true,
  };
  const evalResult = computeScaledRecipe(base, 1).fodmapEval;
  base.strictLowFodmap = evalResult.level === 'low' && evalResult.maxLoad < 0.7;
  base.fodmapNote = describeFodmap(base);
  return base;
}

/**
 * Se serve Low-FODMAP, riporta ogni ingrediente sotto i suoi grammi massimi:
 * l'AI propone, ma i numeri li controlla sempre Kalo.
 */
export function enforceLowFodmapGrams(data: CustomRecipeData): CustomRecipeData {
  return {
    ...data,
    ingredients: data.ingredients
      .map((i) => {
        const food = FOOD_MAP.get(i.foodId);
        if (!food) return i;
        return { ...i, grams: Math.min(i.grams, lowFodmapMaxGrams(food)) };
      })
      .filter((i) => i.grams >= 3),
  };
}
