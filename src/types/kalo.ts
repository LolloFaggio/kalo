export type BiologicalSex = 'male' | 'female';

export type DietPreference = 'vegetarian' | 'vegan' | 'omnivore';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active';

export type GoalPreset =
  | 'mild_deficit'
  | 'strong_deficit'
  | 'maintenance'
  | 'light_surplus'
  | 'custom';

export type MealType = 'colazione' | 'pranzo' | 'cena' | 'spuntini';

export type EnergyLevel = 'scarico' | 'sereno' | 'attivo' | 'al_top';

export type DigestiveLevel = 'leggero' | 'cosi_cosi' | 'gonfio';

export type ThemePreference = 'light' | 'dark' | 'system';

export type ActiveTab = 'oggi' | 'ricette' | 'statistiche' | 'ritmo';

export type HomeWidgetId = 'steps' | 'fodmap' | 'macros' | 'water' | 'energy';

export type StatsChartId =
  | 'intake_vs_goal'
  | 'energy_balance'
  | 'meals_and_macros'
  | 'steps_trend'
  | 'weekday_vs_weekend'
  | 'fodmap_wellbeing';

export type FodmapSubgroup =
  | 'fructans'
  | 'gos'
  | 'lactose'
  | 'fructose'
  | 'sorbitol'
  | 'mannitol';

export type FodmapLevel = 'low' | 'moderate' | 'high';

/**
 * Normalized FODMAP load across the 6 subgroups.
 * 1.0 = 100% of safe single-meal threshold for that subgroup.
 * < 0.70 = low (green), 0.70..0.99 = moderate (amber), >= 1.0 = high (soft rust).
 */
export interface FodmapProfile {
  fructans: number;
  gos: number;
  lactose: number;
  fructose: number;
  sorbitol: number;
  mannitol: number;
}

export type FoodCategory =
  | 'colazione'
  | 'cereali_primi'
  | 'proteine_veg'
  | 'latticini_uova'
  | 'verdura'
  | 'frutta'
  | 'condimenti_semi'
  | 'dolci_bevande'
  | 'onnivoro';

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  portionLabel: string;
  portionGrams: number;
  vegetarian: boolean;
  vegan: boolean;
  fodmapPer100g: FodmapProfile;
  fodmapTip?: string;
  keywords?: string[];
}

export interface PackagedFoodProduct {
  id: string;
  barcode?: string;
  name: string;
  brand?: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  portionLabel: string;
  portionGrams: number;
  ingredientsText?: string;
  fodmapPer100g: FodmapProfile;
  detectedTriggers?: string[];
  source: 'openfoodfacts' | 'custom';
}

export interface LoggedFoodEntry {
  id: string;
  meal: MealType;
  name: string;
  brand?: string;
  grams?: number;
  portionCount?: number;
  portionLabel?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  foodId?: string;
  recipeId?: string;
  barcode?: string;
  isQuickAdd?: boolean;
  isPackaged?: boolean;
  fodmap?: FodmapProfile;
  fodmapPer100g?: FodmapProfile;
  detectedTriggers?: string[];
  createdAt: string;
}

export interface FavoriteFood {
  id: string;
  name: string;
  brand?: string;
  foodId?: string;
  grams?: number;
  portionLabel?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmap?: FodmapProfile;
  fodmapPer100g?: FodmapProfile;
}

export interface SavedMealItem {
  name: string;
  brand?: string;
  grams?: number;
  portionCount?: number;
  portionLabel?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  foodId?: string;
  isQuickAdd?: boolean;
  fodmap?: FodmapProfile;
  fodmapPer100g?: FodmapProfile;
}

export interface SavedMeal {
  id: string;
  name: string;
  defaultMeal: MealType;
  items: SavedMealItem[];
}

export interface RecipeIngredient {
  foodId?: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmap: FodmapProfile;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string;
  mealTypes: MealType[];
  prepMinutes: number;
  /** Calcolato: tutti gli ingredienti sono vegetariani (niente carne né pesce). */
  vegetarian: boolean;
  vegan: boolean;
  strictLowFodmap: boolean;
  ingredients: RecipeIngredient[];
  steps: string[];
  fodmapNote: string;
  tags: string[];
  /** Ricetta creata dall'utente con "Cosa ho in casa" (generata o salvata). */
  custom?: boolean;
}

/** Ricetta creata da "Cosa ho in casa": salvata compatta, i valori si ricalcolano dal database. */
export interface CustomRecipeData {
  id: string;
  title: string;
  subtitle: string;
  mealTypes: MealType[];
  prepMinutes: number;
  ingredients: Array<{ foodId: string; grams: number }>;
  steps: string[];
  tip?: string;
  createdAt: string;
}

export interface PantryState {
  /** ID degli alimenti del database che hai in casa. */
  items: string[];
  /** Hai le basi: olio, pepe, erbe, limone. */
  staples: boolean;
}

export interface StepRecord {
  steps: number;
  km?: number;
  activeKcal?: number;
  source: 'health' | 'manual';
  syncedAt?: string;
}

export interface DayLog {
  date: string; // YYYY-MM-DD
  entries: LoggedFoodEntry[];
  stepRecord?: StepRecord;
  waterGlasses: number;
  energy?: EnergyLevel;
  digestive?: DigestiveLevel;
  isFreeDay?: boolean;
}

export interface UserProfile {
  sex: BiologicalSex;
  age: number;
  weightKg: number;
  heightCm: number;
  dietPreference: DietPreference;
  lowFodmapMode: boolean;
  activityLevel: ActivityLevel;
  goalPreset: GoalPreset;
  customBudgetKcal: number;
  stepsGoal: number;
  weeklyFreeDays: 0 | 1 | 2;
  includeStepCaloriesInBudget: boolean;
  onboarded: boolean;
}

export interface WidgetPreference<T extends string> {
  id: T;
  enabled: boolean;
}

export interface UIConfig {
  theme: ThemePreference;
  homeWidgets: WidgetPreference<HomeWidgetId>[];
  statsCharts: WidgetPreference<StatsChartId>[];
}

export interface KaloStoreData {
  version: 1;
  profile: UserProfile;
  days: Record<string, DayLog>;
  favoriteFoods: FavoriteFood[];
  savedMeals: SavedMeal[];
  cachedProducts: PackagedFoodProduct[];
  pantry: PantryState;
  customRecipes: CustomRecipeData[];
  ui: UIConfig;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'warm' | 'sage' | 'amber';
  undoLabel?: string;
  onUndo?: () => void;
}
