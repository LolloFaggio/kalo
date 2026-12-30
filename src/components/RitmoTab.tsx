import { useMemo, useState } from 'react';
import {
  CalendarHeart,
  RefreshCw,
  Sparkles,
  SunMedium,
} from 'lucide-react';
import type { DayLog, GoalPreset, UserProfile } from '../types/kalo';
import {
  calculateWeeklySummary,
  GOAL_LABELS,
  MIN_SAFE_BUDGET_KCAL,
  type DayCalorieSummary,
} from '../lib/calorieEngine';
import { selectContextualSpinta } from '../data/dailySpinte';
import {
  formatItalianInt,
  formatWeekdayShort,
  getMondayWeekKeys,
} from '../lib/dateUtils';

export function RitmoTab({
  todayKey,
  selectedDate,
  todaySummary,
  daysMap,
  profile,
  onToggleFreeDay,
  onUpdateProfile,
}: {
  todayKey: string;
  selectedDate: string;
  todaySummary: DayCalorieSummary;
  daysMap: Record<string, DayLog>;
  profile: UserProfile;
  onToggleFreeDay: (dateKey: string) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
}) {
  const [spintaOffset, setSpintaOffset] = useState(0);

  const weekKeys = useMemo(
    () => getMondayWeekKeys(selectedDate),
    [selectedDate]
  );

  const weekly = useMemo(
    () => calculateWeeklySummary(weekKeys, daysMap, profile),
    [weekKeys, daysMap, profile]
  );

  const spinta = useMemo(
    () => selectContextualSpinta(todaySummary, profile, spintaOffset),
    [todaySummary, profile, spintaOffset]
  );

  const weeklyProgressPct = Math.min(
    100,
    Math.round(
      (weekly.weeklyConsumed / Math.max(1, weekly.weeklyBudget)) * 100
    )
  );

  const maxDayBar = Math.max(
    ...weekly.days.map((d) => Math.max(d.dailyBudget, d.consumedKcal)),
    2000
  );

  return (
    <div className="space-y-4 pb-6">
      <div className="pt-1">
        <h1 className="font-editorial text-2xl font-semibold text-ink">
          Il tuo Ritmo
        </h1>
        <p className="text-xs text-muted">
          L’equilibrio si costruisce sulla settimana intera, mai su un singolo
          pasto
        </p>
      </div>

      {/* SPINTA DEL GIORNO */}
      <section className="cozy-card p-4 space-y-2.5 border-terracotta/25">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-terracotta-soft px-2.5 py-1 text-[11px] font-semibold text-terracotta">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Spinta del Giorno</span>
          </span>
          <button
            type="button"
            onClick={() => setSpintaOffset((n) => n + 1)}
            className="inline-flex items-center gap-1 rounded-full bg-subtle hover:bg-subtle-hover px-2.5 py-1 text-[11px] font-semibold text-muted hover:text-ink"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Altro spunto</span>
          </button>
        </div>
        <h2 className="font-editorial text-lg font-semibold text-ink leading-snug">
          {spinta.title}
        </h2>
        <p className="text-xs text-muted leading-relaxed">{spinta.body}</p>
      </section>

      {/* BILANCIO SETTIMANALE ANTI-SENSO DI COLPA */}
      <section className="cozy-card p-4 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Budget Settimanale (Lun – Dom)
            </h3>
            <p className="text-xs text-muted">
              Una cena più ricca si assorbe serenamente nei 7 giorni
            </p>
          </div>
          <CalendarHeart className="h-4 w-4 text-sage shrink-0" />
        </div>

        <div className="rounded-2xl bg-subtle/75 border border-line p-3.5 space-y-2">
          <div className="flex items-baseline justify-between">
            <div>
              <span className="num font-editorial text-2xl font-semibold text-ink">
                {formatItalianInt(weekly.weeklyConsumed)}
              </span>
              <span className="text-xs text-muted num ml-1">
                / {formatItalianInt(weekly.weeklyBudget)} kcal settimanali
              </span>
            </div>
            <span
              className={`text-xs num font-semibold ${
                weekly.weeklyRemaining >= 0 ? 'text-sage' : 'text-rust'
              }`}
            >
              {weekly.weeklyRemaining >= 0
                ? `${formatItalianInt(weekly.weeklyRemaining)} rimanenti`
                : `+${formatItalianInt(Math.abs(weekly.weeklyRemaining))} oltre`}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-track overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                weekly.weeklyRemaining >= 0 ? 'bg-sage' : 'bg-rust'
              }`}
              style={{ width: `${weeklyProgressPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted num">
            <span>
              Media giorni registrati:{' '}
              <strong className="text-ink">
                {formatItalianInt(weekly.averageConsumedLoggedDays)} kcal
              </strong>
            </span>
            <span>
              Giorni Liberi usati:{' '}
              <strong className="text-ink">
                {weekly.freeDaysUsed}/{weekly.freeDaysAllowed}
              </strong>
            </span>
          </div>
        </div>

        {/* 7-Day Columns Mon-Sun (tap any day to toggle Giorno Libero) */}
        <div className="space-y-2">
          <div className="grid grid-cols-7 gap-1.5 pt-1">
            {weekly.days.map((d) => {
              const isTodayCol = d.date === todayKey;
              const barPct = Math.min(
                100,
                Math.max(
                  d.consumedKcal > 0 ? 10 : 4,
                  Math.round((d.consumedKcal / maxDayBar) * 100)
                )
              );
              const budgetLinePct = Math.min(
                100,
                Math.round((d.dailyBudget / maxDayBar) * 100)
              );

              const barColor = d.isFreeDay
                ? 'bg-amber'
                : d.consumedKcal === 0
                  ? 'bg-track'
                  : d.consumedKcal <= d.dailyBudget + 80
                    ? 'bg-sage'
                    : 'bg-terracotta';

              return (
                <button
                  key={d.date}
                  type="button"
                  onClick={() => onToggleFreeDay(d.date)}
                  title="Tocca per attivare/disattivare Giorno Libero"
                  className={`flex flex-col items-center rounded-2xl p-1.5 border transition-colors ${
                    isTodayCol
                      ? 'bg-subtle border-terracotta/50'
                      : 'bg-card border-line/60 hover:bg-subtle/50'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-ink">
                    {formatWeekdayShort(d.date)}
                  </span>
                  <div className="relative h-20 w-4 my-1.5 rounded-full bg-track/70 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-full transition-all ${barColor}`}
                      style={{ height: `${barPct}%` }}
                    />
                    <div
                      className="absolute left-0 right-0 border-t border-dashed border-ink/40"
                      style={{ bottom: `${budgetLinePct}%` }}
                    />
                  </div>
                  <span className="num text-[10px] text-muted">
                    {d.isFreeDay
                      ? 'Libero'
                      : d.consumedKcal > 0
                        ? formatItalianInt(d.consumedKcal)
                        : '—'}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-muted">
              Tocca un giorno per segnarlo come <strong>Giorno Libero</strong>
            </span>
            <button
              type="button"
              onClick={() => onToggleFreeDay(selectedDate)}
              className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors ${
                todaySummary.isFreeDay
                  ? 'bg-amber-soft border-amber text-amber'
                  : 'bg-subtle border-line text-ink'
              }`}
            >
              <SunMedium className="h-3.5 w-3.5" />
              <span>
                {todaySummary.isFreeDay
                  ? 'Oggi è Giorno Libero'
                  : 'Segna oggi Giorno Libero'}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* CONTROLLI RAPIDI DEL RITMO */}
      <section className="cozy-card p-4 space-y-3.5">
        <h3 className="text-sm font-semibold text-ink">
          Regola rapidamente i tuoi obiettivi
        </h3>

        <div>
          <span className="text-xs text-muted block mb-1.5">
            Obiettivo calorico
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                'mild_deficit',
                'strong_deficit',
                'maintenance',
                'light_surplus',
                'custom',
              ] as GoalPreset[]
            ).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onUpdateProfile({ goalPreset: preset })}
                className={`rounded-2xl px-3 py-2 text-left border transition-colors ${
                  profile.goalPreset === preset
                    ? 'bg-terracotta-soft border-terracotta text-ink'
                    : 'bg-subtle/70 border-line text-muted'
                } ${preset === 'custom' ? 'col-span-2' : ''}`}
              >
                <div className="text-xs font-semibold text-ink">
                  {GOAL_LABELS[preset].label}
                </div>
                <div className="text-[11px] num text-muted">
                  {GOAL_LABELS[preset].tag}
                </div>
              </button>
            ))}
          </div>

          {profile.goalPreset === 'custom' && (
            <div className="mt-2 flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                value={profile.customBudgetKcal}
                onChange={(e) =>
                  onUpdateProfile({
                    customBudgetKcal: Math.max(
                      MIN_SAFE_BUDGET_KCAL,
                      Math.round(Number(e.target.value) || 1700)
                    ),
                  })
                }
                className="flex-1 rounded-2xl bg-subtle border border-line px-3.5 py-2 text-ink num font-semibold"
              />
              <span className="text-xs text-muted">kcal / giorno</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div>
            <span className="text-xs text-muted block mb-1">
              Obiettivo passi / giorno
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[6000, 8000, 10000, 12000].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdateProfile({ stepsGoal: s })}
                  className={`rounded-xl py-1.5 text-xs num font-semibold border ${
                    profile.stepsGoal === s
                      ? 'bg-terracotta text-white border-terracotta'
                      : 'bg-subtle text-ink border-line'
                  }`}
                >
                  {formatItalianInt(s)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-xs text-muted block mb-1">
              Giorni Liberi / settimana
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {([0, 1, 2] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onUpdateProfile({ weeklyFreeDays: n })}
                  className={`rounded-xl py-3 text-sm num font-semibold border ${
                    profile.weeklyFreeDays === n
                      ? 'bg-sage text-white border-sage'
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
    </div>
  );
}
