import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  Bookmark,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  Globe,
  Loader2,
  Minus,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import type {
  FavoriteFood,
  FodmapLevel,
  FodmapProfile,
  FoodCategory,
  FoodItem,
  LoggedFoodEntry,
  MealType,
  PackagedFoodProduct,
  SavedMeal,
  UserProfile,
} from '../types/kalo';
import {
  FOOD_CATEGORY_LABELS,
  ITALIAN_FOODS,
  searchItalianFoods,
} from '../data/italianFoods';
import { calculateFoodNutrition } from '../lib/calorieEngine';
import { formatItalianInt } from '../lib/dateUtils';
import {
  analyzeIngredientsFodmap,
  evaluateFodmapProfile,
  scaleFodmapProfile,
  ZERO_FODMAP,
} from '../lib/fodmapEngine';
import { searchOpenFoodFacts } from '../lib/openFoodFacts';
import {
  analyzeDishPhotoWithGemini,
  type AiEstimatedDishItem,
} from '../lib/geminiVision';
import { FodmapBadge, FodmapSixBars } from './FodmapBadge';
import { BarcodeScannerView } from './BarcodeScannerView';

export const MEAL_LABELS: Record<MealType, string> = {
  colazione: 'Colazione',
  pranzo: 'Pranzo',
  cena: 'Cena',
  spuntini: 'Spuntini',
};

type SelectableFood = {
  id: string;
  name: string;
  brand?: string;
  kcalPer100g: number;
  proteinPer100g: number;
  carbsPer100g: number;
  fatPer100g: number;
  portionLabel: string;
  portionGrams: number;
  fodmapPer100g: FodmapProfile;
  fodmapTip?: string;
  ingredientsText?: string;
  detectedTriggers?: string[];
  barcode?: string;
  isPackaged?: boolean;
};

export function AddFoodSheet({
  isOpen,
  initialMeal,
  profile,
  favoriteFoods,
  savedMeals,
  cachedProducts,
  geminiApiKey,
  onClose,
  onAddEntries,
  onToggleFavoriteFood,
  onDeleteFavoriteFood,
  onDeleteSavedMeal,
  onCacheProduct,
  onOpenAiSettings,
}: {
  isOpen: boolean;
  initialMeal: MealType;
  profile: UserProfile;
  favoriteFoods: FavoriteFood[];
  savedMeals: SavedMeal[];
  cachedProducts: PackagedFoodProduct[];
  geminiApiKey: string;
  onClose: () => void;
  onAddEntries: (entries: LoggedFoodEntry[], mealName: string) => void;
  onToggleFavoriteFood: (fav: Omit<FavoriteFood, 'id'>) => void;
  onDeleteFavoriteFood: (id: string) => void;
  onDeleteSavedMeal: (id: string) => void;
  onCacheProduct: (product: PackagedFoodProduct) => void;
  onOpenAiSettings: () => void;
}) {
  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [mode, setMode] = useState<
    | 'search'
    | 'quick'
    | 'favorites'
    | 'barcode'
    | 'ai_photo'
    | 'create_custom'
  >('search');

  // Search state (1,000+ Offline Italian Catalog + 4,000,000+ Live Cloud Catalog)
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FoodCategory | 'tutti'>('tutti');
  const [onlyLowFodmap, setOnlyLowFodmap] = useState(false);
  const [offlineLimit, setOfflineLimit] = useState(40);

  const [cloudScope, setCloudScope] = useState<'italy_first' | 'global'>(
    'italy_first'
  );
  const [liveProducts, setLiveProducts] = useState<PackagedFoodProduct[]>([]);
  const [liveTotalCount, setLiveTotalCount] = useState(0);
  const [livePage, setLivePage] = useState(1);
  const [liveHasMore, setLiveHasMore] = useState(false);
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveLoadingMore, setLiveLoadingMore] = useState(false);
  const [liveOffline, setLiveOffline] = useState(false);

  // Selected food quantity picker
  const [selectedFood, setSelectedFood] = useState<SelectableFood | null>(null);
  const [qtyMode, setQtyMode] = useState<'portions' | 'grams'>('portions');
  const [portionsCount, setPortionsCount] = useState('1');
  const [gramsInput, setGramsInput] = useState('100');

  // Quick Add state
  const [quickName, setQuickName] = useState('');
  const [quickKcal, setQuickKcal] = useState('');
  const [quickProtein, setQuickProtein] = useState('');
  const [quickCarbs, setQuickCarbs] = useState('');
  const [quickFat, setQuickFat] = useState('');
  const [quickFodmapLevel, setQuickFodmapLevel] = useState<FodmapLevel>('low');
  const [quickSaveFav, setQuickSaveFav] = useState(false);

  // Direct Custom Food Creator state
  const [customName, setCustomName] = useState('');
  const [customBrand, setCustomBrand] = useState('');
  const [customPortionG, setCustomPortionG] = useState('100');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');
  const [customCarbs, setCustomCarbs] = useState('');
  const [customFat, setCustomFat] = useState('');
  const [customIngredients, setCustomIngredients] = useState('');

  // AI Dish Photo state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiPreviewUrl, setAiPreviewUrl] = useState('');
  const [aiItems, setAiItems] = useState<AiEstimatedDishItem[]>([]);

  useEffect(() => {
    if (isOpen) {
      setMeal(initialMeal);
      setMode('search');
      setSelectedFood(null);
      setAiError('');
      setOfflineLimit(40);
    }
  }, [isOpen, initialMeal]);

  useEffect(() => {
    setOfflineLimit(40);
  }, [query, category, onlyLowFodmap]);

  // Debounced 250ms live search over 4,000,000+ Open Food Facts Search-a-licious products
  useEffect(() => {
    if (!isOpen || mode !== 'search') return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setLiveProducts([]);
      setLiveTotalCount(0);
      setLivePage(1);
      setLiveHasMore(false);
      setLiveLoading(false);
      setLiveOffline(false);
      return;
    }

    const controller = new AbortController();
    setLiveLoading(true);
    setLivePage(1);

    const timer = window.setTimeout(async () => {
      const res = await searchOpenFoodFacts(trimmed, {
        page: 1,
        pageSize: 24,
        scope: cloudScope,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setLiveProducts(res.products);
        setLiveTotalCount(res.totalCount);
        setLiveHasMore(res.hasMore);
        setLiveOffline(res.offline);
        setLiveLoading(false);
      }
    }, 250);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, cloudScope, isOpen, mode]);

  const handleLoadMoreLiveProducts = async () => {
    if (liveLoadingMore || !liveHasMore) return;
    const nextPage = livePage + 1;
    setLiveLoadingMore(true);

    const res = await searchOpenFoodFacts(query.trim(), {
      page: nextPage,
      pageSize: 24,
      scope: cloudScope,
    });

    setLiveProducts((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const fresh = res.products.filter((p) => !existingIds.has(p.id));
      return [...prev, ...fresh];
    });
    setLivePage(nextPage);
    setLiveHasMore(res.hasMore);
    setLiveLoadingMore(false);
  };

  const offlineResults = useMemo(() => {
    return searchItalianFoods(query, {
      category,
      dietPreference: profile.dietPreference,
      onlyLowFodmapAtPortion: onlyLowFodmap,
    });
  }, [query, category, profile.dietPreference, onlyLowFodmap]);

  const matchingCachedProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cachedProducts.slice(0, 6);
    return cachedProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.brand ?? '').toLowerCase().includes(q) ||
        (p.barcode ?? '').includes(q)
    );
  }, [cachedProducts, query]);

  if (!isOpen) return null;

  const openFoodPicker = (food: SelectableFood) => {
    setSelectedFood(food);
    setQtyMode('portions');
    setPortionsCount('1');
    setGramsInput(String(food.portionGrams));
  };

  const mapFreshToSelectable = (f: FoodItem): SelectableFood => ({
    id: f.id,
    name: f.name,
    kcalPer100g: f.kcalPer100g,
    proteinPer100g: f.proteinPer100g,
    carbsPer100g: f.carbsPer100g,
    fatPer100g: f.fatPer100g,
    portionLabel: f.portionLabel,
    portionGrams: f.portionGrams,
    fodmapPer100g: f.fodmapPer100g,
    fodmapTip: f.fodmapTip,
    isPackaged: false,
  });

  const mapPackagedToSelectable = (p: PackagedFoodProduct): SelectableFood => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    kcalPer100g: p.kcalPer100g,
    proteinPer100g: p.proteinPer100g,
    carbsPer100g: p.carbsPer100g,
    fatPer100g: p.fatPer100g,
    portionLabel: p.portionLabel,
    portionGrams: p.portionGrams,
    fodmapPer100g: p.fodmapPer100g,
    ingredientsText: p.ingredientsText,
    detectedTriggers: p.detectedTriggers,
    barcode: p.barcode,
    isPackaged: true,
  });

  const activeAmount =
    qtyMode === 'portions'
      ? Number(portionsCount.replace(',', '.')) || 0
      : Number(gramsInput.replace(',', '.')) || 0;

  const calculated = selectedFood
    ? calculateFoodNutrition(selectedFood, qtyMode, activeAmount)
    : null;

  const selectedFodmapEval = calculated
    ? evaluateFodmapProfile(calculated.fodmap)
    : null;

  const selectedIngredientAnalysis =
    selectedFood?.isPackaged && selectedFood.ingredientsText
      ? analyzeIngredientsFodmap(
          selectedFood.ingredientsText,
          `${selectedFood.name} ${selectedFood.brand ?? ''}`
        )
      : null;

  const isSelectedFavorited = selectedFood
    ? favoriteFoods.some(
        (fav) =>
          fav.foodId === selectedFood.id ||
          fav.name.toLowerCase() === selectedFood.name.toLowerCase()
      )
    : false;

  const confirmSelectedFood = () => {
    if (!selectedFood || !calculated || calculated.grams <= 0) return;

    const entry: LoggedFoodEntry = {
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      meal,
      name: selectedFood.name,
      brand: selectedFood.brand,
      grams: calculated.grams,
      portionCount: qtyMode === 'portions' ? activeAmount : undefined,
      portionLabel:
        qtyMode === 'portions' && activeAmount === 1
          ? selectedFood.portionLabel
          : `${calculated.grams}g`,
      kcal: calculated.kcal,
      protein: calculated.protein,
      carbs: calculated.carbs,
      fat: calculated.fat,
      foodId: selectedFood.id,
      barcode: selectedFood.barcode,
      isPackaged: selectedFood.isPackaged,
      fodmap: calculated.fodmap,
      fodmapPer100g: selectedFood.fodmapPer100g,
      detectedTriggers: selectedFood.detectedTriggers,
      createdAt: new Date().toISOString(),
    };

    onAddEntries([entry], MEAL_LABELS[meal]);
    onClose();
  };

  const handleSaveCustomCreatedFood = () => {
    const kcal = Math.round(Number(customKcal.replace(',', '.')) || 0);
    if (!customName.trim() || kcal < 0 || customKcal.trim() === '') return;

    const portionGrams = Math.max(
      1,
      Math.round(Number(customPortionG.replace(',', '.')) || 100)
    );
    const analysis = analyzeIngredientsFodmap(
      customIngredients,
      `${customName} ${customBrand}`
    );

    const product: PackagedFoodProduct = {
      id: `custom-user-${Date.now()}`,
      name: customName.trim(),
      brand: customBrand.trim() || 'I miei cibi',
      kcalPer100g: kcal,
      proteinPer100g:
        Math.round((Number(customProtein.replace(',', '.')) || 0) * 10) / 10,
      carbsPer100g:
        Math.round((Number(customCarbs.replace(',', '.')) || 0) * 10) / 10,
      fatPer100g:
        Math.round((Number(customFat.replace(',', '.')) || 0) * 10) / 10,
      portionGrams,
      portionLabel: `1 porzione (${portionGrams}g)`,
      ingredientsText: customIngredients.trim() || undefined,
      fodmapPer100g: analysis.estimatedPer100g,
      detectedTriggers: Array.from(
        new Set(analysis.triggers.map((t) => t.label))
      ),
      source: 'custom',
    };

    onCacheProduct(product);
    setCustomName('');
    setCustomBrand('');
    setCustomKcal('');
    setCustomProtein('');
    setCustomCarbs('');
    setCustomFat('');
    setCustomIngredients('');
    setMode('search');
    openFoodPicker(mapPackagedToSelectable(product));
  };

  const handleQuickAddSubmit = () => {
    const kcal = Math.round(Number(quickKcal.replace(',', '.')) || 0);
    if (kcal <= 0) return;

    const name = quickName.trim() || `Aggiunta rapida (${MEAL_LABELS[meal]})`;
    const protein =
      Math.round((Number(quickProtein.replace(',', '.')) || 0) * 10) / 10;
    const carbs =
      Math.round((Number(quickCarbs.replace(',', '.')) || 0) * 10) / 10;
    const fat =
      Math.round((Number(quickFat.replace(',', '.')) || 0) * 10) / 10;

    const fodmap: FodmapProfile = { ...ZERO_FODMAP };
    if (profile.lowFodmapMode && quickFodmapLevel !== 'low') {
      fodmap.fructans = quickFodmapLevel === 'high' ? 1.1 : 0.8;
    }

    if (quickSaveFav) {
      onToggleFavoriteFood({
        name,
        kcal,
        protein,
        carbs,
        fat,
        portionLabel: '1 porzione',
        fodmap,
      });
    }

    const entry: LoggedFoodEntry = {
      id: `quick-${Date.now()}`,
      meal,
      name,
      portionLabel: 'Stima rapida',
      kcal,
      protein,
      carbs,
      fat,
      isQuickAdd: true,
      fodmap,
      createdAt: new Date().toISOString(),
    };

    onAddEntries([entry], MEAL_LABELS[meal]);
    setQuickName('');
    setQuickKcal('');
    setQuickProtein('');
    setQuickCarbs('');
    setQuickFat('');
    onClose();
  };

  const handlePhotoSelected = async (file: File | undefined) => {
    if (!file) return;
    setMode('ai_photo');
    setAiLoading(true);
    setAiError('');
    setAiItems([]);

    try {
      const result = await analyzeDishPhotoWithGemini(file, geminiApiKey);
      setAiPreviewUrl(result.previewDataUrl);
      setAiItems(result.items);
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Impossibile analizzare la foto in questo momento.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const updateAiItemGrams = (id: string, newGramsRaw: string) => {
    const g = Math.max(0, Math.round(Number(newGramsRaw) || 0));
    setAiItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const ratio = item.grams > 0 ? g / item.grams : 1;
        return {
          ...item,
          grams: g,
          kcal: Math.round(item.kcal * ratio),
          protein: Math.round(item.protein * ratio * 10) / 10,
          carbs: Math.round(item.carbs * ratio * 10) / 10,
          fat: Math.round(item.fat * ratio * 10) / 10,
          fodmap: scaleFodmapProfile(
            {
              fructans: (item.fodmap.fructans / Math.max(1, item.grams)) * 100,
              gos: (item.fodmap.gos / Math.max(1, item.grams)) * 100,
              lactose: (item.fodmap.lactose / Math.max(1, item.grams)) * 100,
              fructose: (item.fodmap.fructose / Math.max(1, item.grams)) * 100,
              sorbitol: (item.fodmap.sorbitol / Math.max(1, item.grams)) * 100,
              mannitol: (item.fodmap.mannitol / Math.max(1, item.grams)) * 100,
            },
            g
          ),
        };
      })
    );
  };

  const confirmAiItems = () => {
    const chosen = aiItems.filter((i) => i.selected && i.grams > 0);
    if (chosen.length === 0) return;

    const entries: LoggedFoodEntry[] = chosen.map((i, idx) => ({
      id: `ai-${Date.now()}-${idx}`,
      meal,
      name: i.name,
      grams: i.grams,
      portionLabel: `${i.grams}g (Foto AI)`,
      kcal: i.kcal,
      protein: i.protein,
      carbs: i.carbs,
      fat: i.fat,
      fodmap: i.fodmap,
      createdAt: new Date().toISOString(),
    }));

    onAddEntries(entries, MEAL_LABELS[meal]);
    onClose();
  };

  const visibleCategories = (
    Object.keys(FOOD_CATEGORY_LABELS) as Array<FoodCategory | 'tutti'>
  ).filter((cat) =>
    profile.dietPreference === 'omnivore' ? true : cat !== 'onnivoro'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
      style={{ backgroundColor: 'var(--overlay-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[91dvh] flex flex-col rounded-t-3xl bg-card border-t border-line shadow-2xl animate-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sheet Header */}
        <div className="px-4 pt-3 pb-2.5 border-b border-line shrink-0">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong" />
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-editorial text-xl font-semibold text-ink leading-tight">
                {selectedFood ? 'Scegli la quantità' : 'Aggiungi al diario'}
              </h3>
              {!selectedFood && mode === 'search' && (
                <p className="text-[11px] text-muted num">
                  {formatItalianInt(ITALIAN_FOODS.length)} cibi italiani offline +
                  4.000.000+ prodotti supermercato
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi"
              className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Meal Selector Pills */}
          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {(['colazione', 'pranzo', 'cena', 'spuntini'] as MealType[]).map(
              (m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMeal(m)}
                  className={`rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    meal === m
                      ? 'bg-terracotta text-white shadow-xs'
                      : 'bg-subtle text-muted hover:text-ink'
                  }`}
                >
                  {MEAL_LABELS[m]}
                </button>
              )
            )}
          </div>

          {/* Mode Tabs */}
          {!selectedFood &&
            mode !== 'barcode' &&
            mode !== 'ai_photo' &&
            mode !== 'create_custom' && (
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-2xl bg-subtle p-1">
                <button
                  type="button"
                  onClick={() => setMode('search')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    mode === 'search'
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-muted'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Cerca cibo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('quick')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    mode === 'quick'
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-muted'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Lampo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('favorites')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                    mode === 'favorites'
                      ? 'bg-card text-ink shadow-xs'
                      : 'text-muted'
                  }`}
                >
                  <Star className="h-3.5 w-3.5" />
                  <span>Salvati</span>
                </button>
              </div>
            )}
        </div>

        {/* Hidden file input for Gemini Dish Photo */}
        {geminiApiKey && (
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              void handlePhotoSelected(file);
            }}
          />
        )}

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 safe-bottom-sheet">
          {/* 1. SELECTED FOOD QUANTITY PICKER */}
          {selectedFood && calculated && selectedFodmapEval ? (
            <div className="space-y-4 animate-soft-in">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedFood(null)}
                  className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Altri risultati</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onToggleFavoriteFood({
                      name: selectedFood.name,
                      brand: selectedFood.brand,
                      foodId: selectedFood.id,
                      grams: calculated.grams,
                      portionLabel: `${calculated.grams}g`,
                      kcal: calculated.kcal,
                      protein: calculated.protein,
                      carbs: calculated.carbs,
                      fat: calculated.fat,
                      fodmap: calculated.fodmap,
                      fodmapPer100g: selectedFood.fodmapPer100g,
                    })
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors ${
                    isSelectedFavorited
                      ? 'bg-amber-soft border-amber text-amber'
                      : 'bg-subtle border-line text-muted'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      isSelectedFavorited ? 'fill-current' : ''
                    }`}
                  />
                  <span>
                    {isSelectedFavorited ? 'Nei preferiti' : 'Preferito'}
                  </span>
                </button>
              </div>

              <div className="rounded-3xl bg-subtle/70 border border-line p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {selectedFood.brand && (
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        {selectedFood.brand}
                      </div>
                    )}
                    <h4 className="font-editorial text-lg font-semibold text-ink">
                      {selectedFood.name}
                    </h4>
                  </div>
                  {profile.lowFodmapMode && (
                    <FodmapBadge level={selectedFodmapEval.level} />
                  )}
                </div>

                <div className="flex items-baseline justify-between pt-1">
                  <div>
                    <span className="num font-editorial text-3xl font-semibold text-terracotta">
                      {calculated.kcal}
                    </span>
                    <span className="ml-1 text-sm text-muted">
                      kcal ({calculated.grams}g)
                    </span>
                  </div>
                  <div className="flex gap-2.5 text-xs num text-muted">
                    <span>
                      P <strong className="text-ink">{calculated.protein}g</strong>
                    </span>
                    <span>
                      C <strong className="text-ink">{calculated.carbs}g</strong>
                    </span>
                    <span>
                      G <strong className="text-ink">{calculated.fat}g</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Quantity controls: Portions vs Grams */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-subtle p-1">
                  <button
                    type="button"
                    onClick={() => setQtyMode('portions')}
                    className={`rounded-xl py-2 text-xs font-semibold truncate px-2 ${
                      qtyMode === 'portions'
                        ? 'bg-card text-ink shadow-xs'
                        : 'text-muted'
                    }`}
                  >
                    Porzione ({selectedFood.portionLabel})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQtyMode('grams');
                      setGramsInput(String(Math.round(calculated.grams || 100)));
                    }}
                    className={`rounded-xl py-2 text-xs font-semibold ${
                      qtyMode === 'grams'
                        ? 'bg-card text-ink shadow-xs'
                        : 'text-muted'
                    }`}
                  >
                    Grammi precisi
                  </button>
                </div>

                {qtyMode === 'portions' ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const cur =
                            Number(portionsCount.replace(',', '.')) || 1;
                          setPortionsCount(String(Math.max(0.25, cur - 0.5)));
                        }}
                        className="h-11 w-11 rounded-2xl bg-subtle border border-line flex items-center justify-center text-ink"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={portionsCount}
                        onChange={(e) => setPortionsCount(e.target.value)}
                        className="flex-1 text-center rounded-2xl bg-subtle border border-line py-2.5 num font-semibold text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cur =
                            Number(portionsCount.replace(',', '.')) || 0;
                          setPortionsCount(String(cur + 0.5));
                        }}
                        className="h-11 w-11 rounded-2xl bg-subtle border border-line flex items-center justify-center text-ink"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['0.5', '1', '1.5', '2'].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setPortionsCount(p)}
                          className={`rounded-xl py-1.5 text-xs num font-semibold border ${
                            portionsCount === p
                              ? 'bg-terracotta-soft border-terracotta text-terracotta'
                              : 'bg-subtle border-line text-muted'
                          }`}
                        >
                          {p.replace('.', ',')}×
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="relative">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={gramsInput}
                        onChange={(e) => setGramsInput(e.target.value)}
                        className="w-full rounded-2xl bg-subtle border border-line px-4 py-2.5 num font-semibold text-ink pr-16"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted">
                        grammi
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {[15, 30, 50, 80, 125, 200].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGramsInput(String(g))}
                          className={`rounded-xl py-1.5 text-xs num font-semibold border ${
                            Number(gramsInput) === g
                              ? 'bg-terracotta-soft border-terracotta text-terracotta'
                              : 'bg-subtle border-line text-muted'
                          }`}
                        >
                          {g}g
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Live 6-Subgroup FODMAP breakdown scaled to grams */}
              {profile.lowFodmapMode && (
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-ink">
                      Carico FODMAP per {calculated.grams}g
                    </span>
                    <span className="text-[11px] text-muted">
                      100% = soglia pasto
                    </span>
                  </div>
                  <FodmapSixBars profile={calculated.fodmap} compact />

                  {selectedFood.fodmapTip && (
                    <p className="text-xs text-muted bg-subtle/70 rounded-2xl px-3 py-2 border border-line/60">
                      {selectedFood.fodmapTip}
                    </p>
                  )}

                  {selectedIngredientAnalysis && (
                    <div className="rounded-2xl bg-subtle/70 border border-line p-3 space-y-1 text-xs">
                      <p className="font-medium text-ink">
                        {selectedIngredientAnalysis.summaryNote}
                      </p>
                      {selectedIngredientAnalysis.exceptionsDetected.length >
                        0 && (
                        <p className="text-sage font-medium">
                          ✓{' '}
                          {selectedIngredientAnalysis.exceptionsDetected.join(
                            ' · '
                          )}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              <button
                id="confirm-add-food-btn"
                type="button"
                disabled={calculated.grams <= 0}
                onClick={confirmSelectedFood}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover disabled:opacity-45 text-white font-semibold py-3.5 px-4 shadow-sm"
              >
                <Check className="h-4 w-4" />
                <span>
                  Aggiungi a {MEAL_LABELS[meal]} ({calculated.kcal} kcal)
                </span>
              </button>
            </div>
          ) : mode === 'barcode' ? (
            /* 2. CAMERA BARCODE SCANNER */
            <BarcodeScannerView
              cachedProducts={cachedProducts}
              onProductFound={(product) => {
                onCacheProduct(product);
                setMode('search');
                openFoodPicker(mapPackagedToSelectable(product));
              }}
              onSaveCustomProduct={(product) => {
                onCacheProduct(product);
                setMode('search');
                openFoodPicker(mapPackagedToSelectable(product));
              }}
              onBack={() => setMode('search')}
            />
          ) : mode === 'create_custom' ? (
            /* 3. CREATE NEW CUSTOM FOOD IN USER LIBRARY */
            <div className="space-y-3.5 animate-soft-in">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMode('search')}
                  className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Torna alla ricerca</span>
                </button>
                <span className="text-xs font-semibold text-muted">
                  Nuovo alimento personale
                </span>
              </div>

              <p className="text-xs text-muted">
                Crea qualsiasi cibo, ricetta di famiglia o prodotto locale:
                resterà sempre disponibile nella tua ricerca personale.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Nome alimento *"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="col-span-2 rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink focus:outline-none focus:border-terracotta"
                />
                <input
                  type="text"
                  placeholder="Marca / Note (opz.)"
                  value={customBrand}
                  onChange={(e) => setCustomBrand(e.target.value)}
                  className="rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Porzione (g)"
                  value={customPortionG}
                  onChange={(e) => setCustomPortionG(e.target.value)}
                  className="rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink num"
                />
              </div>

              <div className="grid grid-cols-4 gap-2">
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Kcal/100g *
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    value={customKcal}
                    onChange={(e) => setCustomKcal(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Prot (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={customProtein}
                    onChange={(e) => setCustomProtein(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Carb (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={customCarbs}
                    onChange={(e) => setCustomCarbs(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Grassi (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={customFat}
                    onChange={(e) => setCustomFat(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-2.5 py-2 text-ink num"
                  />
                </label>
              </div>

              <textarea
                rows={2}
                placeholder="Lista ingredienti opzionale (per analisi FODMAP automatica)"
                value={customIngredients}
                onChange={(e) => setCustomIngredients(e.target.value)}
                className="w-full rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink"
              />

              <button
                type="button"
                disabled={
                  !customName.trim() ||
                  customKcal.trim() === '' ||
                  Number(customKcal.replace(',', '.')) < 0
                }
                onClick={handleSaveCustomCreatedFood}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta disabled:opacity-45 text-white font-semibold py-3.5 px-4 text-sm"
              >
                <Check className="h-4 w-4" />
                <span>Salva e scegli porzione</span>
              </button>
            </div>
          ) : mode === 'ai_photo' ? (
            /* 4. GEMINI AI DISH PHOTO REVIEW */
            <div className="space-y-4 animate-soft-in">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setMode('search')}
                  className="inline-flex items-center gap-1 rounded-full bg-subtle px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Torna alla ricerca</span>
                </button>
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-soft px-3 py-1.5 text-xs font-semibold text-terracotta"
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Nuova foto</span>
                </button>
              </div>

              {aiLoading && (
                <div className="rounded-3xl bg-subtle/80 border border-line p-8 text-center space-y-2.5">
                  <Loader2 className="h-7 w-7 animate-spin text-terracotta mx-auto" />
                  <p className="text-sm font-semibold text-ink">
                    Analisi del piatto in corso...
                  </p>
                  <p className="text-xs text-muted">
                    Stimo ingredienti, grammi, calorie e possibili FODMAP con
                    Gemini Vision.
                  </p>
                </div>
              )}

              {aiError && (
                <div className="rounded-2xl bg-rust-soft border border-rust/30 p-3.5 text-xs text-rust space-y-2">
                  <p className="font-semibold">{aiError}</p>
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="rounded-xl bg-card px-3 py-1.5 font-semibold text-ink border border-line"
                  >
                    Riprova con un’altra foto
                  </button>
                </div>
              )}

              {!aiLoading && aiItems.length > 0 && (
                <div className="space-y-3">
                  {aiPreviewUrl && (
                    <img
                      src={aiPreviewUrl}
                      alt="Anteprima piatto"
                      className="h-36 w-full object-cover rounded-2xl border border-line"
                    />
                  )}
                  <p className="text-xs text-muted">
                    Controlla o correggi i grammi stimati prima di confermare:
                  </p>
                  <div className="space-y-2">
                    {aiItems.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-2xl border p-3 space-y-2 transition-opacity ${
                          item.selected
                            ? 'bg-subtle/60 border-line'
                            : 'bg-subtle/25 border-line/50 opacity-55'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(e) =>
                                setAiItems((prev) =>
                                  prev.map((x) =>
                                    x.id === item.id
                                      ? { ...x, selected: e.target.checked }
                                      : x
                                  )
                                )
                              }
                              className="h-4 w-4 accent-[#D47452]"
                            />
                            <span className="text-sm font-semibold text-ink">
                              {item.name}
                            </span>
                          </label>
                          {profile.lowFodmapMode && (
                            <FodmapBadge
                              level={evaluateFodmapProfile(item.fodmap).level}
                              compact
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              inputMode="numeric"
                              value={item.grams}
                              onChange={(e) =>
                                updateAiItemGrams(item.id, e.target.value)
                              }
                              className="w-20 rounded-xl bg-card border border-line px-2.5 py-1 text-ink num font-semibold"
                            />
                            <span className="text-xs text-muted">g</span>
                          </div>
                          <div className="text-xs num text-muted">
                            <strong className="text-ink">
                              {item.kcal} kcal
                            </strong>{' '}
                            · P {item.protein}g · C {item.carbs}g · G {item.fat}g
                          </div>
                        </div>
                        {profile.lowFodmapMode && item.fodmapNote && (
                          <p className="text-[11px] text-muted">
                            {item.fodmapNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={!aiItems.some((i) => i.selected && i.grams > 0)}
                    onClick={confirmAiItems}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta text-white font-semibold py-3.5 px-4"
                  >
                    <Check className="h-4 w-4" />
                    <span>
                      Aggiungi al pasto (
                      {aiItems
                        .filter((i) => i.selected)
                        .reduce((acc, i) => acc + i.kcal, 0)}{' '}
                      kcal)
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : mode === 'search' ? (
            /* 5. UNIFIED SEARCH (1,000+ OFFLINE ITALIAN FOODS + 4,000,000+ LIVE CLOUD SUPERMARKET DB) */
            <div className="space-y-3">
              {/* Search input + Barcode + Conditional AI Photo button */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="food-search-input"
                    type="search"
                    placeholder="Cerca cibo, piatto o marca (es. Fage, Barilla)..."
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full rounded-2xl bg-subtle border border-line pl-9 pr-8 py-2.5 text-ink focus:outline-none focus:border-terracotta"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Pulisci ricerca"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  id="open-barcode-scanner-btn"
                  type="button"
                  onClick={() => setMode('barcode')}
                  title="Scansiona codice a barre"
                  className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-subtle hover:bg-subtle-hover border border-line px-3 py-2 text-xs font-semibold text-ink"
                >
                  <Barcode className="h-4 w-4 text-terracotta" />
                  <span className="hidden min-[385px]:inline">Codice</span>
                </button>

                {geminiApiKey && (
                  <button
                    id="open-ai-photo-btn"
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    title="Foto piatto (AI)"
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-2xl bg-terracotta-soft border border-terracotta/30 px-3 py-2 text-xs font-semibold text-terracotta"
                  >
                    <Camera className="h-4 w-4" />
                    <span className="hidden min-[395px]:inline">Foto AI</span>
                  </button>
                )}
              </div>

              {/* Filter Chips + Create Custom Food Chip */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {profile.lowFodmapMode && (
                  <button
                    type="button"
                    onClick={() => setOnlyLowFodmap((v) => !v)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                      onlyLowFodmap
                        ? 'bg-sage text-white border-sage'
                        : 'bg-sage-soft text-sage border-sage/30'
                    }`}
                  >
                    Solo Low-FODMAP
                  </button>
                )}

                {visibleCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium border transition-colors ${
                      category === cat
                        ? 'bg-ink text-base border-ink'
                        : 'bg-subtle text-muted border-line'
                    }`}
                  >
                    {FOOD_CATEGORY_LABELS[cat]}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    setCustomName(query.trim());
                    setMode('create_custom');
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-full bg-terracotta-soft border border-terracotta/30 px-3 py-1 text-xs font-semibold text-terracotta"
                >
                  <Plus className="h-3 w-3" />
                  <span>Crea nuovo cibo</span>
                </button>
              </div>

              {/* Discreet 1-line link when AI key is not configured */}
              {!geminiApiKey && !query && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiSettings();
                  }}
                  className="w-full flex items-center justify-between rounded-2xl bg-subtle/60 border border-line/70 px-3 py-2 text-left text-[11px] text-muted hover:text-ink"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber shrink-0" />
                    <span>
                      Vuoi stimare un piatto con una foto? Attiva Gemini AI
                      gratuito
                    </span>
                  </span>
                  <span className="font-semibold text-terracotta ml-2">
                    Attiva →
                  </span>
                </button>
              )}

              {/* 5A. LIVE SUPERMARKET & BRANDED CATALOG (4,000,000+ PRODUCTS) - SHOWN PROMINENTLY WHEN TYPING */}
              {query.trim().length >= 2 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted truncate num">
                        Supermercati & Marche
                        {liveTotalCount > 0
                          ? ` (${formatItalianInt(liveTotalCount)} trovati)`
                          : ''}
                      </span>
                      {liveLoading && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta shrink-0" />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCloudScope((s) =>
                          s === 'italy_first' ? 'global' : 'italy_first'
                        )
                      }
                      className="shrink-0 inline-flex items-center gap-1 rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-ink border border-line"
                    >
                      <Globe className="h-3 w-3 text-terracotta" />
                      <span>
                        {cloudScope === 'italy_first'
                          ? 'Italia + Mondo'
                          : '4M+ Globale'}
                      </span>
                    </button>
                  </div>

                  {liveOffline && (
                    <div className="flex items-center gap-2 rounded-2xl bg-subtle px-3 py-2 text-xs text-muted">
                      <WifiOff className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        Offline: ricerca attiva sui{' '}
                        {formatItalianInt(ITALIAN_FOODS.length)} alimenti
                        integrati.
                      </span>
                    </div>
                  )}

                  {liveProducts
                    .filter((prod) => {
                      if (!onlyLowFodmap) return true;
                      const ev = evaluateFodmapProfile(
                        scaleFodmapProfile(prod.fodmapPer100g, prod.portionGrams)
                      );
                      return ev.level === 'low';
                    })
                    .map((prod) => {
                      const portionEval = evaluateFodmapProfile(
                        scaleFodmapProfile(prod.fodmapPer100g, prod.portionGrams)
                      );
                      const portionKcal = Math.round(
                        (prod.kcalPer100g * prod.portionGrams) / 100
                      );
                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => {
                            onCacheProduct(prod);
                            openFoodPicker(mapPackagedToSelectable(prod));
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-2xl bg-subtle/55 hover:bg-subtle border border-line px-3.5 py-2.5 text-left transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-ink truncate">
                              {prod.name}
                            </div>
                            <div className="text-xs text-muted truncate num">
                              {prod.brand ? `${prod.brand} · ` : ''}
                              {prod.portionLabel} · {prod.kcalPer100g} kcal/100g
                              {prod.detectedTriggers &&
                              prod.detectedTriggers.length > 0
                                ? ` · ${prod.detectedTriggers.slice(0, 2).join(', ')}`
                                : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {profile.lowFodmapMode && (
                              <FodmapBadge level={portionEval.level} compact />
                            )}
                            <span className="num text-xs font-semibold text-terracotta">
                              {portionKcal} kcal
                            </span>
                          </div>
                        </button>
                      );
                    })}

                  {liveHasMore && (
                    <button
                      id="load-more-cloud-foods-btn"
                      type="button"
                      disabled={liveLoadingMore}
                      onClick={() => void handleLoadMoreLiveProducts()}
                      className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-subtle hover:bg-subtle-hover border border-line py-2.5 text-xs font-semibold text-ink"
                    >
                      {liveLoadingMore ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-terracotta" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-terracotta" />
                      )}
                      <span>
                        Carica altri prodotti (da{' '}
                        {formatItalianInt(liveTotalCount)} risultati)
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* 5B. RECENT, SCANNED & USER-CREATED PRODUCTS */}
              {matchingCachedProducts.length > 0 && category === 'tutti' && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted px-1">
                    I miei cibi recenti & personalizzati
                  </div>
                  {matchingCachedProducts.map((prod) => {
                    const portionEval = evaluateFodmapProfile(
                      scaleFodmapProfile(prod.fodmapPer100g, prod.portionGrams)
                    );
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() =>
                          openFoodPicker(mapPackagedToSelectable(prod))
                        }
                        className="w-full flex items-center justify-between gap-2 rounded-2xl bg-subtle/60 hover:bg-subtle border border-line px-3.5 py-2.5 text-left"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-ink truncate">
                            {prod.name}
                          </div>
                          <div className="text-xs text-muted truncate">
                            {prod.brand ? `${prod.brand} · ` : ''}
                            {prod.portionLabel}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {profile.lowFodmapMode && (
                            <FodmapBadge level={portionEval.level} compact />
                          )}
                          <span className="num text-xs font-semibold text-ink">
                            {Math.round(
                              (prod.kcalPer100g * prod.portionGrams) / 100
                            )}{' '}
                            kcal
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 5C. BUILT-IN OFFLINE ITALIAN CATALOG (1,000+ FOODS & DISHES) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted num">
                    Catalogo Italiano Offline ({formatItalianInt(offlineResults.length)})
                  </span>
                </div>

                {offlineResults.slice(0, offlineLimit).map((item) => {
                  const portionKcal = Math.round(
                    (item.kcalPer100g * item.portionGrams) / 100
                  );
                  const portionEval = evaluateFodmapProfile(
                    scaleFodmapProfile(item.fodmapPer100g, item.portionGrams)
                  );
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openFoodPicker(mapFreshToSelectable(item))}
                      className="w-full flex items-center justify-between gap-2 rounded-2xl bg-card hover:bg-subtle/70 border border-line px-3.5 py-2.5 text-left transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-ink truncate">
                          {item.name}
                        </div>
                        <div className="text-xs text-muted truncate num">
                          {item.portionLabel} · {item.kcalPer100g} kcal/100g
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {profile.lowFodmapMode && (
                          <FodmapBadge level={portionEval.level} compact />
                        )}
                        <span className="num text-sm font-semibold text-terracotta">
                          {portionKcal} kcal
                        </span>
                      </div>
                    </button>
                  );
                })}

                {offlineResults.length > offlineLimit && (
                  <button
                    type="button"
                    onClick={() => setOfflineLimit((n) => n + 60)}
                    className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-subtle hover:bg-subtle-hover border border-line py-2.5 text-xs font-semibold text-ink num"
                  >
                    <ChevronDown className="h-3.5 w-3.5 text-terracotta" />
                    <span>
                      Mostra altri alimenti italiani (
                      {formatItalianInt(offlineResults.length - offlineLimit)}{' '}
                      rimanenti)
                    </span>
                  </button>
                )}

                {/* Direct CTA to create custom food if user wants something specific */}
                <button
                  type="button"
                  onClick={() => {
                    setCustomName(query.trim());
                    setMode('create_custom');
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line-strong py-2.5 text-xs font-semibold text-muted hover:text-ink"
                >
                  <Plus className="h-3.5 w-3.5 text-terracotta" />
                  <span>
                    {query.trim()
                      ? `Crea “${query.trim()}” nei tuoi cibi personali`
                      : 'Crea un nuovo alimento personalizzato'}
                  </span>
                </button>
              </div>
            </div>
          ) : mode === 'quick' ? (
            /* 6. AGGIUNTA LAMPO (3 SECONDS) */
            <div className="space-y-3.5 animate-soft-in">
              <p className="text-xs text-muted">
                Perfetta quando mangi fuori casa e vuoi annotare una stima
                serena senza pesare nulla.
              </p>

              <label className="block">
                <span className="text-xs font-semibold text-ink">
                  Descrizione (opzionale)
                </span>
                <input
                  id="quick-add-name"
                  type="text"
                  placeholder="Es. Pranzo fuori, Aperitivo con amici..."
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink focus:outline-none focus:border-terracotta"
                />
              </label>

              <div>
                <span className="text-xs font-semibold text-ink block">
                  Calorie stimate (kcal) *
                </span>
                <input
                  id="quick-add-kcal"
                  type="number"
                  inputMode="numeric"
                  placeholder="Es. 450"
                  value={quickKcal}
                  onChange={(e) => setQuickKcal(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {[150, 300, 500, 750].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuickKcal(String(preset))}
                      className="rounded-xl bg-subtle border border-line py-1.5 text-xs num font-semibold text-muted hover:text-ink"
                    >
                      {preset} kcal
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Proteine (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="opz."
                    value={quickProtein}
                    onChange={(e) => setQuickProtein(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-3 py-2 text-ink num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Carboidrati (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="opz."
                    value={quickCarbs}
                    onChange={(e) => setQuickCarbs(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-3 py-2 text-ink num"
                  />
                </label>
                <label className="block">
                  <span className="text-[11px] text-muted block truncate">
                    Grassi (g)
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="opz."
                    value={quickFat}
                    onChange={(e) => setQuickFat(e.target.value)}
                    className="mt-0.5 w-full rounded-xl bg-subtle border border-line px-3 py-2 text-ink num"
                  />
                </label>
              </div>

              {profile.lowFodmapMode && (
                <div>
                  <span className="text-xs font-semibold text-ink block mb-1.5">
                    Stima FODMAP del piatto
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['low', 'Low-FODMAP'],
                        ['moderate', 'Moderato'],
                        ['high', 'Alto FODMAP'],
                      ] as const
                    ).map(([lvl, label]) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setQuickFodmapLevel(lvl)}
                        className={`rounded-xl py-2 text-xs font-semibold border ${
                          quickFodmapLevel === lvl
                            ? lvl === 'low'
                              ? 'bg-sage text-white border-sage'
                              : lvl === 'moderate'
                                ? 'bg-amber text-white border-amber'
                                : 'bg-rust text-white border-rust'
                            : 'bg-subtle text-muted border-line'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-muted cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={quickSaveFav}
                  onChange={(e) => setQuickSaveFav(e.target.checked)}
                  className="h-4 w-4 accent-[#D47452]"
                />
                <span>Salva anche nei miei Cibi Preferiti</span>
              </label>

              <button
                id="quick-add-submit-btn"
                type="button"
                disabled={!(Number(quickKcal.replace(',', '.')) > 0)}
                onClick={handleQuickAddSubmit}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta disabled:opacity-45 text-white font-semibold py-3.5 px-4"
              >
                <Check className="h-4 w-4" />
                <span>Registra in {MEAL_LABELS[meal]}</span>
              </button>
            </div>
          ) : (
            /* 7. PREFERITI & PASTI SALVATI */
            <div className="space-y-4 animate-soft-in">
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Bookmark className="h-3.5 w-3.5 text-terracotta" />
                  <span>Pasti ricorrenti salvati</span>
                </div>
                {savedMeals.length === 0 ? (
                  <p className="rounded-2xl bg-subtle/60 border border-line p-3 text-xs text-muted">
                    Quando componi un pasto che ami (es. la tua colazione
                    abituale), tocca l’icona segnalibro sulla card in Oggi per
                    ritrovarlo qui in 1 tocco.
                  </p>
                ) : (
                  savedMeals.map((sm) => {
                    const totalKcal = sm.items.reduce(
                      (acc, i) => acc + i.kcal,
                      0
                    );
                    return (
                      <div
                        key={sm.id}
                        className="flex items-center justify-between gap-2 rounded-2xl bg-subtle/70 border border-line p-3"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const entries: LoggedFoodEntry[] = sm.items.map(
                              (item, idx) => ({
                                id: `sm-${Date.now()}-${idx}`,
                                meal,
                                name: item.name,
                                brand: item.brand,
                                grams: item.grams,
                                portionCount: item.portionCount,
                                portionLabel: item.portionLabel,
                                kcal: item.kcal,
                                protein: item.protein,
                                carbs: item.carbs,
                                fat: item.fat,
                                foodId: item.foodId,
                                isQuickAdd: item.isQuickAdd,
                                fodmap: item.fodmap,
                                fodmapPer100g: item.fodmapPer100g,
                                createdAt: new Date().toISOString(),
                              })
                            );
                            onAddEntries(entries, MEAL_LABELS[meal]);
                            onClose();
                          }}
                          className="flex-1 text-left min-w-0"
                        >
                          <div className="text-sm font-semibold text-ink truncate">
                            {sm.name}
                          </div>
                          <div className="text-xs text-muted num truncate">
                            {sm.items.length} voci · {totalKcal} kcal →
                            Inserisci in {MEAL_LABELS[meal]}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedMeal(sm.id)}
                          aria-label="Rimuovi pasto salvato"
                          className="h-8 w-8 rounded-xl bg-card border border-line flex items-center justify-center text-muted hover:text-rust shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Star className="h-3.5 w-3.5 text-amber fill-amber" />
                  <span>Cibi preferiti</span>
                </div>
                {favoriteFoods.length === 0 ? (
                  <p className="rounded-2xl bg-subtle/60 border border-line p-3 text-xs text-muted">
                    Tocca la stella ★ su qualsiasi alimento per inserirlo qui e
                    aggiungerlo in 1 solo tocco.
                  </p>
                ) : (
                  favoriteFoods.map((fav) => (
                    <div
                      key={fav.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-card border border-line p-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const entry: LoggedFoodEntry = {
                            id: `fav-${Date.now()}`,
                            meal,
                            name: fav.name,
                            brand: fav.brand,
                            grams: fav.grams,
                            portionLabel: fav.portionLabel,
                            kcal: fav.kcal,
                            protein: fav.protein,
                            carbs: fav.carbs,
                            fat: fav.fat,
                            foodId: fav.foodId,
                            fodmap: fav.fodmap,
                            fodmapPer100g: fav.fodmapPer100g,
                            createdAt: new Date().toISOString(),
                          };
                          onAddEntries([entry], MEAL_LABELS[meal]);
                          onClose();
                        }}
                        className="flex-1 text-left min-w-0"
                      >
                        <div className="text-sm font-semibold text-ink truncate">
                          {fav.name}
                        </div>
                        <div className="text-xs text-muted num">
                          {fav.portionLabel ??
                            (fav.grams ? `${fav.grams}g` : '1 porzione')}{' '}
                          ·{' '}
                          <strong className="text-terracotta">
                            {fav.kcal} kcal
                          </strong>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFavoriteFood(fav.id)}
                        aria-label="Rimuovi preferito"
                        className="h-8 w-8 rounded-xl bg-subtle flex items-center justify-center text-muted hover:text-rust shrink-0"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
