import type {
  FodmapProfile,
  LoggedFoodEntry,
  MealType,
  Recipe,
  RecipeIngredient,
} from '../types/kalo';
import {
  evaluateFodmapProfile,
  scaleFodmapProfile,
  sumFodmapProfiles,
  type FodmapEvaluation,
} from '../lib/fodmapEngine';
import { ITALIAN_FOODS } from './italianFoods';

export const FOOD_MAP = new Map(ITALIAN_FOODS.map((f) => [f.id, f]));

/** Ricetta scritta a mano: il flag `vegetarian` viene calcolato dagli ingredienti. */
export type RecipeDraft = Omit<Recipe, 'vegetarian'>;

export function ing(foodId: string, grams: number, displayName?: string): RecipeIngredient {
  const food = FOOD_MAP.get(foodId);
  if (!food) {
    throw new Error(`Missing foodId in ITALIAN_FOODS: ${foodId}`);
  }
  const factor = grams / 100;
  return {
    foodId,
    name: displayName ?? food.name,
    grams,
    kcal: Math.round(food.kcalPer100g * factor),
    protein: Math.round(food.proteinPer100g * factor * 10) / 10,
    carbs: Math.round(food.carbsPer100g * factor * 10) / 10,
    fat: Math.round(food.fatPer100g * factor * 10) / 10,
    fodmap: scaleFodmapProfile(food.fodmapPer100g, grams),
  };
}

/** Una ricetta è vegetariana se tutti gli ingredienti del database lo sono. */
export function isDraftVegetarian(draft: RecipeDraft): boolean {
  return draft.ingredients.every((item) => {
    if (!item.foodId) return true;
    const food = FOOD_MAP.get(item.foodId);
    return food ? food.vegetarian : true;
  });
}

export interface ScaledRecipeSummary {
  multiplier: number;
  totalGrams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmap: FodmapProfile;
  fodmapEval: FodmapEvaluation;
  ingredients: RecipeIngredient[];
}

export function computeScaledRecipe(
  recipe: RecipeDraft,
  multiplier = 1
): ScaledRecipeSummary {
  const safeMult = Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1;

  const ingredients: RecipeIngredient[] = recipe.ingredients.map((item) => ({
    ...item,
    grams: Math.round(item.grams * safeMult),
    kcal: Math.round(item.kcal * safeMult),
    protein: Math.round(item.protein * safeMult * 10) / 10,
    carbs: Math.round(item.carbs * safeMult * 10) / 10,
    fat: Math.round(item.fat * safeMult * 10) / 10,
    fodmap: {
      fructans: Math.round(item.fodmap.fructans * safeMult * 1000) / 1000,
      gos: Math.round(item.fodmap.gos * safeMult * 1000) / 1000,
      lactose: Math.round(item.fodmap.lactose * safeMult * 1000) / 1000,
      fructose: Math.round(item.fodmap.fructose * safeMult * 1000) / 1000,
      sorbitol: Math.round(item.fodmap.sorbitol * safeMult * 1000) / 1000,
      mannitol: Math.round(item.fodmap.mannitol * safeMult * 1000) / 1000,
    },
  }));

  const totalGrams = ingredients.reduce((acc, i) => acc + i.grams, 0);
  const kcal = ingredients.reduce((acc, i) => acc + i.kcal, 0);
  const protein =
    Math.round(ingredients.reduce((acc, i) => acc + i.protein, 0) * 10) / 10;
  const carbs =
    Math.round(ingredients.reduce((acc, i) => acc + i.carbs, 0) * 10) / 10;
  const fat =
    Math.round(ingredients.reduce((acc, i) => acc + i.fat, 0) * 10) / 10;
  const fodmap = sumFodmapProfiles(ingredients.map((i) => i.fodmap));
  const fodmapEval = evaluateFodmapProfile(fodmap);

  return {
    multiplier: safeMult,
    totalGrams,
    kcal,
    protein,
    carbs,
    fat,
    fodmap,
    fodmapEval,
    ingredients,
  };
}

export function recipeToLoggedEntry(
  recipe: RecipeDraft,
  meal: MealType,
  multiplier = 1
): LoggedFoodEntry {
  const scaled = computeScaledRecipe(recipe, multiplier);
  const portionLabel =
    multiplier === 1
      ? `1 porzione ricetta (${scaled.totalGrams}g)`
      : `${multiplier.toLocaleString('it-IT')}× ricetta (${scaled.totalGrams}g)`;

  return {
    id: `rec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    meal,
    name: recipe.title,
    grams: scaled.totalGrams,
    portionCount: multiplier,
    portionLabel,
    kcal: scaled.kcal,
    protein: scaled.protein,
    carbs: scaled.carbs,
    fat: scaled.fat,
    recipeId: recipe.id,
    fodmap: scaled.fodmap,
    createdAt: new Date().toISOString(),
  };
}

