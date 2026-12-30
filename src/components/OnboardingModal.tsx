import { useState } from 'react';
import { Check, Leaf, Sparkles } from 'lucide-react';
import type {
  ActivityLevel,
  BiologicalSex,
  DietPreference,
  GoalPreset,
  UserProfile,
} from '../types/kalo';
import {
  ACTIVITY_LABELS,
  calculateBaseBurn,
  calculateBMR,
  GOAL_ADJUSTMENTS,
  GOAL_LABELS,
  MIN_SAFE_BUDGET_KCAL,
} from '../lib/calorieEngine';
import { formatItalianInt } from '../lib/dateUtils';

export function OnboardingModal({
  initialProfile,
  onComplete,
  onStartDemo,
}: {
  initialProfile: UserProfile;
  onComplete: (profile: UserProfile) => void;
  onStartDemo: () => void;
}) {
  const [sex, setSex] = useState<BiologicalSex>(initialProfile.sex);
  const [age, setAge] = useState(String(initialProfile.age));
  const [weightKg, setWeightKg] = useState(String(initialProfile.weightKg));
  const [heightCm, setHeightCm] = useState(String(initialProfile.heightCm));
  const [dietPreference, setDietPreference] = useState<DietPreference>(
    initialProfile.dietPreference
  );
  const [lowFodmapMode, setLowFodmapMode] = useState(
    initialProfile.lowFodmapMode
  );
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(
    initialProfile.activityLevel
  );
  const [goalPreset, setGoalPreset] = useState<GoalPreset>(
    initialProfile.goalPreset
  );
  const [customBudget, setCustomBudget] = useState(
    String(initialProfile.customBudgetKcal)
  );
  const [stepsGoal, setStepsGoal] = useState(String(initialProfile.stepsGoal));
  const [weeklyFreeDays, setWeeklyFreeDays] = useState<0 | 1 | 2>(
    initialProfile.weeklyFreeDays
  );

  const parsedProfile: UserProfile = {
    sex,
    age: Math.min(100, Math.max(15, Math.round(Number(age) || 31))),
    weightKg: Math.min(
      230,
      Math.max(38, Math.round((Number(weightKg.replace(',', '.')) || 64) * 10) / 10)
    ),
    heightCm: Math.min(225, Math.max(130, Math.round(Number(heightCm) || 167))),
    dietPreference,
    lowFodmapMode,
    activityLevel,
    goalPreset,
    customBudgetKcal: Math.min(
      5000,
      Math.max(MIN_SAFE_BUDGET_KCAL, Math.round(Number(customBudget) || 1750))
    ),
    stepsGoal: Math.min(35000, Math.max(2000, Math.round(Number(stepsGoal) || 8000))),
    weeklyFreeDays,
    includeStepCaloriesInBudget: true,
    onboarded: true,
  };

  const bmr = calculateBMR(parsedProfile);
  const baseBurn = calculateBaseBurn(parsedProfile);
  const previewBaseBudget =
    goalPreset === 'custom'
      ? parsedProfile.customBudgetKcal
      : Math.max(
          MIN_SAFE_BUDGET_KCAL,
          baseBurn + GOAL_ADJUSTMENTS[goalPreset]
        );

  return (
    <div className="min-h-dvh w-full bg-base text-ink flex justify-center">
      <div className="w-full max-w-md px-4 safe-top pb-10">
        <div className="pt-3 pb-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-terracotta-soft px-3 py-1 text-xs font-semibold text-terracotta mb-3">
            <Leaf className="h-3.5 w-3.5" />
            <span>Benvenuto su Kalo</span>
          </div>
          <h1 className="font-editorial text-3xl font-semibold tracking-tight text-ink">
            Il tuo equilibrio, senza ansia.
          </h1>
          <p className="mt-1.5 text-sm text-muted leading-relaxed">
            Configura in un minuto il tuo metabolismo, la tua alimentazione e i
            passi. Tutti i dati restano solo sul tuo telefono.
          </p>
        </div>

        <div className="space-y-4">
          {/* Profilo metabolico */}
          <section className="cozy-card p-4 space-y-3.5">
            <div>
              <h2 className="text-sm font-semibold text-ink">
                1. Dati per il metabolismo basale
              </h2>
              <p className="text-xs text-muted">
                Usati esclusivamente per la formula scientifica Mifflin-St Jeor.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['female', 'male'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSex(s)}
                  className={`rounded-2xl py-2.5 px-3 text-sm font-medium border transition-all ${
                    sex === s
                      ? 'bg-terracotta text-white border-terracotta shadow-sm'
                      : 'bg-subtle text-ink border-line'
                  }`}
                >
                  {s === 'female' ? 'Donna' : 'Uomo'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="block">
                <span className="text-xs font-medium text-muted">Età</span>
                <input
                  id="onboard-age"
                  type="number"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3 py-2 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-muted">Peso (kg)</span>
                <input
                  id="onboard-weight"
                  type="text"
                  inputMode="decimal"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3 py-2 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-muted">Altezza (cm)</span>
                <input
                  id="onboard-height"
                  type="number"
                  inputMode="numeric"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3 py-2 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
              </label>
            </div>

            <div>
              <span className="text-xs font-medium text-muted block mb-1.5">
                Stile di giornata (esclusi i passi)
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(
                  ['sedentary', 'light', 'moderate', 'active'] as ActivityLevel[]
                ).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setActivityLevel(lvl)}
                    className={`rounded-2xl p-2.5 text-left border transition-all ${
                      activityLevel === lvl
                        ? 'bg-terracotta-soft border-terracotta text-ink'
                        : 'bg-subtle/70 border-line text-ink'
                    }`}
                  >
                    <div className="text-xs font-semibold">
                      {ACTIVITY_LABELS[lvl].label}
                    </div>
                    <div className="text-[11px] text-muted leading-tight mt-0.5">
                      {ACTIVITY_LABELS[lvl].description}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Alimentazione & FODMAP */}
          <section className="cozy-card p-4 space-y-3.5">
            <h2 className="text-sm font-semibold text-ink">
              2. Alimentazione & Controllo FODMAP
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['vegetarian', 'Vegetariana'],
                  ['vegan', 'Vegana'],
                  ['omnivore', 'Onnivora'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setDietPreference(val)}
                  className={`rounded-2xl py-2.5 px-2 text-xs font-semibold border transition-all ${
                    dietPreference === val
                      ? 'bg-sage text-white border-sage'
                      : 'bg-subtle text-ink border-line'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setLowFodmapMode((v) => !v)}
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-subtle/80 border border-line p-3 text-left"
            >
              <div>
                <div className="text-sm font-semibold text-ink">
                  Modalità Low-FODMAP
                </div>
                <div className="text-xs text-muted mt-0.5">
                  Traccia i 6 sottogruppi, avvisa sull’accumulo (stacking) e
                  analizza le etichette.
                </div>
              </div>
              <div
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${
                  lowFodmapMode ? 'bg-sage' : 'bg-line-strong'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    lowFodmapMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>
          </section>

          {/* Obiettivo calorico e ritmo */}
          <section className="cozy-card p-4 space-y-3.5">
            <h2 className="text-sm font-semibold text-ink">
              3. Il tuo obiettivo e ritmo
            </h2>
            <div className="space-y-2">
              {(
                [
                  'mild_deficit',
                  'strong_deficit',
                  'maintenance',
                  'light_surplus',
                  'custom',
                ] as GoalPreset[]
              ).map((preset) => {
                const active = goalPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setGoalPreset(preset)}
                    className={`w-full flex items-center justify-between rounded-2xl px-3.5 py-2.5 border text-left transition-all ${
                      active
                        ? 'bg-terracotta-soft border-terracotta'
                        : 'bg-subtle/60 border-line'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-ink">
                        {GOAL_LABELS[preset].label}
                      </div>
                      <div className="text-xs text-muted">
                        {GOAL_LABELS[preset].description}
                      </div>
                    </div>
                    <span className="num text-xs font-semibold px-2.5 py-1 rounded-full bg-card border border-line text-ink shrink-0 ml-2">
                      {GOAL_LABELS[preset].tag}
                    </span>
                  </button>
                );
              })}
            </div>

            {goalPreset === 'custom' && (
              <label className="block pt-1">
                <span className="text-xs font-medium text-muted">
                  Budget calorico base giornaliero (kcal)
                </span>
                <input
                  id="onboard-custom-kcal"
                  type="number"
                  inputMode="numeric"
                  value={customBudget}
                  onChange={(e) => setCustomBudget(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3.5 py-2.5 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
              </label>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="block">
                <span className="text-xs font-medium text-muted">
                  Traguardo passi / giorno
                </span>
                <input
                  id="onboard-steps-goal"
                  type="number"
                  inputMode="numeric"
                  step={500}
                  value={stepsGoal}
                  onChange={(e) => setStepsGoal(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-subtle border border-line px-3 py-2 text-ink num font-semibold focus:outline-none focus:border-terracotta"
                />
              </label>
              <div>
                <span className="text-xs font-medium text-muted block">
                  Giorni Liberi / settimana
                </span>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {([0, 1, 2] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setWeeklyFreeDays(n)}
                      className={`rounded-2xl py-2 text-sm num font-semibold border ${
                        weeklyFreeDays === n
                          ? 'bg-terracotta text-white border-terracotta'
                          : 'bg-subtle text-ink border-line'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Riepilogo live & CTA */}
          <section className="cozy-card p-4 space-y-3">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Metabolismo basale (BMR)</span>
              <span className="num font-semibold text-ink">
                {formatItalianInt(bmr)} kcal
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-ink">
                Budget base (+ calorie dei tuoi passi)
              </span>
              <span className="num font-editorial text-xl font-semibold text-terracotta">
                {formatItalianInt(previewBaseBudget)} kcal
              </span>
            </div>

            <button
              id="onboard-submit-btn"
              type="button"
              onClick={() => onComplete(parsedProfile)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover text-white font-semibold py-3.5 px-4 shadow-sm transition-colors"
            >
              <Check className="h-4 w-4" />
              <span>Inizia il tuo equilibrio</span>
            </button>

            <button
              id="onboard-demo-btn"
              type="button"
              onClick={onStartDemo}
              className="w-full flex items-center justify-center gap-1.5 rounded-2xl bg-subtle hover:bg-subtle-hover text-muted text-xs font-semibold py-2.5 px-3 transition-colors"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber" />
              <span>Oppure esplora subito con 30 giorni di Demo</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}
