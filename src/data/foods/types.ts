import type { FodmapProfile, FoodCategory } from '../../types/kalo';
import { createFodmapProfile } from '../../lib/fodmapEngine';

export const f = (p: Partial<FodmapProfile> = {}): FodmapProfile =>
  createFodmapProfile(p);

export type CompactFoodRow = [
  id: string,
  name: string,
  category: FoodCategory,
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  portionLabel: string,
  portionGrams: number,
  vegMode: 'vegan' | 'vegetarian' | 'omnivore',
  fodmapPer100g: FodmapProfile,
  keywords?: string[],
  fodmapTip?: string,
];
