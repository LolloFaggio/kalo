import type { Recipe } from '../types/kalo';
import { isDraftVegetarian, type RecipeDraft } from './recipeKit';
import { VEGETARIAN_RECIPES } from './vegetarianRecipes';
import { OMNIVORE_RECIPES } from './omnivoreRecipes';

export {
  computeScaledRecipe,
  recipeToLoggedEntry,
  type ScaledRecipeSummary,
} from './recipeKit';

function finalize(draft: RecipeDraft): Recipe {
  return { ...draft, vegetarian: isDraftVegetarian(draft) };
}

/** Ricettario completo: vegetariane + carne e pesce, con flag dieta calcolati. */
export const ALL_RECIPES: Recipe[] = [...VEGETARIAN_RECIPES, ...OMNIVORE_RECIPES].map(finalize);
