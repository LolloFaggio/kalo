import type {
  ActivityLevel,
  DayLog,
  FodmapProfile,
  FoodItem,
  GoalPreset,
  MealType,
  StepRecord,
  UserProfile,
} from '../types/kalo';
import {
  evaluateMealFodmap,
  scaleFodmapProfile,
  sumFodmapProfiles,
  ZERO_FODMAP,
  type MealFodmapReport,
} from './fodmapEngine';

export const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.15,
  light: 1.25,
  moderate: 1.35,
  active: 1.48,
};

export const ACTIVITY_LABELS: Record<
  ActivityLevel,
  { label: string; description: string }
> = {
  sedentary: {
    label: 'Sedentario',
    description: 'Lavoro da scrivania o studio, movimenti quotidiani leggeri',
  },
  light: {
    label: 'Leggero',
    description: 'Spesso in piedi o commissioni attive durante il giorno',
  },
  moderate: {
    label: 'Moderato',
    description: 'Giornate dinamiche o 2–3 sessioni di attività a settimana',
  },
  active: {
    label: 'Attivo',
    description: 'Lavoro fisico o allenamento regolare 4+ volte a settimana',
  },
};

export const GOAL_ADJUSTMENTS: Record<GoalPreset, number> = {
  mild_deficit: -300,
  strong_deficit: -500,
  maintenance: 0,
  light_surplus: 250,
  custom: 0,
};

export const GOAL_LABELS: Record<
  GoalPreset,
  { label: string; tag: string; description: string }
> = {
  mild_deficit: {
    label: 'Deficit dolce',
    tag: '−300 kcal',
    description: 'Dimagrimento graduale e sostenibile, senza fame nervosa',
  },
  strong_deficit: {
    label: 'Deficit deciso',
    tag: '−500 kcal',
    description: 'Passo più marcato mantenendo equilibrio ed energia',
  },
  maintenance: {
    label: 'Mantenimento',
    tag: '0 kcal',
    description: 'Nutri il tuo corpo in pari con ciò che consumi davvero',
  },
  light_surplus: {
    label: 'Surplus leggero',
    tag: '+250 kcal',
    description: 'Supporto gentile per tono muscolare, sport ed energia',
  },
  custom: {
    label: 'Budget manuale',
    tag: 'Personalizzato',
    description: 'Scegli tu il valore esatto di calorie giornaliere',
  },
};

export const MIN_SAFE_BUDGET_KCAL = 1200;

/**
 * Mifflin-St Jeor Basal Metabolic Rate (BMR):
 * Uomo:  10 * peso + 6.25 * altezza - 5 * età + 5
 * Donna: 10 * peso + 6.25 * altezza - 5 * età - 161
 */
export function calculateBMR(
  profile: Pick<UserProfile, 'sex' | 'weightKg' | 'heightCm' | 'age'>
): number {
  const base =
    10 * profile.weightKg + 6.25 * profile.heightCm - 5 * profile.age;
  const sexOffset = profile.sex === 'male' ? 5 : -161;
  return Math.max(800, Math.round(base + sexOffset));
}

/**
 * Base daily expenditure (resting + lifestyle NEAT/TEF excluding tracked walking steps).
 */
export function calculateBaseBurn(
  profile: Pick<
    UserProfile,
    'sex' | 'weightKg' | 'heightCm' | 'age' | 'activityLevel'
  >
): number {
  const bmr = calculateBMR(profile);
  const mult = ACTIVITY_MULTIPLIERS[profile.activityLevel] ?? 1.15;
  return Math.round(bmr * mult);
}

/**
 * Estimates walking distance (km) from stride length (height_cm * 0.414 / 100000 * steps)
 * and active calories burned (0.57 * weight_kg * km).
 */
export function estimateStepMetrics(
  steps: number,
  heightCm: number,
  weightKg: number
): { steps: number; km: number; activeKcal: number } {
  const safeSteps = Math.max(0, Math.round(steps));
  const rawKm = ((heightCm * 0.414) / 100000) * safeSteps;
  const km = Math.round(rawKm * 100) / 100;
  const activeKcal = Math.max(0, Math.round(0.57 * weightKg * rawKm));
  return { steps: safeSteps, km, activeKcal };
}

export interface ResolvedStepMetrics {
  steps: number;
  km: number;
  activeKcal: number;
  badge: 'da Salute' | 'stimate';
  source: 'health' | 'manual';
  syncedAt?: string;
}

export function resolveStepMetrics(
  stepRecord: StepRecord | undefined,
  profile: Pick<UserProfile, 'heightCm' | 'weightKg'>
): ResolvedStepMetrics {
  if (
    !stepRecord ||
    (stepRecord.steps <= 0 && !stepRecord.activeKcal && !stepRecord.km)
  ) {
    return {
      steps: 0,
      km: 0,
      activeKcal: 0,
      badge: stepRecord?.source === 'health' ? 'da Salute' : 'stimate',
      source: stepRecord?.source ?? 'manual',
      syncedAt: stepRecord?.syncedAt,
    };
  }

  const estimated = estimateStepMetrics(
    stepRecord.steps,
    profile.heightCm,
    profile.weightKg
  );

  const hasHealthKcal =
    stepRecord.source === 'health' &&
    typeof stepRecord.activeKcal === 'number' &&
    stepRecord.activeKcal >= 0;

  const hasHealthKm =
    stepRecord.source === 'health' &&
    typeof stepRecord.km === 'number' &&
    stepRecord.km >= 0;

  const km = hasHealthKm ? Math.round(stepRecord.km! * 100) / 100 : estimated.km;
  const activeKcal = hasHealthKcal
    ? Math.round(stepRecord.activeKcal!)
    : hasHealthKm
      ? Math.max(0, Math.round(0.57 * profile.weightKg * km))
      : estimated.activeKcal;

  return {
    steps: estimated.steps,
    km,
    activeKcal,
    badge: hasHealthKcal ? 'da Salute' : 'stimate',
    source: stepRecord.source,
    syncedAt: stepRecord.syncedAt,
  };
}

export interface CalculatedNutrition {
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmap: FodmapProfile;
}

export function calculateFoodNutrition(
  food: Pick<
    FoodItem,
    | 'kcalPer100g'
    | 'proteinPer100g'
    | 'carbsPer100g'
    | 'fatPer100g'
    | 'portionGrams'
  > & { fodmapPer100g?: FodmapProfile },
  mode: 'grams' | 'portions',
  amount: number
): CalculatedNutrition {
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const grams =
    mode === 'portions'
      ? Math.round(safeAmount * food.portionGrams * 10) / 10
      : Math.round(safeAmount * 10) / 10;

  const factor = grams / 100;
  return {
    grams,
    kcal: Math.round(food.kcalPer100g * factor),
    protein: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbs: Math.round(food.carbsPer100g * factor * 10) / 10,
    fat: Math.round(food.fatPer100g * factor * 10) / 10,
    fodmap: food.fodmapPer100g
      ? scaleFodmapProfile(food.fodmapPer100g, grams)
      : { ...ZERO_FODMAP },
  };
}

export interface DayCalorieSummary {
  date: string;
  bmr: number;
  baseBurn: number;
  steps: number;
  km: number;
  stepKcal: number;
  stepBadge: 'da Salute' | 'stimate';
  stepSource: 'health' | 'manual';
  syncedAt?: string;
  tdee: number;
  baseBudgetWithoutSteps: number;
  dailyBudget: number;
  consumedKcal: number;
  remainingKcal: number;
  netEnergyBalance: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  macroTargets: {
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  byMeal: Record<MealType, number>;
  fodmapByMeal: Record<MealType, MealFodmapReport>;
  fodmapDayTotals: FodmapProfile;
  hasAnyStacking: boolean;
  isFreeDay: boolean;
  hasFoodEntries: boolean;
}

const ALL_MEALS: MealType[] = ['colazione', 'pranzo', 'cena', 'spuntini'];

export function calculateDaySummary(
  dayLog: DayLog | undefined,
  profile: UserProfile,
  fallbackDate = ''
): DayCalorieSummary {
  const bmr = calculateBMR(profile);
  const baseBurn = calculateBaseBurn(profile);
  const stepMetrics = resolveStepMetrics(dayLog?.stepRecord, profile);
  const tdee = baseBurn + stepMetrics.activeKcal;
  const isFreeDay = Boolean(dayLog?.isFreeDay);

  let baseBudgetWithoutSteps: number;
  if (isFreeDay) {
    baseBudgetWithoutSteps =
      profile.goalPreset === 'custom'
        ? Math.max(profile.customBudgetKcal, baseBurn)
        : baseBurn;
  } else if (profile.goalPreset === 'custom') {
    baseBudgetWithoutSteps = Math.max(
      MIN_SAFE_BUDGET_KCAL,
      Math.round(profile.customBudgetKcal)
    );
  } else {
    const adjustment = GOAL_ADJUSTMENTS[profile.goalPreset] ?? 0;
    baseBudgetWithoutSteps = Math.max(
      MIN_SAFE_BUDGET_KCAL,
      baseBurn + adjustment
    );
  }

  const dailyBudget = profile.includeStepCaloriesInBudget
    ? baseBudgetWithoutSteps + stepMetrics.activeKcal
    : baseBudgetWithoutSteps;

  const byMeal: Record<MealType, number> = {
    colazione: 0,
    pranzo: 0,
    cena: 0,
    spuntini: 0,
  };

  let consumedKcal = 0;
  let proteinG = 0;
  let carbsG = 0;
  let fatG = 0;

  const entries = dayLog?.entries ?? [];
  for (const entry of entries) {
    const kcal = Math.max(0, Math.round(entry.kcal || 0));
    consumedKcal += kcal;
    proteinG += Math.max(0, entry.protein || 0);
    carbsG += Math.max(0, entry.carbs || 0);
    fatG += Math.max(0, entry.fat || 0);
    if (entry.meal in byMeal) {
      byMeal[entry.meal] += kcal;
    }
  }

  const fodmapByMeal = {} as Record<MealType, MealFodmapReport>;
  for (const meal of ALL_MEALS) {
    fodmapByMeal[meal] = evaluateMealFodmap(
      entries.filter((e) => e.meal === meal)
    );
  }

  const fodmapDayTotals = sumFodmapProfiles(
    ALL_MEALS.map((m) => fodmapByMeal[m].totals)
  );
  const hasAnyStacking = ALL_MEALS.some((m) => fodmapByMeal[m].hasStacking);

  proteinG = Math.round(proteinG * 10) / 10;
  carbsG = Math.round(carbsG * 10) / 10;
  fatG = Math.round(fatG * 10) / 10;

  const macroTargets = {
    proteinG: Math.round((dailyBudget * 0.23) / 4),
    carbsG: Math.round((dailyBudget * 0.49) / 4),
    fatG: Math.round((dailyBudget * 0.28) / 9),
  };

  return {
    date: dayLog?.date ?? fallbackDate,
    bmr,
    baseBurn,
    steps: stepMetrics.steps,
    km: stepMetrics.km,
    stepKcal: stepMetrics.activeKcal,
    stepBadge: stepMetrics.badge,
    stepSource: stepMetrics.source,
    syncedAt: stepMetrics.syncedAt,
    tdee,
    baseBudgetWithoutSteps,
    dailyBudget,
    consumedKcal,
    remainingKcal: dailyBudget - consumedKcal,
    netEnergyBalance: consumedKcal - tdee,
    proteinG,
    carbsG,
    fatG,
    macroTargets,
    byMeal,
    fodmapByMeal,
    fodmapDayTotals,
    hasAnyStacking,
    isFreeDay,
    hasFoodEntries: entries.length > 0,
  };
}

export interface WeeklyCalorieSummary {
  days: DayCalorieSummary[];
  weeklyBudget: number;
  weeklyConsumed: number;
  weeklyBurned: number;
  weeklyRemaining: number;
  weeklyNetBalance: number;
  loggedDaysCount: number;
  averageConsumedLoggedDays: number;
  freeDaysUsed: number;
  freeDaysAllowed: number;
  totalSteps: number;
}

export function calculateWeeklySummary(
  weekKeys: string[],
  daysMap: Record<string, DayLog>,
  profile: UserProfile
): WeeklyCalorieSummary {
  const days = weekKeys.map((key) =>
    calculateDaySummary(daysMap[key], profile, key)
  );

  let weeklyBudget = 0;
  let weeklyConsumed = 0;
  let weeklyBurned = 0;
  let loggedConsumed = 0;
  let loggedDaysCount = 0;
  let freeDaysUsed = 0;
  let totalSteps = 0;

  for (const d of days) {
    weeklyBudget += d.dailyBudget;
    weeklyConsumed += d.consumedKcal;
    weeklyBurned += d.tdee;
    totalSteps += d.steps;
    if (d.isFreeDay) freeDaysUsed += 1;
    if (d.hasFoodEntries) {
      loggedDaysCount += 1;
      loggedConsumed += d.consumedKcal;
    }
  }

  const weeklyRemaining = weeklyBudget - weeklyConsumed;
  const weeklyNetBalance = days
    .filter((d) => d.hasFoodEntries)
    .reduce((acc, d) => acc + d.netEnergyBalance, 0);

  return {
    days,
    weeklyBudget,
    weeklyConsumed,
    weeklyBurned,
    weeklyRemaining,
    weeklyNetBalance,
    loggedDaysCount,
    averageConsumedLoggedDays:
      loggedDaysCount > 0 ? Math.round(loggedConsumed / loggedDaysCount) : 0,
    freeDaysUsed,
    freeDaysAllowed: profile.weeklyFreeDays,
    totalSteps,
  };
}
