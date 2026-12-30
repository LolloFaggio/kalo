import type {
  DayLog,
  DigestiveLevel,
  EnergyLevel,
  HomeWidgetId,
  KaloStoreData,
  LoggedFoodEntry,
  StatsChartId,
  UIConfig,
  UserProfile,
} from '../types/kalo';
import { ITALIAN_FOODS } from '../data/italianFoods';
import { scaleFodmapProfile, ZERO_FODMAP } from './fodmapEngine';
import { isValidDateKey, parseDateKey, shiftDateKey, toDateKey } from './dateUtils';

export const STORAGE_KEY = 'kalo_data_v1';
export const DEMO_ACTIVE_KEY = 'kalo_demo_active_v1';
export const DEMO_DATA_KEY = 'kalo_demo_data_v1';
export const GEMINI_KEY_STORAGE = 'kalo_gemini_api_key_v1';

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
    lowFodmapMode:
      typeof rawProfile.lowFodmapMode === 'boolean'
        ? rawProfile.lowFodmapMode
        : fallback.profile.lowFodmapMode,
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

  return {
    version: 1,
    profile,
    days,
    favoriteFoods,
    savedMeals,
    cachedProducts,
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

export function isDemoModeActive(): boolean {
  try {
    return window.localStorage.getItem(DEMO_ACTIVE_KEY) === 'true';
  } catch {
    return false;
  }
}

const FOOD_BY_ID = new Map(ITALIAN_FOODS.map((f) => [f.id, f]));

function buildDemoEntry(
  foodId: string,
  grams: number,
  meal: LoggedFoodEntry['meal'],
  dateKey: string,
  idx: number
): LoggedFoodEntry {
  const food = FOOD_BY_ID.get(foodId) ?? ITALIAN_FOODS[0];
  const factor = grams / 100;
  return {
    id: `demo-${dateKey}-${meal}-${idx}`,
    meal,
    name: food.name,
    grams,
    portionLabel: `${grams}g`,
    kcal: Math.round(food.kcalPer100g * factor),
    protein: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbs: Math.round(food.carbsPer100g * factor * 10) / 10,
    fat: Math.round(food.fatPer100g * factor * 10) / 10,
    foodId: food.id,
    fodmap: scaleFodmapProfile(food.fodmapPer100g, grams),
    fodmapPer100g: food.fodmapPer100g,
    createdAt: `${dateKey}T12:00:00.000Z`,
  };
}

/**
 * Generates an isolated, realistic 30-day vegetarian & Low-FODMAP Italian dataset.
 * Never touches `kalo_data_v1`.
 */
export function generateDemoStoreData(todayKey = toDateKey()): KaloStoreData {
  const profile: UserProfile = {
    sex: 'female',
    age: 32,
    weightKg: 63,
    heightCm: 168,
    dietPreference: 'vegetarian',
    lowFodmapMode: true,
    activityLevel: 'light',
    goalPreset: 'mild_deficit',
    customBudgetKcal: 1750,
    stepsGoal: 8500,
    weeklyFreeDays: 1,
    includeStepCaloriesInBudget: true,
    onboarded: true,
  };

  const days: Record<string, DayLog> = {};

  const breakfasts: Array<Array<[string, number]>> = [
    [['fiocchi-avena', 45], ['bevanda-mandorla-senza-zuccheri', 180], ['mirtilli', 80], ['semi-chia', 12], ['sciroppo-acero', 12]],
    [['yogurt-greco-0-senza-lattosio', 170], ['fragole', 95], ['noci-sgusciate', 22], ['fette-biscottate-senza-glutine', 27]],
    [['pane-tostato-lievito-madre-farro', 50], ['uovo-intero', 120], ['cappuccino-senza-lattosio', 150]],
    [['ricotta-senza-lattosio', 100], ['gallette-mais', 28], ['marmellata-fragole', 20], ['kiwi-verde-gold', 130]],
  ];

  const lunches: Array<Array<[string, number]>> = [
    [['pasta-senza-glutine-mais-riso', 85], ['pesto-senza-aglio', 32], ['pomodorini-ciliegino', 55], ['parmigiano-reggiano', 15]],
    [['quinoa-secca', 75], ['tofu-naturale-sodo', 140], ['carote', 120], ['zucchine', 60], ['olio-evo', 12]],
    [['riso-carnaroli', 85], ['porro-parte-verde', 35], ['parmigiano-reggiano', 25], ['burro-classico', 10], ['lattuga-insalata-verde', 80]],
    [['riso-venere', 80], ['feta-greca', 65], ['cetrioli', 110], ['olive-verdi-nere', 35], ['olio-evo', 10]],
  ];

  const dinners: Array<Array<[string, number]>> = [
    [['uovo-intero', 120], ['spinaci-baby', 110], ['feta-greca', 50], ['pane-senza-glutine', 50], ['olio-evo', 10]],
    [['tempeh-naturale', 110], ['riso-basmati', 65], ['broccoli-cimette', 70], ['olio-infuso-aglio', 10]],
    [['melanzane', 80], ['passata-pomodoro-semplice', 95], ['mozzarella-senza-lattosio', 105], ['parmigiano-reggiano', 20], ['olio-evo', 10]],
    [['tofu-affumicato', 130], ['patate-gialle', 200], ['rucola', 60], ['olio-evo', 12]],
  ];

  const snacks: Array<Array<[string, number]>> = [
    [['gallette-riso', 24], ['burro-arachidi-100', 18], ['banana-poco-matura', 75]],
    [['parmigiano-reggiano', 30], ['noci-sgusciate', 15], ['mandarini-clementine', 125]],
    [['cioccolato-fondente-75', 22], ['kiwi-verde-gold', 140], ['mandorle', 10]],
  ];

  for (let offset = 29; offset >= 0; offset -= 1) {
    const dateKey = shiftDateKey(todayKey, -offset);
    const dt = parseDateKey(dateKey);
    const weekday = dt.getDay(); // 0 Sun, 6 Sat
    const isSunday = weekday === 0;
    const isStackingSampleDay = offset === 3 || offset === 11 || offset === 21;

    const bPlan = breakfasts[offset % breakfasts.length];
    const lPlan = lunches[(offset + 1) % lunches.length];
    const dPlan = dinners[(offset + 2) % dinners.length];
    const sPlan = snacks[offset % snacks.length];

    const entries: LoggedFoodEntry[] = [];
    let idx = 0;

    for (const [fid, g] of bPlan) {
      entries.push(buildDemoEntry(fid, g, 'colazione', dateKey, idx++));
    }
    for (const [fid, g] of lPlan) {
      entries.push(buildDemoEntry(fid, g, 'pranzo', dateKey, idx++));
    }

    if (isSunday) {
      // Relaxed Sunday vegetarian free day
      entries.push(buildDemoEntry('pizza-senza-glutine-senza-lattosio', 300, 'cena', dateKey, idx++));
      entries.push(buildDemoEntry('sorbetto-limone-fragola', 110, 'cena', dateKey, idx++));
    } else if (isStackingSampleDay) {
      // Illustrative FODMAP stacking dinner (e.g. chickpeas + almonds -> GOS stacking)
      entries.push(buildDemoEntry('ceci-scatola-sciacquati', 50, 'cena', dateKey, idx++));
      entries.push(buildDemoEntry('mandorle', 16, 'cena', dateKey, idx++));
      entries.push(buildDemoEntry('riso-basmati', 75, 'cena', dateKey, idx++));
      entries.push(buildDemoEntry('olio-evo', 10, 'cena', dateKey, idx++));
    } else {
      for (const [fid, g] of dPlan) {
        entries.push(buildDemoEntry(fid, g, 'cena', dateKey, idx++));
      }
    }

    for (const [fid, g] of sPlan) {
      entries.push(buildDemoEntry(fid, g, 'spuntini', dateKey, idx++));
    }

    const baseSteps = isSunday
      ? 10400 + (offset % 4) * 450
      : weekday === 6
        ? 9600 + (offset % 3) * 520
        : 6800 + ((offset * 670) % 3600);
    const km = Math.round(((168 * 0.414) / 100000) * baseSteps * 100) / 100;
    const activeKcal = Math.round(0.57 * 63 * km);

    let energy: EnergyLevel = 'sereno';
    let digestive: DigestiveLevel = 'leggero';

    if (isStackingSampleDay) {
      energy = 'scarico';
      digestive = 'gonfio';
    } else if (baseSteps >= 9200) {
      energy = 'al_top';
      digestive = 'leggero';
    } else if (baseSteps >= 7800) {
      energy = 'attivo';
      digestive = 'leggero';
    } else if (offset % 7 === 4) {
      energy = 'sereno';
      digestive = 'cosi_cosi';
    }

    days[dateKey] = {
      date: dateKey,
      entries,
      stepRecord: {
        steps: baseSteps,
        km,
        activeKcal,
        source: 'health',
        syncedAt: `${dateKey}T19:45:00.000Z`,
      },
      waterGlasses: 6 + (offset % 4),
      energy,
      digestive,
      isFreeDay: isSunday,
    };
  }

  return {
    version: 1,
    profile,
    days,
    favoriteFoods: [
      {
        id: 'fav-demo-1',
        name: 'Yogurt greco 0% senza lattosio',
        foodId: 'yogurt-greco-0-senza-lattosio',
        grams: 170,
        portionLabel: '1 vasetto (170g)',
        kcal: 97,
        protein: 17.5,
        carbs: 6.5,
        fat: 0.2,
        fodmap: scaleFodmapProfile(
          FOOD_BY_ID.get('yogurt-greco-0-senza-lattosio')?.fodmapPer100g,
          170
        ),
      },
      {
        id: 'fav-demo-2',
        name: 'Parmigiano Reggiano DOP (30+ mesi)',
        foodId: 'parmigiano-reggiano',
        grams: 30,
        portionLabel: '1 porzione (30g)',
        kcal: 121,
        protein: 9.7,
        carbs: 0,
        fat: 8.9,
        fodmap: { ...ZERO_FODMAP },
      },
    ],
    savedMeals: [
      {
        id: 'saved-colazione-demo',
        name: 'La mia colazione Low-FODMAP',
        defaultMeal: 'colazione',
        items: [
          {
            name: 'Fiocchi d’avena integrali',
            foodId: 'fiocchi-avena',
            grams: 45,
            portionLabel: '45g',
            kcal: 167,
            protein: 5.9,
            carbs: 26.8,
            fat: 3.2,
            fodmap: scaleFodmapProfile(FOOD_BY_ID.get('fiocchi-avena')?.fodmapPer100g, 45),
          },
          {
            name: 'Mirtilli freschi',
            foodId: 'mirtilli',
            grams: 80,
            portionLabel: '80g',
            kcal: 46,
            protein: 0.6,
            carbs: 11.6,
            fat: 0.2,
            fodmap: scaleFodmapProfile(FOOD_BY_ID.get('mirtilli')?.fodmapPer100g, 80),
          },
        ],
      },
    ],
    cachedProducts: [],
    ui: {
      theme: 'light',
      homeWidgets: DEFAULT_HOME_WIDGETS.map((w) => ({ ...w })),
      statsCharts: DEFAULT_STATS_CHARTS.map((c) => ({ ...c })),
    },
  };
}

export function loadActiveStore(todayKey = toDateKey()): {
  demoActive: boolean;
  data: KaloStoreData;
} {
  const demoActive = isDemoModeActive();
  if (demoActive) {
    try {
      const cachedDemo = window.localStorage.getItem(DEMO_DATA_KEY);
      if (cachedDemo) {
        return { demoActive: true, data: sanitizeStoreData(JSON.parse(cachedDemo)) };
      }
    } catch {
      // regenerate clean demo
    }
    const freshDemo = generateDemoStoreData(todayKey);
    saveDemoStoreData(freshDemo);
    return { demoActive: true, data: freshDemo };
  }
  return { demoActive: false, data: loadRealStoreData() };
}

export function saveDemoStoreData(data: KaloStoreData): void {
  try {
    window.localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function setDemoMode(
  enabled: boolean,
  todayKey = toDateKey()
): KaloStoreData {
  try {
    if (enabled) {
      window.localStorage.setItem(DEMO_ACTIVE_KEY, 'true');
      const demo = generateDemoStoreData(todayKey);
      saveDemoStoreData(demo);
      return demo;
    } else {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
      window.localStorage.removeItem(DEMO_DATA_KEY);
      return loadRealStoreData();
    }
  } catch {
    return enabled ? generateDemoStoreData(todayKey) : loadRealStoreData();
  }
}

export function exportBackupJson(data: KaloStoreData): string {
  // Explicitly serialize only KaloStoreData (never includes kalo_gemini_api_key_v1)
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

export function loadGeminiApiKey(): string {
  try {
    return (window.localStorage.getItem(GEMINI_KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveGeminiApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (!trimmed) {
      window.localStorage.removeItem(GEMINI_KEY_STORAGE);
    } else {
      window.localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
    }
  } catch {
    // ignore
  }
}
