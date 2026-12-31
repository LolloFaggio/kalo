import { beforeEach, describe, expect, it } from 'vitest';
import {
  parseHealthNumber,
  parseHealthSyncParams,
} from '../lib/healthParser';
import {
  calculateBMR,
  calculateDaySummary,
  calculateFoodNutrition,
  calculateWeeklySummary,
  estimateStepMetrics,
} from '../lib/calorieEngine';
import {
  analyzeIngredientsFodmap,
  evaluateFodmapProfile,
  evaluateMealFodmap,
  FODMAP_SUBGROUPS,
  scaleFodmapProfile,
} from '../lib/fodmapEngine';
import { ITALIAN_FOODS, searchItalianFoods } from '../data/italianFoods';
import {
  ALL_RECIPES,
  computeScaledRecipe,
} from '../data/recipes';
import { FOOD_MAP } from '../data/recipeKit';
import {
  buildCustomRecipe,
  enforceLowFodmapGrams,
  ingredientFamily,
  lowFodmapMaxGrams,
  matchRecipesToPantry,
  QUICK_PANTRY_IDS,
} from '../lib/pantry';
import { cleanOffBrand, mapOffProduct } from '../lib/openFoodFacts';
import { SPINTA_MESSAGES_POOL } from '../data/dailySpinte';
import {
  createDefaultStoreData,
  exportBackupJson,
  LEGACY_STORAGE_KEYS,
  loadRealStoreData,
  parseImportedBackupJson,
  purgeLegacyStorage,
  sanitizeStoreData,
  saveRealStoreData,
  STORAGE_KEY,
} from '../lib/storage';
import {
  ACCESS_STORAGE_KEY,
  buildDirectStepsSyncUrl,
  KALO_API_BASE,
  loadAccessToken,
  loadLastCloudStepsTs,
  mapAiItems,
  saveAccessToken,
  saveLastCloudStepsTs,
} from '../lib/kaloCloud';
import type { LoggedFoodEntry, UserProfile } from '../types/kalo';

describe('1. parseHealthNumber & URL Health Sync Parser', () => {
  it('parses Italian thousands dots, decimal commas, non-breaking spaces, and units cleanly', () => {
    expect(parseHealthNumber('7.420')).toBe(7420);
    expect(parseHealthNumber('7420')).toBe(7420);
    expect(parseHealthNumber('12.350 passi')).toBe(12350);
    expect(parseHealthNumber('1.234.567')).toBe(1234567);
    expect(parseHealthNumber('5,42')).toBe(5.42);
    expect(parseHealthNumber('5,4 km')).toBe(5.4);
    expect(parseHealthNumber('312 kcal')).toBe(312);
    expect(parseHealthNumber('312,5 kcal')).toBe(312.5);
    expect(parseHealthNumber('1.240,75 kcal')).toBe(1240.75);
    expect(parseHealthNumber('0,75 km')).toBe(0.75);
    expect(parseHealthNumber('0.750')).toBe(0.75);
    expect(parseHealthNumber('8\u00A0420 passi')).toBe(8420);
    expect(parseHealthNumber('0')).toBe(0);
  });

  it('rejects empty, negative, or invalid inputs without ever producing NaN or negative values', () => {
    const dirtyInputs: unknown[] = [
      '',
      '   ',
      '-10',
      '−15,4 km',
      '-0.5',
      'abc',
      'kcal',
      '12abc34',
      null,
      undefined,
      NaN,
      -42,
      Infinity,
    ];

    for (const input of dirtyInputs) {
      const result = parseHealthNumber(input);
      expect(result).toBeNull();
    }
  });

  it('extracts URL health sync parameters accurately', () => {
    const parsed = parseHealthSyncParams(
      '?steps=7.420&km=5,42&kcal=285,4&date=2026-12-30',
      '2026-12-01'
    );
    expect(parsed).toEqual({
      date: '2026-12-30',
      steps: 7420,
      km: 5.42,
      activeKcal: 285,
    });

    expect(parseHealthSyncParams('?steps=abc', '2026-12-30')).toBeNull();
    expect(parseHealthSyncParams('?steps=-500', '2026-12-30')).toBeNull();
  });
});

describe('2. calorieEngine (Mifflin-St Jeor, Steps, Dynamic Budget, Weekly Summary)', () => {
  const maleProfile: UserProfile = {
    sex: 'male',
    age: 30,
    weightKg: 75,
    heightCm: 180,
    dietPreference: 'vegetarian',
    lowFodmapMode: true,
    activityLevel: 'sedentary',
    goalPreset: 'mild_deficit',
    customBudgetKcal: 2000,
    stepsGoal: 8000,
    weeklyFreeDays: 1,
    includeStepCaloriesInBudget: true,
    onboarded: true,
  };

  const femaleProfile: UserProfile = {
    ...maleProfile,
    sex: 'female',
    age: 32,
    weightKg: 62,
    heightCm: 166,
  };

  it('computes exact Mifflin-St Jeor BMR for men and women', () => {
    // Male: 10*75 + 6.25*180 - 5*30 + 5 = 750 + 1125 - 150 + 5 = 1730
    expect(calculateBMR(maleProfile)).toBe(1730);
    // Female: 10*62 + 6.25*166 - 5*32 - 161 = 620 + 1037.5 - 160 - 161 = 1336.5 -> 1337
    expect(calculateBMR(femaleProfile)).toBe(1337);
  });

  it('estimates stride distance (km) and active kcal from steps accurately', () => {
    // km = 180 * 0.414 / 100000 * 10000 = 7.452 -> 7.45 km
    // activeKcal = round(0.57 * 75 * 7.452) = round(318.573) = 319 kcal
    const est = estimateStepMetrics(10000, 180, 75);
    expect(est.steps).toBe(10000);
    expect(est.km).toBe(7.45);
    expect(est.activeKcal).toBe(319);
  });

  it('calculates daily budget dynamically with and without step calories and honors Apple Health badge', () => {
    const dayWithHealthSteps = {
      date: '2026-12-30',
      entries: [
        {
          id: 'e1',
          meal: 'pranzo' as const,
          name: 'Risotto allo zafferano',
          kcal: 550,
          protein: 14,
          carbs: 88,
          fat: 14,
          createdAt: '2026-12-30T12:30:00Z',
        },
      ],
      stepRecord: {
        steps: 8000,
        km: 5.8,
        activeKcal: 260,
        source: 'health' as const,
      },
      waterGlasses: 6,
    };

    const summaryWithSteps = calculateDaySummary(dayWithHealthSteps, maleProfile);
    // BaseBurn = Math.round(1730 * 1.15) = 1989
    // mild_deficit (-300) => baseTarget = 1689
    // includeStepCaloriesInBudget = true => dailyBudget = 1689 + 260 = 1949
    expect(summaryWithSteps.stepBadge).toBe('da Salute');
    expect(summaryWithSteps.tdee).toBe(1989 + 260);
    expect(summaryWithSteps.dailyBudget).toBe(1949);
    expect(summaryWithSteps.remainingKcal).toBe(1949 - 550);
    expect(summaryWithSteps.netEnergyBalance).toBe(550 - 2249);

    const summaryWithoutSteps = calculateDaySummary(dayWithHealthSteps, {
      ...maleProfile,
      includeStepCaloriesInBudget: false,
    });
    expect(summaryWithoutSteps.dailyBudget).toBe(1689);
    expect(summaryWithoutSteps.tdee).toBe(2249);

    // Manual steps use "stimate" badge
    const summaryManual = calculateDaySummary(
      {
        ...dayWithHealthSteps,
        stepRecord: { steps: 10000, source: 'manual' },
      },
      maleProfile
    );
    expect(summaryManual.stepBadge).toBe('stimate');
    expect(summaryManual.stepKcal).toBe(319);
  });

  it('computes 7-day weekly anti-guilt summary and lifts deficit on Giorno Libero', () => {
    const weekKeys = [
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ];
    const daysMap = {
      '2026-12-27': {
        date: '2026-12-27',
        isFreeDay: true,
        waterGlasses: 8,
        entries: [
          {
            id: 'pizza-1',
            meal: 'cena' as const,
            name: 'Pizza',
            kcal: 950,
            protein: 32,
            carbs: 110,
            fat: 28,
            createdAt: '2026-12-27T20:00:00Z',
          },
        ],
      },
    };
    const weekly = calculateWeeklySummary(weekKeys, daysMap, maleProfile);
    expect(weekly.days).toHaveLength(7);
    expect(weekly.freeDaysUsed).toBe(1);
    // Free day gets maintenance baseBurn (1989) instead of deficit (1689)
    expect(weekly.days[6].dailyBudget).toBe(1989);
    expect(weekly.days[0].dailyBudget).toBe(1689);
    expect(weekly.weeklyBudget).toBe(1689 * 6 + 1989);
  });
});

describe('3. fodmapEngine (6 Subgroups Gram Scaling, Meal Stacking, Ingredient Scanner)', () => {
  it('scales FODMAP load proportionally to grams across the 6 subgroups', () => {
    const almondFood = ITALIAN_FOODS.find((f) => f.id === 'mandorle')!;
    expect(almondFood).toBeDefined();

    // 12g almonds (10 almonds): GOS = 0.48 -> Low (< 0.70)
    const at12g = calculateFoodNutrition(almondFood, 'grams', 12);
    expect(evaluateFodmapProfile(at12g.fodmap).level).toBe('low');

    // 20g almonds: GOS = 0.80 -> Moderate (0.70..0.99)
    const at20g = calculateFoodNutrition(almondFood, 'grams', 20);
    expect(evaluateFodmapProfile(at20g.fodmap).level).toBe('moderate');

    // 30g almonds: GOS = 1.20 -> High (>= 1.0)
    const at30g = calculateFoodNutrition(almondFood, 'grams', 30);
    expect(evaluateFodmapProfile(at30g.fodmap).level).toBe('high');
  });

  it('detects FODMAP Stacking when two individually green items exceed 1.0 in the same meal', () => {
    const chickpeas = ITALIAN_FOODS.find(
      (f) => f.id === 'ceci-scatola-sciacquati'
    )!;
    const almonds = ITALIAN_FOODS.find((f) => f.id === 'mandorle')!;

    // 42g rinsed chickpeas -> GOS ~ 0.596 (Green / Low)
    const cNut = calculateFoodNutrition(chickpeas, 'grams', 42);
    expect(evaluateFodmapProfile(cNut.fodmap).level).toBe('low');

    // 13g almonds -> GOS = 0.52 (Green / Low)
    const aNut = calculateFoodNutrition(almonds, 'grams', 13);
    expect(evaluateFodmapProfile(aNut.fodmap).level).toBe('low');

    const mealEntries: LoggedFoodEntry[] = [
      {
        id: 'item-1',
        meal: 'pranzo',
        name: chickpeas.name,
        grams: 42,
        kcal: cNut.kcal,
        protein: cNut.protein,
        carbs: cNut.carbs,
        fat: cNut.fat,
        fodmap: cNut.fodmap,
        createdAt: '2026-12-30T13:00:00Z',
      },
      {
        id: 'item-2',
        meal: 'pranzo',
        name: almonds.name,
        grams: 13,
        kcal: aNut.kcal,
        protein: aNut.protein,
        carbs: aNut.carbs,
        fat: aNut.fat,
        fodmap: aNut.fodmap,
        createdAt: '2026-12-30T13:05:00Z',
      },
    ];

    const report = evaluateMealFodmap(mealEntries);
    expect(report.hasStacking).toBe(true);
    expect(report.evaluation.level).toBe('high');
    expect(report.stackingAlerts).toHaveLength(1);
    expect(report.stackingAlerts[0].subgroup).toBe('gos');
    expect(report.stackingAlerts[0].isPureStacking).toBe(true);
    expect(report.stackingAlerts[0].contributors).toHaveLength(2);
  });

  it('analyzes Italian packaged ingredient lists including hidden triggers and safe exceptions', () => {
    // Hidden triggers: inulin, onion powder, wheat, sorbitol
    const highBar = analyzeIngredientsFodmap(
      'Farina di frumento, fiocchi di avena, inulina da radice di cicoria, edulcorante: sorbitolo (E420), cipolla disidratata, miele.'
    );
    expect(highBar.level).toBe('high');
    expect(highBar.subgroups).toContain('fructans');
    expect(highBar.subgroups).toContain('sorbitol');
    expect(highBar.subgroups).toContain('fructose');

    // Safe exception 1: Lactose-free dairy
    const delactosedYogurt = analyzeIngredientsFodmap(
      'Latte intero pastorizzato senza lattosio (<0,01% lattosio), fermenti lattici vivi.',
      'Yogurt Bianco Senza Lattosio'
    );
    expect(delactosedYogurt.level).toBe('low');
    expect(delactosedYogurt.subgroups).not.toContain('lactose');

    // Safe exception 2: Garlic-infused olive oil & cocoa butter
    const safeSnack = analyzeIngredientsFodmap(
      'Riso integrale, olio extravergine di oliva aromatizzato all’aglio, sale marino, burro di cacao.'
    );
    expect(safeSnack.level).toBe('low');
    expect(safeSnack.triggers).toHaveLength(0);
  });
});

describe('4. Offline Fresh Food DB (900+) & Vegetarian Recipes (30+ / 20+ Low-FODMAP) Integrity', () => {
  it('contains 900+ Italian foods & dishes with valid numbers, unique IDs, and zero NaN', () => {
    expect(ITALIAN_FOODS.length).toBeGreaterThanOrEqual(900);

    const ids = new Set<string>();
    for (const food of ITALIAN_FOODS) {
      expect(ids.has(food.id)).toBe(false);
      ids.add(food.id);

      expect(food.name.length).toBeGreaterThan(1);
      expect(Number.isFinite(food.kcalPer100g)).toBe(true);
      expect(food.kcalPer100g).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(food.proteinPer100g)).toBe(true);
      expect(Number.isFinite(food.carbsPer100g)).toBe(true);
      expect(Number.isFinite(food.fatPer100g)).toBe(true);
      expect(food.portionGrams).toBeGreaterThan(0);

      const calc = calculateFoodNutrition(food, 'portions', 1);
      expect(Number.isNaN(calc.kcal)).toBe(false);
      expect(calc.grams).toBe(food.portionGrams);

      for (const sg of FODMAP_SUBGROUPS) {
        const val = food.fodmapPer100g[sg];
        expect(Number.isFinite(val)).toBe(true);
        expect(val).toBeGreaterThanOrEqual(0);
      }
    }

    // Vegetarian filter excludes omnivore items
    const vegResults = searchItalianFoods('', { dietPreference: 'vegetarian' });
    expect(vegResults.length).toBeGreaterThanOrEqual(800);
    expect(vegResults.every((f) => f.vegetarian)).toBe(true);
  });

  it('contains at least 30 vegetarian recipes, with >= 20 verified strictly Low-FODMAP (< 0.70 across all 6 subgroups)', () => {
    const vegetarianRecipes = ALL_RECIPES.filter((r) => r.vegetarian);
    expect(vegetarianRecipes.length).toBeGreaterThanOrEqual(30);

    const lowFodmapRecipes = vegetarianRecipes.filter(
      (r) => r.strictLowFodmap
    );
    expect(lowFodmapRecipes.length).toBeGreaterThanOrEqual(20);

    for (const recipe of ALL_RECIPES) {
      const scaled = computeScaledRecipe(recipe, 1);
      expect(scaled.kcal).toBeGreaterThan(50);
      expect(Number.isNaN(scaled.kcal)).toBe(false);
      expect(Number.isNaN(scaled.protein)).toBe(false);
      expect(scaled.ingredients.length).toBeGreaterThanOrEqual(2);

      if (recipe.strictLowFodmap) {
        expect(scaled.fodmapEval.level).toBe('low');
        expect(scaled.fodmapEval.maxLoad).toBeLessThan(0.7);
      }
    }

    expect(SPINTA_MESSAGES_POOL.length).toBeGreaterThanOrEqual(24);
    // Log exact count for verification
    console.info(
      `[Kalo Catalog] Offline foods: ${ITALIAN_FOODS.length}, Vegetarian: ${
        ITALIAN_FOODS.filter((f) => f.vegetarian).length
      }`
    );
  });

  it('offers a complete cookbook: meat & fish recipes, correct diet flags, every filter combination populated', () => {
    expect(ALL_RECIPES.length).toBeGreaterThanOrEqual(70);
    expect(new Set(ALL_RECIPES.map((r) => r.id)).size).toBe(ALL_RECIPES.length);

    const nonVegetarian = ALL_RECIPES.filter((r) => !r.vegetarian);
    expect(nonVegetarian.length).toBeGreaterThanOrEqual(30);
    expect(nonVegetarian.filter((r) => r.strictLowFodmap).length).toBeGreaterThanOrEqual(20);

    for (const recipe of ALL_RECIPES) {
      const foods = recipe.ingredients.map((i) => FOOD_MAP.get(i.foodId ?? ''));
      const hasMeatOrFish = foods.some((f) => f && !f.vegetarian);
      expect(recipe.vegetarian).toBe(!hasMeatOrFish);
      if (recipe.vegan) expect(recipe.vegetarian).toBe(true);
    }

    for (const meal of ['colazione', 'pranzo', 'cena', 'spuntini'] as const) {
      const forMeal = ALL_RECIPES.filter((r) => r.mealTypes.includes(meal));
      expect(forMeal.some((r) => r.vegetarian && r.strictLowFodmap)).toBe(true);
      expect(forMeal.some((r) => !r.vegetarian && r.strictLowFodmap)).toBe(true);
    }
  });

  it('maps Open Food Facts Search-a-licious v3 hits (4M+ catalog) cleanly with brand normalization and FODMAP triggers', () => {
    expect(cleanOffBrand(['xx:mulino-bianco', 'en:barilla'])).toBe(
      'Mulino Bianco'
    );
    expect(cleanOffBrand('xx:fage')).toBe('Fage');

    const mapped = mapOffProduct({
      code: '8000500310397',
      brands: ['xx:nutella', 'xx:ferrero'],
      product_name_it: 'Nutella Biscuits',
      serving_quantity: 28,
      serving_size: '2 biscotti (28 g)',
      ingredients_text_it:
        'Crema alle _NOCCIOLE_ e al cacao 40% (zucchero, olio di palma, nocciole, _LATTE_ scremato in polvere), farina di _FRUMENTO_.',
      nutriments: {
        'energy-kcal_100g': 515,
        proteins_100g: 7.9,
        carbohydrates_100g: 63.3,
        fat_100g: 24.8,
      },
    });

    expect(mapped).not.toBeNull();
    expect(mapped?.brand).toBe('Nutella');
    expect(mapped?.portionGrams).toBe(28);
    expect(mapped?.detectedTriggers).toContain('Frumento / Grano');
    expect(mapped?.detectedTriggers).toContain('Lattosio / Siero di latte');
  });
});

describe('5. Safe Storage, Corrupt Data Recovery, No Demo & Private Access', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('purges legacy demo data and old Gemini keys without touching real user data', () => {
    const realStore = createDefaultStoreData();
    realStore.profile.onboarded = true;
    realStore.profile.weightKg = 68.5;
    realStore.days['2026-12-30'] = {
      date: '2026-12-30',
      waterGlasses: 7,
      entries: [
        {
          id: 'real-meal-1',
          meal: 'colazione',
          name: 'La mia colazione vera',
          kcal: 380,
          protein: 18,
          carbs: 48,
          fat: 11,
          fodmap: scaleFodmapProfile(undefined, 0),
          createdAt: '2026-12-30T08:00:00Z',
        },
      ],
    };
    saveRealStoreData(realStore);
    window.localStorage.setItem('kalo_demo_active_v1', 'true');
    window.localStorage.setItem('kalo_demo_data_v1', '{"days":{}}');
    window.localStorage.setItem('kalo_gemini_api_key_v1', 'AIzaSyOldKey');

    purgeLegacyStorage();

    for (const key of LEGACY_STORAGE_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
    const real = loadRealStoreData();
    expect(real.profile.weightKg).toBe(68.5);
    expect(real.days['2026-12-30'].waterGlasses).toBe(7);
    expect(real.days['2026-12-30'].entries[0].name).toBe('La mia colazione vera');
  });

  it('keeps FODMAP tracking always on, even for old data that had it disabled', () => {
    const sanitized = sanitizeStoreData({ profile: { lowFodmapMode: false } });
    expect(sanitized.profile.lowFodmapMode).toBe(true);
    expect(createDefaultStoreData().profile.lowFodmapMode).toBe(true);
  });

  it('stores the device access token safely and never exports it in backups', () => {
    expect(loadAccessToken()).toBe('');
    window.localStorage.setItem(ACCESS_STORAGE_KEY, '{broken');
    expect(loadAccessToken()).toBe('');
    window.localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify({ token: 'not-a-token' }));
    expect(loadAccessToken()).toBe('');

    const token = '3f2b8c1e-aaaa-bbbb-cccc-1234567890ab.1798623000000.SIGNATURE_abc';
    saveAccessToken(token);
    expect(loadAccessToken()).toBe(token);

    const backupText = exportBackupJson(loadRealStoreData());
    expect(backupText).not.toContain('SIGNATURE_abc');
    expect(backupText).not.toContain(ACCESS_STORAGE_KEY);

    saveAccessToken('');
    expect(loadAccessToken()).toBe('');
  });

  it('maps AI dish items into safe entries with valid FODMAP subgroups only', () => {
    const items = mapAiItems([
      {
        name: 'Pasta con ceci',
        grams: 9999,
        kcal: -5,
        protein: 12.34,
        carbs: 60,
        fat: 'x',
        fodmapLevel: 'high',
        fodmapSubgroups: ['gos', 'fructans', 'bogus'],
      },
      { name: '', fodmapLevel: 'weird' },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0].grams).toBe(1500);
    expect(items[0].kcal).toBe(0);
    expect(items[0].protein).toBe(12.3);
    expect(items[0].fat).toBe(0);
    expect(items[0].fodmapSubgroups).toEqual(['gos', 'fructans']);
    expect(items[0].fodmap.gos).toBeGreaterThan(1);
    expect(items[1].name).toBe('Pietanza 2');
    expect(items[1].fodmapLevel).toBe('low');
  });

  it('recovers gracefully from corrupted localStorage and round-trips JSON backups', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupted_json!!!');
    const recovered = loadRealStoreData();
    expect(recovered.version).toBe(1);
    expect(recovered.profile.stepsGoal).toBeGreaterThan(0);

    const dirtySanitized = sanitizeStoreData({
      profile: { age: 'not-a-number', weightKg: -50, sex: 'invalid' },
      days: { 'bad-date': {}, '2026-12-30': { waterGlasses: 999 } },
    });
    expect(dirtySanitized.profile.weightKg).toBeGreaterThanOrEqual(35);
    expect(dirtySanitized.days['bad-date']).toBeUndefined();
    expect(dirtySanitized.days['2026-12-30'].waterGlasses).toBe(30);

    const backupText = exportBackupJson(recovered);
    const reimported = parseImportedBackupJson(backupText);
    expect(reimported.version).toBe(1);
    expect(reimported.profile.onboarded).toBe(true);
  });
});

describe('8. Cosa ho in casa (dispensa e ricette su misura)', () => {
  it('treats equivalent pantry items as the same family', () => {
    expect(ingredientFamily('pasta-semola-grano')).toBe(ingredientFamily('pasta-senza-glutine-mais-riso'));
    expect(ingredientFamily('uovo-intero')).toBe(ingredientFamily('tuorlo-uovo'));
    expect(ingredientFamily('parmigiano-reggiano')).toBe(ingredientFamily('grana-padano'));
    expect(ingredientFamily('petto-pollo')).not.toBe(ingredientFamily('fesa-tacchino'));
    expect(QUICK_PANTRY_IDS.length).toBeGreaterThanOrEqual(20);
  });

  it('finds cookbook recipes you can already cook, best matches first', () => {
    const pantry = {
      items: ['pasta-semola-grano', 'uovo-intero', 'coppa-pancetta-guanciale', 'pecorino-romano'],
      staples: true,
    };
    const matches = matchRecipesToPantry(ALL_RECIPES, pantry);
    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].missing).toHaveLength(0);
    expect(matches.slice(0, 2).map((m) => m.recipe.id)).toContain('carbonara-classica');
    for (const m of matches) expect(m.have / m.total).toBeGreaterThanOrEqual(0.6);
    expect(matchRecipesToPantry(ALL_RECIPES, { items: [], staples: true })).toHaveLength(0);
  });

  it('rebuilds generated recipes with database nutrition and honest FODMAP/diet flags', () => {
    const recipe = buildCustomRecipe({
      id: 'mia-test',
      title: 'Frittata di zucchine',
      subtitle: '',
      mealTypes: ['cena'],
      prepMinutes: 15,
      ingredients: [
        { foodId: 'uovo-intero', grams: 120 },
        { foodId: 'zucchine', grams: 60 },
        { foodId: 'olio-evo', grams: 8 },
        { foodId: 'id-inesistente', grams: 50 },
      ],
      steps: ['Sbatti le uova.', 'Cuoci con le zucchine.'],
      tip: 'Coperchio per farla alta.',
      createdAt: new Date().toISOString(),
    });
    expect(recipe).not.toBeNull();
    expect(recipe!.ingredients).toHaveLength(3);
    expect(recipe!.vegetarian).toBe(true);
    expect(recipe!.vegan).toBe(false);
    expect(recipe!.strictLowFodmap).toBe(true);
    expect(recipe!.custom).toBe(true);
    expect(computeScaledRecipe(recipe!, 1).kcal).toBe(
      recipe!.ingredients.reduce((a, i) => a + i.kcal, 0)
    );

    const garlicky = buildCustomRecipe({
      ...recipe!,
      id: 'mia-aglio',
      ingredients: [
        { foodId: 'pasta-semola-grano', grams: 90 },
        { foodId: 'aglio-fresco', grams: 6 },
      ],
      steps: ['Cuoci.'],
      createdAt: new Date().toISOString(),
    });
    expect(garlicky!.strictLowFodmap).toBe(false);
    expect(garlicky!.fodmapNote).toMatch(/fruttani/i);

    const fixed = enforceLowFodmapGrams({
      ...recipe!,
      ingredients: [
        { foodId: 'zucchine', grams: 300 },
        { foodId: 'aglio-fresco', grams: 6 },
        { foodId: 'uovo-intero', grams: 100 },
      ],
      steps: ['Cuoci.'],
      createdAt: new Date().toISOString(),
    });
    const zucchine = fixed.ingredients.find((i) => i.foodId === 'zucchine')!;
    expect(zucchine.grams).toBe(lowFodmapMaxGrams(FOOD_MAP.get('zucchine')!));
    expect(fixed.ingredients.some((i) => i.foodId === 'aglio-fresco')).toBe(false);
  });

  it('sanitizes pantry and saved recipes from storage', () => {
    const data = sanitizeStoreData({
      pantry: { items: ['zucchine', 'zucchine', 42, 'DROP TABLE'], staples: false },
      customRecipes: [
        { id: 'mia-1', title: 'Ok', mealTypes: ['cena', 'merenda'], ingredients: [{ foodId: 'uovo-intero', grams: 100 }, { foodId: 'zucchine', grams: 60 }], steps: ['a'] },
        { id: 'mia-2', title: 'Rotta', ingredients: [{ foodId: 'uovo-intero', grams: 100 }] },
        'spazzatura',
      ],
    });
    expect(data.pantry).toEqual({ items: ['zucchine'], staples: false });
    expect(data.customRecipes).toHaveLength(1);
    expect(data.customRecipes[0].mealTypes).toEqual(['cena']);
    expect(createDefaultStoreData().pantry).toEqual({ items: [], staples: true });
  });

  it('builds a clean personal Shortcuts steps sync URL and tracks sync timestamps', () => {
    const url = buildDirectStepsSyncUrl('dev-12345678.1700000000000.sig_abc');
    expect(url).toBe(
      `${KALO_API_BASE}/steps?t=dev-12345678.1700000000000.sig_abc&steps=PASSI`
    );

    window.localStorage.clear();
    expect(loadLastCloudStepsTs()).toBe(0);
    saveLastCloudStepsTs(1798719000123);
    expect(loadLastCloudStepsTs()).toBe(1798719000123);
  });
});

