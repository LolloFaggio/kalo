import type {
  CustomRecipeData,
  DayLog,
  HomeWidgetId,
  KaloStoreData,
  LoggedFoodEntry,
  MealType,
  StatsChartId,
  UIConfig,
  UserProfile,
} from '../types/kalo';
import { ZERO_FODMAP } from './fodmapEngine';
import { isValidDateKey } from './dateUtils';

export const STORAGE_KEY = 'kalo_data_v1';
export const LEGACY_STORAGE_KEYS = [
  'kalo_demo_active_v1',
  'kalo_demo_data_v1',
  'kalo_gemini_api_key_v1',
] as const;

export const DEFAULT_PROFILE: UserProfile = {
  sex: 'female',
  age: 31,
  weightKg: 64,
  heightCm: 167,
  dietPreference: 'vegetarian',
  lowFodmapMode: true,
  activityLevel: 'light',
  goalPreset: 'mild_deficit',
  customBudgetKcal: 1750,
  stepsGoal: 8000,
  weeklyFreeDays: 1,
  includeStepCaloriesInBudget: true,
  onboarded: false,
};

export const DEFAULT_HOME_WIDGETS: UIConfig['homeWidgets'] = [
  { id: 'steps', enabled: true },
  { id: 'fodmap', enabled: true },
  { id: 'macros', enabled: true },
  { id: 'water', enabled: true },
  { id: 'energy', enabled: true },
];

export const DEFAULT_STATS_CHARTS: UIConfig['statsCharts'] = [
  { id: 'intake_vs_goal', enabled: true },
  { id: 'energy_balance', enabled: true },
  { id: 'meals_and_macros', enabled: true },
  { id: 'steps_trend', enabled: true },
  { id: 'weekday_vs_weekend', enabled: true },
  { id: 'fodmap_wellbeing', enabled: true },
];

export function createDefaultStoreData(): KaloStoreData {
  return {
    version: 1,
    profile: { ...DEFAULT_PROFILE },
    days: {},
    favoriteFoods: [],
    savedMeals: [],
    cachedProducts: [],
    pantry: { items: [], staples: true },
    customRecipes: [],
    ui: {
      theme: 'light',
      homeWidgets: DEFAULT_HOME_WIDGETS.map((w) => ({ ...w })),
      statsCharts: DEFAULT_STATS_CHARTS.map((c) => ({ ...c })),
    },
  };
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function normalizeWidgetList<T extends string>(
  raw: unknown,
  defaults: Array<{ id: T; enabled: boolean }>
): Array<{ id: T; enabled: boolean }> {
  const allowedIds = new Set(defaults.map((d) => d.id));
  const seen = new Set<T>();
  const result: Array<{ id: T; enabled: boolean }> = [];

  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (
        item &&
        typeof item === 'object' &&
        'id' in item &&
        allowedIds.has((item as { id: T }).id) &&
        !seen.has((item as { id: T }).id)
      ) {
        const typed = item as { id: T; enabled?: unknown };
        seen.add(typed.id);
        result.push({
          id: typed.id,
          enabled: typeof typed.enabled === 'boolean' ? typed.enabled : true,
        });
      }
    }
  }

  for (const def of defaults) {
    if (!seen.has(def.id)) {
      result.push({ ...def });
    }
  }

  return result;
}

/**
 * Validates and repairs any raw JSON object into a guaranteed safe KaloStoreData structure.
 */
export function sanitizeStoreData(raw: unknown): KaloStoreData {
  const fallback = createDefaultStoreData();
  if (!raw || typeof raw !== 'object') return fallback;

  const obj = raw as Record<string, unknown>;
  const rawProfile =
    obj.profile && typeof obj.profile === 'object'
      ? (obj.profile as Record<string, unknown>)
      : {};

  const sex = rawProfile.sex === 'male' || rawProfile.sex === 'female' ? rawProfile.sex : fallback.profile.sex;
  const dietPreference =
    rawProfile.dietPreference === 'vegetarian' ||
    rawProfile.dietPreference === 'vegan' ||
    rawProfile.dietPreference === 'omnivore'
      ? rawProfile.dietPreference
      : fallback.profile.dietPreference;
  const activityLevel =
    rawProfile.activityLevel === 'sedentary' ||
    rawProfile.activityLevel === 'light' ||
    rawProfile.activityLevel === 'moderate' ||
    rawProfile.activityLevel === 'active'
      ? rawProfile.activityLevel
      : fallback.profile.activityLevel;
  const goalPreset =
    rawProfile.goalPreset === 'mild_deficit' ||
    rawProfile.goalPreset === 'strong_deficit' ||
    rawProfile.goalPreset === 'maintenance' ||
    rawProfile.goalPreset === 'light_surplus' ||
    rawProfile.goalPreset === 'custom'
      ? rawProfile.goalPreset
      : fallback.profile.goalPreset;
  const freeDaysNum = clampNum(rawProfile.weeklyFreeDays, 0, 2, 1);

  const profile: UserProfile = {
    sex,
    age: Math.round(clampNum(rawProfile.age, 14, 105, fallback.profile.age)),
    weightKg: Math.round(clampNum(rawProfile.weightKg, 35, 250, fallback.profile.weightKg) * 10) / 10,
    heightCm: Math.round(clampNum(rawProfile.heightCm, 120, 230, fallback.profile.heightCm)),
    dietPreference,
    // FODMAP tracking is always on in Kalo (no toggle).
    lowFodmapMode: true,
    activityLevel,
    goalPreset,
    customBudgetKcal: Math.round(
      clampNum(rawProfile.customBudgetKcal, 1200, 6000, fallback.profile.customBudgetKcal)
    ),
    stepsGoal: Math.round(clampNum(rawProfile.stepsGoal, 1000, 50000, fallback.profile.stepsGoal)),
    weeklyFreeDays: (freeDaysNum === 0 || freeDaysNum === 1 || freeDaysNum === 2 ? freeDaysNum : 1),
    includeStepCaloriesInBudget:
      typeof rawProfile.includeStepCaloriesInBudget === 'boolean'
        ? rawProfile.includeStepCaloriesInBudget
        : true,
    onboarded:
      typeof rawProfile.onboarded === 'boolean' ? rawProfile.onboarded : false,
  };

  const days: Record<string, DayLog> = {};
  if (obj.days && typeof obj.days === 'object') {
    for (const [key, val] of Object.entries(obj.days as Record<string, unknown>)) {
      if (!isValidDateKey(key) || !val || typeof val !== 'object') continue;
      const d = val as Record<string, unknown>;
      const rawEntries = Array.isArray(d.entries) ? d.entries : [];
      const entries: LoggedFoodEntry[] = rawEntries
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e, idx) => {
          const meal =
            e.meal === 'colazione' ||
            e.meal === 'pranzo' ||
            e.meal === 'cena' ||
            e.meal === 'spuntini'
              ? e.meal
              : 'pranzo';
          return {
            id: typeof e.id === 'string' && e.id ? e.id : `entry-${key}-${idx}`,
            meal,
            name: typeof e.name === 'string' && e.name.trim() ? e.name.trim() : 'Alimento',
            brand: typeof e.brand === 'string' ? e.brand : undefined,
            grams: typeof e.grams === 'number' && Number.isFinite(e.grams) && e.grams > 0 ? e.grams : undefined,
            portionCount:
              typeof e.portionCount === 'number' && Number.isFinite(e.portionCount)
                ? e.portionCount
                : undefined,
            portionLabel: typeof e.portionLabel === 'string' ? e.portionLabel : undefined,
            kcal: Math.round(clampNum(e.kcal, 0, 10000, 0)),
            protein: Math.round(clampNum(e.protein, 0, 1000, 0) * 10) / 10,
            carbs: Math.round(clampNum(e.carbs, 0, 1500, 0) * 10) / 10,
            fat: Math.round(clampNum(e.fat, 0, 1000, 0) * 10) / 10,
            foodId: typeof e.foodId === 'string' ? e.foodId : undefined,
            recipeId: typeof e.recipeId === 'string' ? e.recipeId : undefined,
            barcode: typeof e.barcode === 'string' ? e.barcode : undefined,
            isQuickAdd: Boolean(e.isQuickAdd),
            isPackaged: Boolean(e.isPackaged),
            fodmap:
              e.fodmap && typeof e.fodmap === 'object'
                ? {
                    fructans: clampNum((e.fodmap as Record<string, unknown>).fructans, 0, 30, 0),
                    gos: clampNum((e.fodmap as Record<string, unknown>).gos, 0, 30, 0),
                    lactose: clampNum((e.fodmap as Record<string, unknown>).lactose, 0, 30, 0),
                    fructose: clampNum((e.fodmap as Record<string, unknown>).fructose, 0, 30, 0),
                    sorbitol: clampNum((e.fodmap as Record<string, unknown>).sorbitol, 0, 30, 0),
                    mannitol: clampNum((e.fodmap as Record<string, unknown>).mannitol, 0, 30, 0),
                  }
                : { ...ZERO_FODMAP },
            fodmapPer100g:
              e.fodmapPer100g && typeof e.fodmapPer100g === 'object'
                ? {
                    fructans: clampNum((e.fodmapPer100g as Record<string, unknown>).fructans, 0, 30, 0),
                    gos: clampNum((e.fodmapPer100g as Record<string, unknown>).gos, 0, 30, 0),
                    lactose: clampNum((e.fodmapPer100g as Record<string, unknown>).lactose, 0, 30, 0),
                    fructose: clampNum((e.fodmapPer100g as Record<string, unknown>).fructose, 0, 30, 0),
                    sorbitol: clampNum((e.fodmapPer100g as Record<string, unknown>).sorbitol, 0, 30, 0),
                    mannitol: clampNum((e.fodmapPer100g as Record<string, unknown>).mannitol, 0, 30, 0),
                  }
                : undefined,
            detectedTriggers: Array.isArray(e.detectedTriggers)
              ? e.detectedTriggers.filter((t): t is string => typeof t === 'string')
              : undefined,
            createdAt:
              typeof e.createdAt === 'string' ? e.createdAt : new Date().toISOString(),
          };
        });

      let stepRecord: DayLog['stepRecord'];
      if (d.stepRecord && typeof d.stepRecord === 'object') {
        const sr = d.stepRecord as Record<string, unknown>;
        stepRecord = {
          steps: Math.round(clampNum(sr.steps, 0, 200000, 0)),
          km:
            typeof sr.km === 'number' && Number.isFinite(sr.km) && sr.km >= 0
              ? Math.round(sr.km * 100) / 100
              : undefined,
          activeKcal:
            typeof sr.activeKcal === 'number' &&
            Number.isFinite(sr.activeKcal) &&
            sr.activeKcal >= 0
              ? Math.round(sr.activeKcal)
              : undefined,
          source: sr.source === 'health' ? 'health' : 'manual',
          syncedAt: typeof sr.syncedAt === 'string' ? sr.syncedAt : undefined,
        };
      }

      const energy =
        d.energy === 'scarico' ||
        d.energy === 'sereno' ||
        d.energy === 'attivo' ||
        d.energy === 'al_top'
          ? d.energy
          : undefined;

      const digestive =
        d.digestive === 'leggero' ||
        d.digestive === 'cosi_cosi' ||
        d.digestive === 'gonfio'
          ? d.digestive
          : undefined;

      days[key] = {
        date: key,
        entries,
        stepRecord,
        waterGlasses: Math.round(clampNum(d.waterGlasses, 0, 30, 0)),
        energy,
        digestive,
        isFreeDay: Boolean(d.isFreeDay),
      };
    }
  }

  const rawUi =
    obj.ui && typeof obj.ui === 'object'
      ? (obj.ui as Record<string, unknown>)
      : {};
  const theme =
    rawUi.theme === 'light' || rawUi.theme === 'dark' || rawUi.theme === 'system'
      ? rawUi.theme
      : 'light';

  const favoriteFoods = Array.isArray(obj.favoriteFoods)
    ? (obj.favoriteFoods as KaloStoreData['favoriteFoods']).filter(
        (f) => f && typeof f === 'object' && typeof f.name === 'string'
      )
    : [];

  const savedMeals = Array.isArray(obj.savedMeals)
    ? (obj.savedMeals as KaloStoreData['savedMeals']).filter(
        (m) =>
          m &&
          typeof m === 'object' &&
          typeof m.name === 'string' &&
          Array.isArray(m.items)
      )
    : [];

  const cachedProducts = Array.isArray(obj.cachedProducts)
    ? (obj.cachedProducts as KaloStoreData['cachedProducts'])
        .filter((p) => p && typeof p === 'object' && typeof p.name === 'string')
        .slice(0, 300)
    : [];

  const rawPantry =
    obj.pantry && typeof obj.pantry === 'object'
      ? (obj.pantry as Record<string, unknown>)
      : {};
  const pantry = {
    items: Array.isArray(rawPantry.items)
      ? [
          ...new Set(
            rawPantry.items.filter(
              (id): id is string => typeof id === 'string' && /^[a-z0-9-]{2,64}$/.test(id)
            )
          ),
        ].slice(0, 60)
      : [],
    staples: typeof rawPantry.staples === 'boolean' ? rawPantry.staples : true,
  };

  const MEALS: MealType[] = ['colazione', 'pranzo', 'cena', 'spuntini'];
  const customRecipes: CustomRecipeData[] = Array.isArray(obj.customRecipes)
    ? (obj.customRecipes as unknown[])
        .filter((r): r is Record<string, unknown> => !!r && typeof r === 'object')
        .map((r) => ({
          id: typeof r.id === 'string' ? r.id.slice(0, 80) : '',
          title: typeof r.title === 'string' ? r.title.slice(0, 80) : '',
          subtitle: typeof r.subtitle === 'string' ? r.subtitle.slice(0, 120) : '',
          mealTypes: Array.isArray(r.mealTypes)
            ? r.mealTypes.filter((m): m is MealType => MEALS.includes(m as MealType))
            : [],
          prepMinutes: clampNum(r.prepMinutes, 1, 300, 20),
          ingredients: Array.isArray(r.ingredients)
            ? (r.ingredients as unknown[])
                .filter(
                  (i): i is { foodId: string; grams: unknown } =>
                    !!i && typeof i === 'object' && typeof (i as { foodId?: unknown }).foodId === 'string'
                )
                .map((i) => ({ foodId: i.foodId, grams: clampNum(i.grams, 1, 1000, 50) }))
                .slice(0, 12)
            : [],
          steps: Array.isArray(r.steps)
            ? r.steps.filter((st): st is string => typeof st === 'string').slice(0, 10)
            : [],
          tip: typeof r.tip === 'string' ? r.tip.slice(0, 220) : undefined,
          createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
        }))
        .filter((r) => r.id && r.title && r.ingredients.length >= 2)
        .slice(0, 200)
    : [];

  return {
    version: 1,
    profile,
    days,
    favoriteFoods,
    savedMeals,
    cachedProducts,
    pantry,
    customRecipes,
    ui: {
      theme,
      homeWidgets: normalizeWidgetList<HomeWidgetId>(
        rawUi.homeWidgets,
        DEFAULT_HOME_WIDGETS
      ),
      statsCharts: normalizeWidgetList<StatsChartId>(
        rawUi.statsCharts,
        DEFAULT_STATS_CHARTS
      ),
    },
  };
}

export function loadRealStoreData(): KaloStoreData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultStoreData();
    return sanitizeStoreData(JSON.parse(raw));
  } catch {
    return createDefaultStoreData();
  }
}

export function saveRealStoreData(data: KaloStoreData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors safely
  }
}

/**
 * Removes leftovers from older Kalo builds (demo dataset, personal Gemini key).
 * Kalo now has no demo mode and needs no personal API key.
 */
export function purgeLegacyStorage(): void {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function exportBackupJson(data: KaloStoreData): string {
  // Explicitly serialize only KaloStoreData (never includes the device access token)
  const clean = sanitizeStoreData(data);
  return JSON.stringify(
    {
      app: 'Kalo',
      exportedAt: new Date().toISOString(),
      data: clean,
    },
    null,
    2
  );
}

export function parseImportedBackupJson(rawText: string): KaloStoreData {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Formato file non valido.');
  }
  const payload =
    'data' in parsed && parsed.data && typeof parsed.data === 'object'
      ? parsed.data
      : parsed;

  if (!('profile' in (payload as Record<string, unknown>)) && !('days' in (payload as Record<string, unknown>))) {
    throw new Error('Il file JSON non sembra un backup di Kalo.');
  }

  const sanitized = sanitizeStoreData(payload);
  sanitized.profile.onboarded = true;
  return sanitized;
}
