import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  Plus,
  Refrigerator,
  Search,
  WandSparkles,
  X,
} from 'lucide-react';
import type { MealType, PantryState, Recipe } from '../types/kalo';
import { FOOD_MAP } from '../data/recipeKit';
import { searchItalianFoods } from '../data/italianFoods';
import { QUICK_PANTRY_IDS, type PantryMatch } from '../lib/pantry';
import { computeScaledRecipe } from '../data/recipes';
import { FodmapBadge } from './FodmapBadge';
import { MEAL_LABELS } from './AddFoodSheet';

export function PantryView({
  pantry,
  veganOnly,
  dietControl,
  matches,
  excludedNames,
  usableCount,
  meal,
  generating,
  error,
  onBack,
  onUpdatePantry,
  onSetMeal,
  onGenerate,
  onOpenRecipe,
}: {
  pantry: PantryState;
  veganOnly: boolean;
  dietControl: ReactNode;
  matches: PantryMatch[];
  excludedNames: string[];
  usableCount: number;
  meal: MealType;
  generating: boolean;
  error: string;
  onBack: () => void;
  onUpdatePantry: (next: PantryState) => void;
  onSetMeal: (meal: MealType) => void;
  onGenerate: () => void;
  onOpenRecipe: (recipe: Recipe) => void;
}) {
  const [query, setQuery] = useState('');

  const selected = new Set(pantry.items);
  const results = useMemo(() => {
    if (query.trim().length < 2) return [];
    const taken = new Set(pantry.items);
    return searchItalianFoods(query, { dietPreference: veganOnly ? 'vegan' : 'omnivore' })
      .filter((f) => !taken.has(f.id))
      .slice(0, 6);
  }, [query, veganOnly, pantry.items]);

  const quickPicks = QUICK_PANTRY_IDS.filter((id) => {
    if (selected.has(id)) return false;
    const food = FOOD_MAP.get(id);
    return food ? !veganOnly || food.vegan : false;
  }).slice(0, 12);

  const addItem = (id: string) => {
    if (selected.has(id)) return;
    onUpdatePantry({ ...pantry, items: [...pantry.items, id] });
    setQuery('');
  };
  const removeItem = (id: string) =>
    onUpdatePantry({ ...pantry, items: pantry.items.filter((i) => i !== id) });

  return (
    <div className="space-y-4 pb-6">
      <div className="pt-1 space-y-2">
        <button
          id="pantry-back-btn"
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-terracotta"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Ricettario</span>
        </button>
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-ink">
            Cosa ho in casa
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Segna cosa c’è in dispensa e frigo: ti mostro cosa puoi già cucinare
            o ne invento una su misura
          </p>
        </div>
      </div>

      {/* PANTRY */}
      <section className="cozy-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Refrigerator className="h-4 w-4 text-terracotta" />
            <span>La tua dispensa</span>
            {pantry.items.length > 0 && (
              <span className="num rounded-full bg-terracotta-soft px-2 py-0.5 text-[11px] text-terracotta">
                {pantry.items.length}
              </span>
            )}
          </h2>
          {pantry.items.length > 0 && (
            <button
              id="pantry-clear-btn"
              type="button"
              onClick={() => onUpdatePantry({ ...pantry, items: [] })}
              className="text-xs font-semibold text-muted hover:text-ink"
            >
              Svuota
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id="pantry-search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Aggiungi un ingrediente (es. uova, zucchine)"
            className="w-full rounded-2xl bg-base border border-line pl-9 pr-8 py-2.5 text-ink focus:outline-none focus:border-terracotta"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Cancella ricerca ingrediente"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {query.trim().length >= 2 && (
          <div className="rounded-2xl border border-line divide-y divide-line/60 overflow-hidden">
            {results.length === 0 ? (
              <p className="px-3.5 py-3 text-xs text-muted">
                Nessun ingrediente trovato: prova con un nome più semplice.
              </p>
            ) : (
              results.map((food) => (
                <button
                  key={food.id}
                  type="button"
                  onClick={() => addItem(food.id)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left bg-card hover:bg-subtle"
                >
                  <span className="text-sm text-ink min-w-0 truncate">{food.name}</span>
                  <Plus className="h-4 w-4 text-terracotta shrink-0" />
                </button>
              ))
            )}
          </div>
        )}

        {pantry.items.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {pantry.items.map((id) => {
              const food = FOOD_MAP.get(id);
              if (!food) return null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => removeItem(id)}
                  aria-label={`Togli ${food.name}`}
                  className="inline-flex max-w-full items-center gap-1 rounded-full bg-sage-soft border border-sage/30 pl-3 pr-2 py-1 text-xs font-medium text-ink"
                >
                  <span className="truncate">{shortName(food.name)}</span>
                  <X className="h-3 w-3 text-muted shrink-0" />
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted">
            Ancora vuota: cerca qui sopra o tocca gli ingredienti più comuni.
          </p>
        )}

        {quickPicks.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Più comuni
            </p>
            <div className="flex flex-wrap gap-1.5">
              {quickPicks.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => addItem(id)}
                  className="inline-flex items-center gap-1 rounded-full bg-card border border-line px-2.5 py-1 text-xs text-muted hover:text-ink"
                >
                  <Plus className="h-3 w-3" />
                  <span>{shortName(FOOD_MAP.get(id)!.name)}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          id="pantry-staples-toggle"
          type="button"
          role="switch"
          aria-checked={pantry.staples}
          onClick={() => onUpdatePantry({ ...pantry, staples: !pantry.staples })}
          className="w-full flex items-center justify-between gap-3 rounded-2xl bg-subtle px-3.5 py-2.5 text-left"
        >
          <span className="text-xs text-ink">
            Ho anche le basi: <span className="text-muted">olio, sale, pepe, erbe e limone</span>
          </span>
          <span
            className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
              pantry.staples ? 'bg-sage' : 'bg-line-strong'
            }`}
          >
            <span
              className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
                pantry.staples ? 'left-[18px]' : 'left-0.5'
              }`}
            />
          </span>
        </button>
      </section>

      {dietControl}

      {excludedNames.length > 0 && (
        <p className="px-1 text-[11px] text-muted">
          Con questo filtro non uso: {excludedNames.slice(0, 4).join(', ')}
          {excludedNames.length > 4 ? ` e altri ${excludedNames.length - 4}` : ''}.
        </p>
      )}

      {/* INVENT */}
      <section className="cozy-card p-4 space-y-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
            <WandSparkles className="h-4 w-4 text-terracotta" />
            <span>Inventa una ricetta</span>
          </h2>
          <p className="text-xs text-muted mt-0.5">
            Solo con i tuoi ingredienti, calibrata sulle calorie che ti restano.
            Grammi, kcal e FODMAP li calcola Kalo.
          </p>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {(['colazione', 'pranzo', 'cena', 'spuntini'] as MealType[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => onSetMeal(m)}
              className={`rounded-xl py-1.5 text-xs font-semibold border ${
                meal === m ? 'bg-ink text-card border-ink' : 'bg-subtle text-muted border-line'
              }`}
            >
              {MEAL_LABELS[m]}
            </button>
          ))}
        </div>

        <button
          id="pantry-generate-btn"
          type="button"
          onClick={onGenerate}
          disabled={generating || usableCount < 2}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover disabled:opacity-50 text-white font-semibold py-3.5 px-4 shadow-sm"
        >
          {generating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Sto pensando a qualcosa di buono…</span>
            </>
          ) : (
            <>
              <WandSparkles className="h-4 w-4" />
              <span>Crea una ricetta per {MEAL_LABELS[meal].toLowerCase()}</span>
            </>
          )}
        </button>
        {usableCount < 2 && !generating && (
          <p className="text-[11px] text-muted text-center">
            Aggiungi almeno 2 ingredienti per iniziare.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-2xl bg-rust-soft px-3 py-2 text-xs text-ink">
            {error}
          </p>
        )}
      </section>

      {/* MATCHES */}
      {pantry.items.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted">
            Dal ricettario, con quello che hai
          </h2>
          {matches.length === 0 ? (
            <div className="cozy-card p-4 text-xs text-muted">
              Nessuna ricetta del ricettario è quasi pronta con questi
              ingredienti: aggiungine qualcun altro o fattene inventare una qui
              sopra.
            </div>
          ) : (
            matches.map(({ recipe, have, total, missing }) => {
              const summary = computeScaledRecipe(recipe, 1);
              return (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => onOpenRecipe(recipe)}
                  className="cozy-card w-full p-3.5 text-left space-y-1.5 hover:border-line-strong transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <FodmapBadge
                          level={summary.fodmapEval.level}
                          compact
                          labelOverride={recipe.strictLowFodmap ? 'Low-FODMAP' : undefined}
                        />
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted num">
                          <Clock className="h-3 w-3" />
                          {recipe.prepMinutes} min
                        </span>
                      </div>
                      <h3 className="font-editorial text-[15px] font-semibold text-ink leading-snug">
                        {recipe.title}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="num font-editorial text-lg font-semibold text-terracotta">
                        {summary.kcal}
                      </div>
                      <div className="text-[11px] text-muted">kcal</div>
                    </div>
                  </div>
                  {missing.length === 0 ? (
                    <p className="inline-flex items-center gap-1 text-xs font-semibold text-sage">
                      <Check className="h-3.5 w-3.5" />
                      Hai tutto
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      <span className="num font-semibold text-ink">
                        {have}/{total}
                      </span>{' '}
                      · Manca: {missing.slice(0, 2).map(shortName).join(', ')}
                      {missing.length > 2 ? ` +${missing.length - 2}` : ''}
                    </p>
                  )}
                </button>
              );
            })
          )}
        </section>
      )}
    </div>
  );
}

/** "Zucchine verdi (crude, vapore o grigliate)" -> "Zucchine verdi" */
function shortName(name: string): string {
  const cut = name.split(/\s[(–-]\s?|\s\(|\//)[0]?.trim() ?? name;
  return cut.length > 32 ? `${cut.slice(0, 30)}…` : cut;
}
