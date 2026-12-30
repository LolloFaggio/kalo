import { useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  Clock,
  Leaf,
  Plus,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import type {
  LoggedFoodEntry,
  MealType,
  Recipe,
  UserProfile,
} from '../types/kalo';
import type { DayCalorieSummary } from '../lib/calorieEngine';
import {
  ALL_RECIPES,
  computeScaledRecipe,
  recipeToLoggedEntry,
} from '../data/recipes';
import { formatItalianInt } from '../lib/dateUtils';
import { FodmapBadge, FodmapSixBars } from './FodmapBadge';
import { MEAL_LABELS } from './AddFoodSheet';

type DietFilter = 'tutte' | 'vegetariane' | 'lowfodmap' | 'entrambe';

const DIET_FILTER_HINTS: Record<DietFilter, string> = {
  tutte: 'Carne, pesce e vegetariane: tutto il ricettario',
  vegetariane: 'Solo piatti senza carne né pesce',
  lowfodmap: 'Solo ricette Low-FODMAP, con carne, pesce o vegetariane',
  entrambe: 'Vegetariane e Low-FODMAP insieme',
};

const VEGAN_FILTER_HINTS: Partial<Record<DietFilter, string>> = {
  tutte: 'Tutte le ricette vegane',
  lowfodmap: 'Ricette vegane e Low-FODMAP insieme',
};

export function RicetteTab({
  profile,
  daySummary,
  onLogRecipeEntry,
}: {
  profile: UserProfile;
  daySummary: DayCalorieSummary;
  onLogRecipeEntry: (entry: LoggedFoodEntry, mealLabel: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [mealFilter, setMealFilter] = useState<MealType | 'tutti'>('tutti');
  const isVeganProfile = profile.dietPreference === 'vegan';
  const [dietFilter, setDietFilter] = useState<DietFilter>(
    profile.dietPreference === 'vegetarian' ? 'vegetariane' : 'tutte'
  );
  const [withinTodayBudget, setWithinTodayBudget] = useState(false);
  const [onlyQuick, setOnlyQuick] = useState(false);

  // Chi segue un profilo vegano vede solo ricette vegane: "Vegetariane" sarebbe un doppione.
  const dietOptions: [DietFilter, string][] = isVeganProfile
    ? [
        ['tutte', 'Vegane'],
        ['lowfodmap', 'Low-FODMAP'],
      ]
    : [
        ['tutte', 'Tutte'],
        ['vegetariane', 'Vegetariane'],
        ['lowfodmap', 'Low-FODMAP'],
        ['entrambe', 'Entrambe'],
      ];
  const effectiveDietFilter: DietFilter =
    isVeganProfile && (dietFilter === 'vegetariane' || dietFilter === 'entrambe')
      ? dietFilter === 'entrambe'
        ? 'lowfodmap'
        : 'tutte'
      : dietFilter;
  const dietHint = isVeganProfile
    ? VEGAN_FILTER_HINTS[effectiveDietFilter] ?? ''
    : DIET_FILTER_HINTS[effectiveDietFilter];

  // Recipe detail modal state
  const [activeRecipe, setActiveRecipe] = useState<Recipe | null>(null);
  const [portionMult, setPortionMult] = useState<number>(1);
  const [targetMeal, setTargetMeal] = useState<MealType>('pranzo');

  const budgetCap = Math.max(200, daySummary.remainingKcal);

  const filteredRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const needsVegetarian =
      effectiveDietFilter === 'vegetariane' || effectiveDietFilter === 'entrambe';
    const needsLowFodmap =
      effectiveDietFilter === 'lowfodmap' || effectiveDietFilter === 'entrambe';
    return ALL_RECIPES.filter((rec) => {
      if (isVeganProfile && !rec.vegan) return false;
      if (needsVegetarian && !rec.vegetarian) return false;
      if (needsLowFodmap && !rec.strictLowFodmap) return false;
      if (mealFilter !== 'tutti' && !rec.mealTypes.includes(mealFilter)) {
        return false;
      }
      if (onlyQuick && rec.prepMinutes > 20) return false;

      const scaled1x = computeScaledRecipe(rec, 1);
      if (withinTodayBudget && scaled1x.kcal > budgetCap) return false;

      if (q) {
        const hay = `${rec.title} ${rec.subtitle} ${rec.tags.join(' ')} ${rec.ingredients
          .map((i) => i.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    query,
    mealFilter,
    effectiveDietFilter,
    isVeganProfile,
    onlyQuick,
    withinTodayBudget,
    budgetCap,
  ]);

  const openRecipeDetail = (recipe: Recipe) => {
    setActiveRecipe(recipe);
    setPortionMult(1);
    setTargetMeal(
      mealFilter !== 'tutti' ? mealFilter : recipe.mealTypes[0] ?? 'pranzo'
    );
  };

  const activeScaled = activeRecipe
    ? computeScaledRecipe(activeRecipe, portionMult)
    : null;

  return (
    <div className="space-y-4 pb-6">
      <div className="pt-1">
        <h1 className="font-editorial text-2xl font-semibold text-ink">
          Ricettario
        </h1>
        <p className="text-xs text-muted mt-0.5">
          Carne, pesce e vegetariano: piatti italiani veri, pesati in grammi e
          pronti da aggiungere in 1 tocco
        </p>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="recipe-search-input"
          type="search"
          placeholder="Cerca per ingrediente (es. pollo, salmone, zucca)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-2xl bg-card border border-line pl-9 pr-8 py-2.5 text-ink shadow-2xs focus:outline-none focus:border-terracotta"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Cancella ricerca"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Diet Filter */}
      <div className="space-y-1.5">
        <div
          role="radiogroup"
          aria-label="Tipo di ricette"
          className="flex gap-1 rounded-2xl bg-subtle p-1"
        >
          {dietOptions.map(([value, label]) => {
            const selected = effectiveDietFilter === value;
            return (
              <button
                key={value}
                id={`diet-filter-${value}`}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setDietFilter(value)}
                className={`flex-auto whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-all ${
                  selected
                    ? value === 'tutte'
                      ? 'bg-card text-ink shadow-2xs'
                      : 'bg-sage text-white shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="flex items-center gap-1.5 px-1 text-[11px] text-muted">
          <Leaf className="h-3 w-3 shrink-0 text-sage" />
          <span>{dietHint}</span>
        </p>
      </div>

      {/* Meal Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {(
          [
            ['tutti', 'Tutti'],
            ['colazione', 'Colazione'],
            ['pranzo', 'Pranzo'],
            ['cena', 'Cena'],
            ['spuntini', 'Spuntini'],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            onClick={() => setMealFilter(m)}
            className={`shrink-0 rounded-2xl px-3.5 py-1.5 text-xs font-semibold border transition-all ${
              mealFilter === m
                ? 'bg-terracotta text-white border-terracotta'
                : 'bg-card text-muted border-line hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Smart Filter Toggles */}
      <div className="flex flex-wrap gap-1.5">
        <button
          id="filter-budget-recipes"
          type="button"
          onClick={() => setWithinTodayBudget((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
            withinTodayBudget
              ? 'bg-terracotta text-white border-terracotta'
              : 'bg-card text-muted border-line'
          }`}
        >
          <Wallet className="h-3.5 w-3.5" />
          <span className="num">
            Nel budget (≤ {formatItalianInt(budgetCap)} kcal)
          </span>
        </button>

        <button
          id="filter-quick-recipes"
          type="button"
          onClick={() => setOnlyQuick((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
            onlyQuick
              ? 'bg-amber text-white border-amber'
              : 'bg-card text-muted border-line'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Veloci (≤ 20 min)</span>
        </button>
      </div>

      {/* Recipes Count & List */}
      <div className="text-xs text-muted px-1 num">
        {filteredRecipes.length}{' '}
        {filteredRecipes.length === 1 ? 'ricetta trovata' : 'ricette disponibili'}
      </div>

      {filteredRecipes.length === 0 ? (
        <div className="cozy-card p-6 text-center space-y-2">
          <ChefHat className="h-7 w-7 text-muted mx-auto" />
          <p className="text-sm font-semibold text-ink">
            Nessuna ricetta con questi filtri
          </p>
          <p className="text-xs text-muted">
            Prova ad allargare i filtri o cerca un altro ingrediente.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setWithinTodayBudget(false);
              setOnlyQuick(false);
              setMealFilter('tutti');
              setDietFilter('tutte');
            }}
            className="mt-1 rounded-xl bg-subtle px-3.5 py-2 text-xs font-semibold text-terracotta"
          >
            Mostra tutte le ricette
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRecipes.map((rec) => {
            const summary = computeScaledRecipe(rec, 1);
            return (
              <div
                key={rec.id}
                onClick={() => openRecipeDetail(rec)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    openRecipeDetail(rec);
                  }
                }}
                className="cozy-card p-4 space-y-3 cursor-pointer hover:border-line-strong transition-colors"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <FodmapBadge
                        level={summary.fodmapEval.level}
                        compact
                        labelOverride={
                          rec.strictLowFodmap ? 'Low-FODMAP' : undefined
                        }
                      />
                      {rec.vegetarian && (
                        <span className="rounded-full bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                          {rec.vegan ? 'Vegana' : 'Vegetariana'}
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted num">
                        <Clock className="h-3 w-3" />
                        {rec.prepMinutes} min
                      </span>
                    </div>
                    <h3 className="font-editorial text-base font-semibold text-ink leading-snug">
                      {rec.title}
                    </h3>
                    <p className="text-xs text-muted line-clamp-2">
                      {rec.subtitle}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="num font-editorial text-xl font-semibold text-terracotta">
                      {summary.kcal}
                    </div>
                    <div className="text-[11px] text-muted">kcal</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-line/60">
                  <div className="text-xs text-muted num">
                    P <strong className="text-ink">{summary.protein}g</strong> ·
                    C <strong className="text-ink">{summary.carbs}g</strong> · G{' '}
                    <strong className="text-ink">{summary.fat}g</strong>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const meal =
                        mealFilter !== 'tutti'
                          ? mealFilter
                          : rec.mealTypes[0] ?? 'pranzo';
                      onLogRecipeEntry(
                        recipeToLoggedEntry(rec, meal, 1),
                        MEAL_LABELS[meal]
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-terracotta-soft hover:bg-terracotta text-terracotta hover:text-white px-3 py-1.5 text-xs font-semibold transition-colors"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>1 tocco</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* RECIPE DETAIL BOTTOM SHEET */}
      {activeRecipe && activeScaled && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
          style={{ backgroundColor: 'var(--overlay-backdrop)' }}
          onClick={() => setActiveRecipe(null)}
        >
          <div
            className="w-full max-w-md max-h-[91dvh] flex flex-col rounded-t-3xl bg-card border-t border-line animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 pt-3 pb-3 border-b border-line shrink-0">
              <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <FodmapBadge level={activeScaled.fodmapEval.level} compact />
                    <span className="text-xs text-muted num">
                      · {activeRecipe.prepMinutes} min
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-ink leading-snug">
                    {activeRecipe.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRecipe(null)}
                  aria-label="Chiudi scheda ricetta"
                  className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 safe-bottom-sheet space-y-4">
              {/* Portion Multiplier & Live Nutrition */}
              <div className="rounded-3xl bg-subtle/75 border border-line p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">
                    Porzioni da preparare
                  </span>
                  <div className="grid grid-cols-4 gap-1">
                    {[0.5, 1, 1.5, 2].map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setPortionMult(mult)}
                        className={`rounded-xl px-2.5 py-1 text-xs num font-semibold border ${
                          portionMult === mult
                            ? 'bg-terracotta text-white border-terracotta'
                            : 'bg-card text-muted border-line'
                        }`}
                      >
                        {String(mult).replace('.', ',')}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <span className="num font-editorial text-3xl font-semibold text-terracotta">
                      {activeScaled.kcal}
                    </span>
                    <span className="text-xs text-muted ml-1 num">
                      kcal ({activeScaled.totalGrams}g totali)
                    </span>
                  </div>
                  <div className="text-xs text-muted num">
                    P <strong className="text-ink">{activeScaled.protein}g</strong>{' '}
                    · C <strong className="text-ink">{activeScaled.carbs}g</strong>{' '}
                    · G <strong className="text-ink">{activeScaled.fat}g</strong>
                  </div>
                </div>
              </div>

              {/* Weighed Ingredients */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Ingredienti pesati
                </h4>
                <div className="rounded-2xl bg-card border border-line divide-y divide-line/60">
                  {activeScaled.ingredients.map((ing, i) => (
                    <div
                      key={`${ing.name}-${i}`}
                      className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-medium text-ink">{ing.name}</span>
                      <span className="num font-semibold text-muted">
                        {ing.grams}g · {ing.kcal} kcal
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preparation Steps */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Preparazione essenziale
                </h4>
                <ol className="space-y-2">
                  {activeRecipe.steps.map((step, idx) => (
                    <li
                      key={idx}
                      className="flex gap-2.5 rounded-2xl bg-subtle/60 border border-line/70 p-3 text-xs text-ink leading-relaxed"
                    >
                      <span className="h-5 w-5 rounded-full bg-terracotta-soft text-terracotta font-semibold num flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* 6-Subgroup FODMAP Breakdown */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Profilo FODMAP sui 6 sottogruppi
                  </h4>
                  <span className="text-[11px] text-muted num">
                    {String(portionMult).replace('.', ',')}× porzione
                  </span>
                </div>
                <FodmapSixBars profile={activeScaled.fodmap} compact />
                <p className="rounded-2xl bg-sage-soft/60 border border-sage/25 px-3 py-2 text-xs text-ink">
                  {activeRecipe.fodmapNote}
                </p>
              </div>

              {/* Add to Today's Meal */}
              <div className="pt-2 space-y-2">
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    ['colazione', 'pranzo', 'cena', 'spuntini'] as MealType[]
                  ).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTargetMeal(m)}
                      className={`rounded-xl py-1.5 text-xs font-semibold border ${
                        targetMeal === m
                          ? 'bg-ink text-base border-ink'
                          : 'bg-subtle text-muted border-line'
                      }`}
                    >
                      {MEAL_LABELS[m]}
                    </button>
                  ))}
                </div>

                <button
                  id="add-recipe-to-meal-btn"
                  type="button"
                  onClick={() => {
                    onLogRecipeEntry(
                      recipeToLoggedEntry(activeRecipe, targetMeal, portionMult),
                      MEAL_LABELS[targetMeal]
                    );
                    setActiveRecipe(null);
                  }}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover text-white font-semibold py-3.5 px-4 shadow-sm"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    Aggiungi a {MEAL_LABELS[targetMeal]} ({activeScaled.kcal}{' '}
                    kcal)
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
