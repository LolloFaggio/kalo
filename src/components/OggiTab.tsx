import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  Cookie,
  Droplets,
  Flame,
  Footprints,
  HeartHandshake,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DayLog,
  DigestiveLevel,
  EnergyLevel,
  FodmapLevel,
  HomeWidgetId,
  LoggedFoodEntry,
  MealType,
  UserProfile,
  WidgetPreference,
} from '../types/kalo';
import type { DayCalorieSummary } from '../lib/calorieEngine';
import {
  formatFriendlyDateLabel,
  formatItalianDecimal,
  formatItalianInt,
  formatShortDayMonth,
  formatTimeHHMM,
  getTimeGreeting,
} from '../lib/dateUtils';
import {
  evaluateFodmapProfile,
  scaleFodmapProfile,
} from '../lib/fodmapEngine';
import { FodmapBadge, FodmapSixBars } from './FodmapBadge';
import { MEAL_LABELS } from './AddFoodSheet';

const HOME_WIDGET_NAMES: Record<HomeWidgetId, string> = {
  steps: 'Passi & Consumi di Oggi',
  fodmap: 'Riepilogo FODMAP (6 sottogruppi)',
  macros: 'Equilibrio Macro (P / C / G)',
  water: 'Idratazione (Contatore bicchieri)',
  energy: 'Come ti senti oggi? (Check-in)',
};

const ENERGY_OPTIONS: Array<{
  id: EnergyLevel;
  label: string;
  emoji: string;
}> = [
  { id: 'scarico', label: 'Scarico', emoji: '🌿' },
  { id: 'sereno', label: 'Sereno', emoji: '☀️' },
  { id: 'attivo', label: 'Attivo', emoji: '✨' },
  { id: 'al_top', label: 'Al top', emoji: '🔥' },
];

const DIGESTIVE_OPTIONS: Array<{
  id: DigestiveLevel;
  label: string;
  tone: FodmapLevel;
}> = [
  { id: 'leggero', label: 'Pancia leggera', tone: 'low' },
  { id: 'cosi_cosi', label: 'Così così', tone: 'moderate' },
  { id: 'gonfio', label: 'Un po’ gonfio', tone: 'high' },
];

export function OggiTab({
  selectedDate,
  todayKey,
  dayLog,
  yesterdayLog,
  daySummary,
  profile,
  homeWidgets,
  onShiftDate,
  onJumpToday,
  onOpenAddFood,
  onDeleteEntry,
  onUpdateEntry,
  onCopyMealFromYesterday,
  onSaveRecurringMeal,
  onOpenStepsSheet,
  onOpenHealthGuide,
  onSetWaterGlasses,
  onSetEnergy,
  onSetDigestive,
  onUpdateHomeWidgets,
}: {
  selectedDate: string;
  todayKey: string;
  dayLog: DayLog | undefined;
  yesterdayLog: DayLog | undefined;
  daySummary: DayCalorieSummary;
  profile: UserProfile;
  homeWidgets: WidgetPreference<HomeWidgetId>[];
  onShiftDate: (delta: number) => void;
  onJumpToday: () => void;
  onOpenAddFood: (meal: MealType) => void;
  onDeleteEntry: (entryId: string) => void;
  onUpdateEntry: (entry: LoggedFoodEntry) => void;
  onCopyMealFromYesterday: (meal: MealType) => void;
  onSaveRecurringMeal: (meal: MealType, customName: string) => void;
  onOpenStepsSheet: () => void;
  onOpenHealthGuide: () => void;
  onSetWaterGlasses: (glasses: number) => void;
  onSetEnergy: (level: EnergyLevel | undefined) => void;
  onSetDigestive: (level: DigestiveLevel | undefined) => void;
  onUpdateHomeWidgets: (next: WidgetPreference<HomeWidgetId>[]) => void;
}) {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [fodmapScope, setFodmapScope] = useState<'day' | MealType>('day');
  const [editingEntry, setEditingEntry] = useState<LoggedFoodEntry | null>(null);
  const [editGrams, setEditGrams] = useState('');
  const [editKcal, setEditKcal] = useState('');
  const [savingMealType, setSavingMealType] = useState<MealType | null>(null);
  const [savedMealTitle, setSavedMealTitle] = useState('');

  const dateLabel = formatFriendlyDateLabel(selectedDate, todayKey);
  const isToday = selectedDate === todayKey;
  const greeting = getTimeGreeting();

  // Circular SVG Ring calculations
  const radius = 76;
  const circumference = 2 * Math.PI * radius;
  const rawRatio =
    daySummary.dailyBudget > 0
      ? daySummary.consumedKcal / daySummary.dailyBudget
      : 0;
  const clampedRatio = Math.min(1, Math.max(0, rawRatio));
  const strokeDashoffset = circumference * (1 - clampedRatio);
  const isOverBudget = daySummary.remainingKcal < 0;
  const ringStrokeColor = isOverBudget
    ? 'var(--accent-rust)'
    : rawRatio >= 0.85
      ? 'var(--accent-sage)'
      : 'var(--accent-primary)';

  const openEntryEditor = (entry: LoggedFoodEntry) => {
    setEditingEntry(entry);
    setEditGrams(entry.grams ? String(entry.grams) : '');
    setEditKcal(String(entry.kcal));
  };

  const handleSaveEditedEntry = () => {
    if (!editingEntry) return;
    if (editingEntry.grams && editingEntry.grams > 0) {
      const nextGrams = Math.max(1, Math.round(Number(editGrams) || editingEntry.grams));
      const ratio = nextGrams / editingEntry.grams;
      const nextFodmap = editingEntry.fodmapPer100g
        ? scaleFodmapProfile(editingEntry.fodmapPer100g, nextGrams)
        : editingEntry.fodmap
          ? {
              fructans: Math.round(editingEntry.fodmap.fructans * ratio * 1000) / 1000,
              gos: Math.round(editingEntry.fodmap.gos * ratio * 1000) / 1000,
              lactose: Math.round(editingEntry.fodmap.lactose * ratio * 1000) / 1000,
              fructose: Math.round(editingEntry.fodmap.fructose * ratio * 1000) / 1000,
              sorbitol: Math.round(editingEntry.fodmap.sorbitol * ratio * 1000) / 1000,
              mannitol: Math.round(editingEntry.fodmap.mannitol * ratio * 1000) / 1000,
            }
          : undefined;

      onUpdateEntry({
        ...editingEntry,
        grams: nextGrams,
        portionLabel: `${nextGrams}g`,
        kcal: Math.round(editingEntry.kcal * ratio),
        protein: Math.round(editingEntry.protein * ratio * 10) / 10,
        carbs: Math.round(editingEntry.carbs * ratio * 10) / 10,
        fat: Math.round(editingEntry.fat * ratio * 10) / 10,
        fodmap: nextFodmap,
      });
    } else {
      const nextKcal = Math.max(1, Math.round(Number(editKcal) || editingEntry.kcal));
      onUpdateEntry({
        ...editingEntry,
        kcal: nextKcal,
      });
    }
    setEditingEntry(null);
  };

  const moveWidget = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= homeWidgets.length) return;
    const copy = homeWidgets.map((w) => ({ ...w }));
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onUpdateHomeWidgets(copy);
  };

  const toggleWidget = (id: HomeWidgetId) => {
    onUpdateHomeWidgets(
      homeWidgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w))
    );
  };

  const mealIcons: Record<MealType, typeof Coffee> = {
    colazione: Coffee,
    pranzo: Sun,
    cena: Moon,
    spuntini: Cookie,
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Greeting + Date Navigator + Customize */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-ink leading-tight">
            {greeting}
          </h1>
          <p className="text-xs text-muted">
            {formatShortDayMonth(selectedDate)}
            {daySummary.isFreeDay ? ' · Giorno Libero attivo' : ''}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex items-center rounded-full bg-card border border-line px-1 py-1 shadow-2xs">
            <button
              type="button"
              onClick={() => onShiftDate(-1)}
              aria-label="Giorno precedente"
              className="h-7 w-7 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onJumpToday}
              className="px-2.5 text-xs font-semibold text-ink min-w-[56px] text-center"
            >
              {dateLabel}
            </button>
            <button
              type="button"
              disabled={isToday}
              onClick={() => onShiftDate(1)}
              aria-label="Giorno successivo"
              className="h-7 w-7 rounded-full flex items-center justify-center text-muted hover:text-ink hover:bg-subtle disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            id="customize-home-btn"
            type="button"
            onClick={() => setCustomizeOpen(true)}
            title="Personalizza blocchi Oggi"
            className="inline-flex items-center gap-1 rounded-full bg-card border border-line px-3 py-2 text-xs font-semibold text-ink shadow-2xs hover:bg-subtle"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
            <span className="hidden min-[380px]:inline">Personalizza</span>
          </button>
        </div>
      </div>

      {/* HERO CARD: Bilancio Calorico */}
      <section className="cozy-card p-5 space-y-4">
        {daySummary.isFreeDay && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Giorno Libero · Budget al mantenimento</span>
          </div>
        )}

        <div className="flex flex-col items-center">
          <div className="relative h-48 w-48 flex items-center justify-center">
            <svg
              className="h-full w-full -rotate-90"
              viewBox="0 0 184 184"
              aria-label="Anello bilancio calorico"
            >
              <circle
                cx="92"
                cy="92"
                r={radius}
                fill="none"
                stroke="var(--ring-track)"
                strokeWidth="13"
              />
              <circle
                cx="92"
                cy="92"
                r={radius}
                fill="none"
                stroke={ringStrokeColor}
                strokeWidth="13"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{
                  transition: 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.3s ease',
                }}
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                {isOverBudget ? 'Oltre il budget' : 'Rimanenti'}
              </span>
              <span
                className={`num font-editorial text-4xl font-semibold tracking-tight mt-0.5 ${
                  isOverBudget ? 'text-rust' : 'text-ink'
                }`}
              >
                {isOverBudget
                  ? `+${formatItalianInt(Math.abs(daySummary.remainingKcal))}`
                  : formatItalianInt(daySummary.remainingKcal)}
              </span>
              <span className="text-xs text-muted mt-0.5">
                {isOverBudget ? 'kcal · Nessuna fretta' : 'kcal disponibili'}
              </span>
            </div>
          </div>

          {/* Visual Equation: Budget - Assunte = Rimanenti */}
          <div className="w-full mt-2 rounded-2xl bg-subtle/75 border border-line/70 px-3 py-2.5">
            <div className="grid grid-cols-5 items-center text-center">
              <div>
                <div className="text-[11px] text-muted">
                  {profile.includeStepCaloriesInBudget ? 'Budget + Passi' : 'Obiettivo'}
                </div>
                <div className="num text-sm font-semibold text-ink">
                  {formatItalianInt(daySummary.dailyBudget)}
                </div>
              </div>
              <div className="text-muted font-semibold text-sm">−</div>
              <div>
                <div className="text-[11px] text-muted">Assunte</div>
                <div className="num text-sm font-semibold text-terracotta">
                  {formatItalianInt(daySummary.consumedKcal)}
                </div>
              </div>
              <div className="text-muted font-semibold text-sm">=</div>
              <div>
                <div className="text-[11px] text-muted">
                  {isOverBudget ? 'Surplus' : 'Rimanenti'}
                </div>
                <div
                  className={`num text-sm font-semibold ${
                    isOverBudget ? 'text-rust' : 'text-sage'
                  }`}
                >
                  {isOverBudget
                    ? `+${formatItalianInt(Math.abs(daySummary.remainingKcal))}`
                    : formatItalianInt(daySummary.remainingKcal)}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full flex items-center justify-between text-[11px] text-muted px-1 mt-2 num">
            <span>
              Consumo reale (TDEE):{' '}
              <strong className="text-ink">
                {formatItalianInt(daySummary.tdee)} kcal
              </strong>
            </span>
            <span>
              BMR {formatItalianInt(daySummary.bmr)} + Passi +{daySummary.stepKcal}
            </span>
          </div>
        </div>

        <button
          id="hero-add-meal-btn"
          type="button"
          onClick={() => {
            const hour = new Date().getHours();
            const defaultMeal: MealType =
              hour < 11
                ? 'colazione'
                : hour < 15
                  ? 'pranzo'
                  : hour < 18
                    ? 'spuntini'
                    : 'cena';
            onOpenAddFood(defaultMeal);
          }}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover text-white font-semibold py-3.5 px-4 shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Aggiungi pasto</span>
        </button>
      </section>

      {/* DIARIO PASTI (4 Cards) */}
      <section className="space-y-3" aria-label="Diario pasti del giorno">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-editorial text-lg font-semibold text-ink">
            Diario dei pasti
          </h2>
          <span className="text-xs text-muted num">
            {dayLog?.entries.length ?? 0}{' '}
            {(dayLog?.entries.length ?? 0) === 1 ? 'voce' : 'voci'}
          </span>
        </div>

        {(['colazione', 'pranzo', 'cena', 'spuntini'] as MealType[]).map(
          (meal) => {
            const MealIcon = mealIcons[meal];
            const mealEntries = (dayLog?.entries ?? []).filter(
              (e) => e.meal === meal
            );
            const yesterdayMealEntries = (yesterdayLog?.entries ?? []).filter(
              (e) => e.meal === meal
            );
            const mealKcal = daySummary.byMeal[meal];
            const mealFodmap = daySummary.fodmapByMeal[meal];

            return (
              <div key={meal} className="cozy-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-9 w-9 rounded-2xl bg-subtle flex items-center justify-center text-terracotta shrink-0">
                      <MealIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          {MEAL_LABELS[meal]}
                        </h3>
                        {profile.lowFodmapMode && mealEntries.length > 0 && (
                          <FodmapBadge
                            level={mealFodmap.evaluation.level}
                            compact
                          />
                        )}
                      </div>
                      <div className="text-xs text-muted num">
                        {mealKcal > 0
                          ? `${formatItalianInt(mealKcal)} kcal`
                          : 'Nessun alimento registrato'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {mealEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSavingMealType(meal);
                          setSavedMealTitle(`La mia ${MEAL_LABELS[meal].toLowerCase()}`);
                        }}
                        title="Salva come pasto ricorrente"
                        className="h-8 w-8 rounded-xl bg-subtle hover:bg-subtle-hover flex items-center justify-center text-muted hover:text-ink"
                      >
                        <Bookmark className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {mealEntries.length === 0 &&
                      yesterdayMealEntries.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onCopyMealFromYesterday(meal)}
                          className="inline-flex items-center gap-1 rounded-xl bg-subtle hover:bg-subtle-hover border border-line px-2.5 py-1.5 text-[11px] font-semibold text-muted hover:text-ink"
                        >
                          <Copy className="h-3 w-3" />
                          <span>Copia da ieri</span>
                        </button>
                      )}

                    <button
                      type="button"
                      onClick={() => onOpenAddFood(meal)}
                      aria-label={`Aggiungi a ${MEAL_LABELS[meal]}`}
                      className="h-8 w-8 rounded-xl bg-terracotta-soft hover:bg-terracotta text-terracotta hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Plus className="h-4 w-4 stroke-[2.4]" />
                    </button>
                  </div>
                </div>

                {/* Gentle FODMAP Stacking Alert for this Meal */}
                {profile.lowFodmapMode &&
                  mealFodmap.stackingAlerts.map((alert) => (
                    <div
                      key={alert.subgroup}
                      className="flex items-start gap-2 rounded-2xl bg-amber-soft border border-amber/35 px-3 py-2.5 text-xs text-ink"
                    >
                      <AlertTriangle className="h-4 w-4 text-amber shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <span className="font-semibold text-amber">
                          Avviso Stacking FODMAP ·{' '}
                        </span>
                        <span>{alert.message}</span>
                      </div>
                    </div>
                  ))}

                {/* Logged Entries List */}
                {mealEntries.length > 0 && (
                  <div className="divide-y divide-line/60 pt-0.5">
                    {mealEntries.map((entry) => {
                      const entryEval = evaluateFodmapProfile(entry.fodmap);
                      const dotColor =
                        entryEval.level === 'low'
                          ? 'bg-sage'
                          : entryEval.level === 'moderate'
                            ? 'bg-amber'
                            : 'bg-rust';

                      return (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 py-2 first:pt-1 last:pb-0"
                        >
                          <button
                            type="button"
                            onClick={() => openEntryEditor(entry)}
                            className="flex-1 min-w-0 text-left group"
                          >
                            <div className="flex items-center gap-1.5">
                              {profile.lowFodmapMode && (
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${dotColor}`}
                                  title={`FODMAP: ${entryEval.level}`}
                                />
                              )}
                              <span className="text-sm font-medium text-ink truncate group-hover:text-terracotta transition-colors">
                                {entry.name}
                              </span>
                            </div>
                            <div className="text-xs text-muted num truncate">
                              {entry.brand ? `${entry.brand} · ` : ''}
                              {entry.portionLabel ??
                                (entry.grams ? `${entry.grams}g` : '1 porzione')}
                              {' · '}P {entry.protein}g · C {entry.carbs}g · G{' '}
                              {entry.fat}g
                            </div>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEntryEditor(entry)}
                              className="num text-sm font-semibold text-ink hover:text-terracotta"
                            >
                              {entry.kcal} kcal
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteEntry(entry.id)}
                              aria-label={`Rimuovi ${entry.name}`}
                              className="h-7 w-7 rounded-xl bg-subtle/80 hover:bg-rust-soft text-muted hover:text-rust flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }
        )}
      </section>

      {/* MODULAR CUSTOMIZABLE HOME WIDGETS */}
      {homeWidgets
        .filter((w) => w.enabled)
        .map((widget) => {
          if (widget.id === 'steps') {
            const stepsPct = Math.min(
              100,
              Math.round((daySummary.steps / Math.max(1, profile.stepsGoal)) * 100)
            );
            const syncClock = formatTimeHHMM(daySummary.syncedAt);

            return (
              <section key="steps" className="cozy-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={onOpenStepsSheet}
                    className="flex items-center gap-2.5 text-left"
                  >
                    <div className="h-10 w-10 rounded-2xl bg-amber-soft flex items-center justify-center text-amber shrink-0">
                      <Footprints className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">
                          Passi & Consumi
                        </h3>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            daySummary.stepBadge === 'da Salute'
                              ? 'bg-sage-soft text-sage'
                              : 'bg-subtle text-muted'
                          }`}
                        >
                          {daySummary.stepBadge}
                        </span>
                      </div>
                      <p className="text-xs text-muted num">
                        {syncClock
                          ? `Sincronizzato alle ${syncClock}`
                          : 'Tocca per aggiornare i passi in 1 tocco'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenHealthGuide}
                    className="rounded-xl bg-subtle hover:bg-subtle-hover px-2.5 py-1.5 text-[11px] font-semibold text-terracotta shrink-0"
                  >
                    Collega Salute
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onOpenStepsSheet}
                  className="w-full text-left space-y-2"
                >
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="num font-editorial text-2xl font-semibold text-ink">
                        {formatItalianInt(daySummary.steps)}
                      </span>
                      <span className="text-xs text-muted num ml-1.5">
                        / {formatItalianInt(profile.stepsGoal)} passi
                      </span>
                    </div>
                    <div className="text-xs num font-semibold text-sage">
                      +{daySummary.stepKcal} kcal attive
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-track overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber transition-all duration-300"
                      style={{ width: `${stepsPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted num pt-0.5">
                    <span>
                      Distanza: <strong className="text-ink">{formatItalianDecimal(daySummary.km, 2)} km</strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="h-3.5 w-3.5 text-terracotta" />
                      <span>
                        TDEE: <strong className="text-ink">{formatItalianInt(daySummary.tdee)} kcal</strong>
                      </span>
                    </span>
                  </div>
                </button>
              </section>
            );
          }

          if (widget.id === 'fodmap') {
            if (!profile.lowFodmapMode) return null;
            const activeFodmapProfile =
              fodmapScope === 'day'
                ? daySummary.fodmapDayTotals
                : daySummary.fodmapByMeal[fodmapScope].totals;

            return (
              <section key="fodmap" className="cozy-card p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Riepilogo 6 Sottogruppi FODMAP
                    </h3>
                    <p className="text-xs text-muted">
                      {fodmapScope === 'day'
                        ? 'Somma cumulativa della giornata'
                        : `Carico singolo pasto: ${MEAL_LABELS[fodmapScope]}`}
                    </p>
                  </div>
                  <FodmapBadge
                    level={evaluateFodmapProfile(activeFodmapProfile).level}
                    compact
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      ['day', 'Giornata'],
                      ['colazione', 'Colazione'],
                      ['pranzo', 'Pranzo'],
                      ['cena', 'Cena'],
                      ['spuntini', 'Spuntini'],
                    ] as const
                  ).map(([scope, label]) => (
                    <button
                      key={scope}
                      type="button"
                      onClick={() => setFodmapScope(scope)}
                      className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-semibold transition-colors ${
                        fodmapScope === scope
                          ? 'bg-sage text-white'
                          : 'bg-subtle text-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <FodmapSixBars profile={activeFodmapProfile} />
              </section>
            );
          }

          if (widget.id === 'macros') {
            const macros = [
              {
                label: 'Proteine',
                val: daySummary.proteinG,
                target: daySummary.macroTargets.proteinG,
                color: 'bg-sage',
              },
              {
                label: 'Carboidrati',
                val: daySummary.carbsG,
                target: daySummary.macroTargets.carbsG,
                color: 'bg-terracotta',
              },
              {
                label: 'Grassi buoni',
                val: daySummary.fatG,
                target: daySummary.macroTargets.fatG,
                color: 'bg-amber',
              },
            ];

            return (
              <section key="macros" className="cozy-card p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-ink">
                    Equilibrio Macro
                  </h3>
                  <span className="text-xs text-muted">Riferimento gentile</span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {macros.map((m) => {
                    const pct = Math.min(
                      100,
                      Math.round((m.val / Math.max(1, m.target)) * 100)
                    );
                    return (
                      <div
                        key={m.label}
                        className="rounded-2xl bg-subtle/70 border border-line/60 p-2.5 space-y-1.5"
                      >
                        <div className="text-xs font-medium text-muted">
                          {m.label}
                        </div>
                        <div className="num text-sm font-semibold text-ink">
                          {Math.round(m.val)}g{' '}
                          <span className="text-[11px] font-normal text-muted">
                            / {m.target}g
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-track overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${m.color}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          }

          if (widget.id === 'water') {
            const glasses = dayLog?.waterGlasses ?? 0;
            return (
              <section key="water" className="cozy-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="h-10 w-10 rounded-2xl bg-sage-soft flex items-center justify-center text-sage shrink-0">
                      <Droplets className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-ink">Acqua</h3>
                      <p className="text-xs text-muted num">
                        <strong className="text-ink">{glasses}</strong> / 8
                        bicchieri ({formatItalianDecimal(glasses * 0.25, 2)} L)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {glasses > 0 && (
                      <button
                        type="button"
                        onClick={() => onSetWaterGlasses(Math.max(0, glasses - 1))}
                        className="h-9 w-9 rounded-xl bg-subtle border border-line text-sm font-semibold text-muted hover:text-ink"
                      >
                        −
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSetWaterGlasses(Math.min(20, glasses + 1))}
                      className="inline-flex items-center gap-1 rounded-xl bg-sage text-white font-semibold px-3.5 py-2 text-xs"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Bicchiere</span>
                    </button>
                  </div>
                </div>
              </section>
            );
          }

          if (widget.id === 'energy') {
            return (
              <section key="energy" className="cozy-card p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <HeartHandshake className="h-4 w-4 text-terracotta" />
                  <h3 className="text-sm font-semibold text-ink">
                    Come ti senti oggi?
                  </h3>
                </div>

                <div>
                  <div className="text-xs text-muted mb-1.5">Energia generale</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {ENERGY_OPTIONS.map((opt) => {
                      const active = dayLog?.energy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            onSetEnergy(active ? undefined : opt.id)
                          }
                          className={`rounded-2xl py-2 px-1.5 text-center border transition-all ${
                            active
                              ? 'bg-terracotta-soft border-terracotta text-ink font-semibold'
                              : 'bg-subtle/70 border-line text-muted'
                          }`}
                        >
                          <div className="text-sm">{opt.emoji}</div>
                          <div className="text-[11px] mt-0.5">{opt.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {profile.lowFodmapMode && (
                  <div>
                    <div className="text-xs text-muted mb-1.5">
                      Benessere digestivo (alimenta le correlazioni FODMAP)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {DIGESTIVE_OPTIONS.map((opt) => {
                        const active = dayLog?.digestive === opt.id;
                        const activeStyle =
                          opt.tone === 'low'
                            ? 'bg-sage-soft border-sage text-sage'
                            : opt.tone === 'moderate'
                              ? 'bg-amber-soft border-amber text-amber'
                              : 'bg-rust-soft border-rust text-rust';
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              onSetDigestive(active ? undefined : opt.id)
                            }
                            className={`rounded-2xl py-2 px-2 text-xs font-semibold border transition-all ${
                              active
                                ? activeStyle
                                : 'bg-subtle/70 border-line text-muted'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            );
          }

          return null;
        })}

      {/* MODAL: Edit Logged Entry */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
          style={{ backgroundColor: 'var(--overlay-backdrop)' }}
          onClick={() => setEditingEntry(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card border-t border-line p-4 safe-bottom-sheet space-y-3.5 animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-editorial text-lg font-semibold text-ink truncate pr-2">
                Modifica · {editingEntry.name}
              </h4>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editingEntry.grams && editingEntry.grams > 0 ? (
              <label className="block">
                <span className="text-xs font-semibold text-muted">
                  Quantità in grammi (ricalcola kcal, macro e FODMAP)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={editGrams}
                  onChange={(e) => setEditGrams(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink num font-semibold"
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-xs font-semibold text-muted">
                  Calorie (kcal)
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={editKcal}
                  onChange={(e) => setEditKcal(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink num font-semibold"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onDeleteEntry(editingEntry.id);
                  setEditingEntry(null);
                }}
                className="rounded-2xl bg-rust-soft text-rust font-semibold py-2.5 text-xs"
              >
                Elimina voce
              </button>
              <button
                type="button"
                onClick={handleSaveEditedEntry}
                className="rounded-2xl bg-terracotta text-white font-semibold py-2.5 text-xs"
              >
                Salva modifica
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Save Recurring Meal */}
      {savingMealType && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
          style={{ backgroundColor: 'var(--overlay-backdrop)' }}
          onClick={() => setSavingMealType(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card border-t border-line p-4 safe-bottom-sheet space-y-3 animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="font-editorial text-lg font-semibold text-ink">
                Salva pasto ricorrente
              </h4>
              <button
                type="button"
                onClick={() => setSavingMealType(null)}
                className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">
              Potrai reinserire tutti gli alimenti di questa{' '}
              {MEAL_LABELS[savingMealType].toLowerCase()} ogni giorno con 1 solo
              tocco dalla scheda “Salvati”.
            </p>
            <input
              type="text"
              value={savedMealTitle}
              onChange={(e) => setSavedMealTitle(e.target.value)}
              placeholder="Es. La mia colazione preferita"
              className="w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink"
            />
            <button
              type="button"
              disabled={!savedMealTitle.trim()}
              onClick={() => {
                onSaveRecurringMeal(savingMealType, savedMealTitle.trim());
                setSavingMealType(null);
              }}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta text-white font-semibold py-3 text-sm"
            >
              <Check className="h-4 w-4" />
              <span>Salva nei miei pasti</span>
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Customize Home Blocks */}
      {customizeOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
          style={{ backgroundColor: 'var(--overlay-backdrop)' }}
          onClick={() => setCustomizeOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl bg-card border-t border-line p-4 safe-bottom-sheet space-y-3 animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-ink">
                  Personalizza Oggi
                </h3>
                <p className="text-xs text-muted">
                  Scegli quali blocchi mostrare e in che ordine
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {homeWidgets.map((w, idx) => {
                const disabledByProfile =
                  w.id === 'fodmap' && !profile.lowFodmapMode;
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-subtle/80 border border-line px-3 py-2.5"
                  >
                    <label className="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        checked={w.enabled && !disabledByProfile}
                        disabled={disabledByProfile}
                        onChange={() => toggleWidget(w.id)}
                        className="h-4 w-4 accent-[#D47452]"
                      />
                      <span className="text-xs font-semibold text-ink truncate">
                        {HOME_WIDGET_NAMES[w.id]}
                        {disabledByProfile ? ' (attiva Low-FODMAP)' : ''}
                      </span>
                    </label>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveWidget(idx, -1)}
                        aria-label="Sposta su"
                        className="h-7 w-7 rounded-lg bg-card border border-line flex items-center justify-center text-muted disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === homeWidgets.length - 1}
                        onClick={() => moveWidget(idx, 1)}
                        aria-label="Sposta giù"
                        className="h-7 w-7 rounded-lg bg-card border border-line flex items-center justify-center text-muted disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              className="w-full rounded-2xl bg-terracotta text-white font-semibold py-3 text-sm"
            >
              Fatto
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
