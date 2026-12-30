import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Footprints,
  HeartPulse,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  DayLog,
  FodmapSubgroup,
  MealType,
  StatsChartId,
  UserProfile,
  WidgetPreference,
} from '../types/kalo';
import { calculateDaySummary } from '../lib/calorieEngine';
import {
  formatItalianDecimal,
  formatItalianInt,
  formatShortDayMonth,
  getDateRangeKeys,
  isWeekendDateKey,
} from '../lib/dateUtils';
import {
  FODMAP_SUBGROUP_META,
  FODMAP_SUBGROUPS,
} from '../lib/fodmapEngine';
import { MEAL_LABELS } from './AddFoodSheet';

const CHART_TITLES: Record<StatsChartId, string> = {
  intake_vs_goal: 'Calorie Assunte vs Obiettivo',
  energy_balance: 'Bilancio Energetico (Assunte vs Bruciate)',
  meals_and_macros: 'Distribuzione Pasti & Macro',
  steps_trend: 'Andamento Passi & Kcal Attive',
  weekday_vs_weekend: 'Feriali vs Weekend',
  fodmap_wellbeing: 'FODMAP, Passi & Benessere',
};

export function StatisticheTab({
  todayKey,
  daysMap,
  profile,
  statsCharts,
  onUpdateStatsCharts,
}: {
  todayKey: string;
  daysMap: Record<string, DayLog>;
  profile: UserProfile;
  statsCharts: WidgetPreference<StatsChartId>[];
  onUpdateStatsCharts: (next: WidgetPreference<StatsChartId>[]) => void;
}) {
  const [period, setPeriod] = useState<7 | 30 | 90>(7);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [selectedIntakeIdx, setSelectedIntakeIdx] = useState<number | null>(null);
  const [selectedBalanceIdx, setSelectedBalanceIdx] = useState<number | null>(null);
  const [selectedStepsIdx, setSelectedStepsIdx] = useState<number | null>(null);

  const rangeKeys = useMemo(
    () => getDateRangeKeys(todayKey, period),
    [todayKey, period]
  );

  const daySummaries = useMemo(
    () =>
      rangeKeys.map((dateKey) => ({
        dateKey,
        log: daysMap[dateKey],
        summary: calculateDaySummary(daysMap[dateKey], profile, dateKey),
      })),
    [rangeKeys, daysMap, profile]
  );

  const loggedDays = useMemo(
    () => daySummaries.filter((d) => d.summary.hasFoodEntries),
    [daySummaries]
  );

  const moveChart = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= statsCharts.length) return;
    const copy = statsCharts.map((c) => ({ ...c }));
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onUpdateStatsCharts(copy);
  };

  const toggleChart = (id: StatsChartId) => {
    onUpdateStatsCharts(
      statsCharts.map((c) => (c.id === id ? { ...c, enabled: !c.enabled } : c))
    );
  };

  // Sample points nicely for 90-day SVG bar density while keeping exact period metrics
  const chartPoints = useMemo(() => {
    if (daySummaries.length <= 30) return daySummaries;
    // Group 90 days into 30 3-day buckets for clean, non-overlapping touch bars
    const buckets: typeof daySummaries = [];
    for (let i = 0; i < daySummaries.length; i += 3) {
      const slice = daySummaries.slice(i, i + 3);
      const last = slice[slice.length - 1];
      const avgConsumed = Math.round(
        slice.reduce((a, x) => a + x.summary.consumedKcal, 0) / slice.length
      );
      const avgBudget = Math.round(
        slice.reduce((a, x) => a + x.summary.dailyBudget, 0) / slice.length
      );
      const avgTdee = Math.round(
        slice.reduce((a, x) => a + x.summary.tdee, 0) / slice.length
      );
      const avgSteps = Math.round(
        slice.reduce((a, x) => a + x.summary.steps, 0) / slice.length
      );
      const avgStepKcal = Math.round(
        slice.reduce((a, x) => a + x.summary.stepKcal, 0) / slice.length
      );
      buckets.push({
        ...last,
        summary: {
          ...last.summary,
          consumedKcal: avgConsumed,
          dailyBudget: avgBudget,
          tdee: avgTdee,
          steps: avgSteps,
          stepKcal: avgStepKcal,
          hasFoodEntries: slice.some((s) => s.summary.hasFoodEntries),
        },
      });
    }
    return buckets;
  }, [daySummaries]);

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-2 pt-1">
        <div>
          <h1 className="font-editorial text-2xl font-semibold text-ink">
            Statistiche
          </h1>
          <p className="text-xs text-muted">
            Tocca qualsiasi barra per leggere il dettaglio del giorno
          </p>
        </div>

        <button
          id="customize-stats-btn"
          type="button"
          onClick={() => setCustomizeOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-card border border-line px-3 py-2 text-xs font-semibold text-ink shadow-2xs hover:bg-subtle"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-terracotta" />
          <span>Personalizza</span>
        </button>
      </div>

      {/* Period Selector: 7 | 30 | 90 Giorni */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-card border border-line p-1 shadow-2xs">
        {([7, 30, 90] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => {
              setPeriod(p);
              setSelectedIntakeIdx(null);
              setSelectedBalanceIdx(null);
              setSelectedStepsIdx(null);
            }}
            className={`rounded-xl py-2 text-xs num font-semibold transition-all ${
              period === p
                ? 'bg-terracotta text-white shadow-xs'
                : 'text-muted hover:text-ink'
            }`}
          >
            {p} Giorni
          </button>
        ))}
      </div>

      {/* Render active charts in user-chosen order */}
      {statsCharts
        .filter((c) => c.enabled)
        .map((chart) => {
          /* 1. CALORIE ASSUNTE VS OBIETTIVO */
          if (chart.id === 'intake_vs_goal') {
            const avgConsumed =
              loggedDays.length > 0
                ? Math.round(
                    loggedDays.reduce((a, d) => a + d.summary.consumedKcal, 0) /
                      loggedDays.length
                  )
                : 0;
            const avgBudget = Math.round(
              daySummaries.reduce((a, d) => a + d.summary.dailyBudget, 0) /
                Math.max(1, daySummaries.length)
            );
            const daysInTarget = loggedDays.filter(
              (d) => d.summary.consumedKcal <= d.summary.dailyBudget + 75
            ).length;

            const maxVal = Math.max(
              avgBudget * 1.2,
              ...chartPoints.map((p) => p.summary.consumedKcal),
              1800
            );
            const inspected =
              selectedIntakeIdx !== null && chartPoints[selectedIntakeIdx]
                ? chartPoints[selectedIntakeIdx]
                : chartPoints[chartPoints.length - 1];

            const svgW = 320;
            const svgH = 136;
            const padTop = 10;
            const padBot = 20;
            const plotH = svgH - padTop - padBot;
            const stepW = svgW / chartPoints.length;
            const barW = Math.max(3, Math.min(18, stepW * 0.62));
            const goalY = padTop + plotH * (1 - avgBudget / maxVal);

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      1. Calorie Assunte vs Obiettivo
                    </h3>
                    <p className="text-xs text-muted num">
                      Media: <strong className="text-ink">{formatItalianInt(avgConsumed)} kcal</strong>{' '}
                      · Giorni in target:{' '}
                      <strong className="text-sage">
                        {daysInTarget}/{loggedDays.length || 0}
                      </strong>
                    </p>
                  </div>
                  <BarChart3 className="h-4 w-4 text-terracotta shrink-0" />
                </div>

                {inspected && (
                  <div className="flex items-center justify-between rounded-xl bg-subtle/80 px-3 py-1.5 text-xs num">
                    <span className="font-semibold text-ink">
                      {formatShortDayMonth(inspected.dateKey)}
                    </span>
                    <span className="text-muted">
                      Assunte{' '}
                      <strong className="text-terracotta">
                        {formatItalianInt(inspected.summary.consumedKcal)}
                      </strong>{' '}
                      / Budget {formatItalianInt(inspected.summary.dailyBudget)} kcal
                    </span>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-36 overflow-visible select-none"
                >
                  <line
                    x1={0}
                    y1={goalY}
                    x2={svgW}
                    y2={goalY}
                    stroke="var(--text-muted)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  {chartPoints.map((pt, idx) => {
                    const val = pt.summary.consumedKcal;
                    const h = Math.max(val > 0 ? 4 : 2, (val / maxVal) * plotH);
                    const x = idx * stepW + (stepW - barW) / 2;
                    const y = padTop + plotH - h;
                    const over = val > pt.summary.dailyBudget + 75;
                    const fill =
                      val === 0
                        ? 'var(--ring-track)'
                        : over
                          ? 'var(--accent-rust)'
                          : 'var(--accent-primary)';
                    const isSelected = selectedIntakeIdx === idx;
                    const showLabel =
                      chartPoints.length <= 7 ||
                      idx === 0 ||
                      idx === Math.floor(chartPoints.length / 2) ||
                      idx === chartPoints.length - 1;

                    return (
                      <g
                        key={pt.dateKey}
                        onClick={() => setSelectedIntakeIdx(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={idx * stepW}
                          y={0}
                          width={stepW}
                          height={svgH}
                          fill="transparent"
                        />
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx={Math.min(6, barW / 2)}
                          fill={fill}
                          opacity={
                            selectedIntakeIdx === null || isSelected ? 1 : 0.55
                          }
                        />
                        {showLabel && (
                          <text
                            x={idx * stepW + stepW / 2}
                            y={svgH - 4}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill="var(--text-secondary)"
                          >
                            {formatShortDayMonth(pt.dateKey)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </section>
            );
          }

          /* 2. BILANCIO ENERGETICO (ASSUNTE VS BRUCIATE + CUMULATIVO) */
          if (chart.id === 'energy_balance') {
            const netCumulative = loggedDays.reduce(
              (acc, d) => acc + d.summary.netEnergyBalance,
              0
            );
            const avgBurned = Math.round(
              daySummaries.reduce((a, d) => a + d.summary.tdee, 0) /
                Math.max(1, daySummaries.length)
            );
            const maxVal = Math.max(
              ...chartPoints.map((p) =>
                Math.max(p.summary.tdee, p.summary.consumedKcal)
              ),
              2200
            );
            const inspected =
              selectedBalanceIdx !== null && chartPoints[selectedBalanceIdx]
                ? chartPoints[selectedBalanceIdx]
                : chartPoints[chartPoints.length - 1];

            const svgW = 320;
            const svgH = 132;
            const padTop = 10;
            const padBot = 20;
            const plotH = svgH - padTop - padBot;
            const stepW = svgW / chartPoints.length;
            const pairW = Math.max(2.5, Math.min(8, stepW * 0.34));

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      2. Bilancio Energetico (Assunte vs Bruciate)
                    </h3>
                    <p className="text-xs text-muted num">
                      Consumo medio:{' '}
                      <strong className="text-ink">
                        {formatItalianInt(avgBurned)} kcal
                      </strong>{' '}
                      · Netto periodo:{' '}
                      <strong
                        className={
                          netCumulative <= 0 ? 'text-sage' : 'text-amber'
                        }
                      >
                        {netCumulative > 0 ? '+' : ''}
                        {formatItalianInt(netCumulative)} kcal
                      </strong>
                    </p>
                  </div>
                </div>

                {inspected && (
                  <div className="flex items-center justify-between rounded-xl bg-subtle/80 px-3 py-1.5 text-xs num">
                    <span className="font-semibold text-ink">
                      {formatShortDayMonth(inspected.dateKey)}
                    </span>
                    <span className="text-muted">
                      Mangiate{' '}
                      <strong className="text-terracotta">
                        {formatItalianInt(inspected.summary.consumedKcal)}
                      </strong>{' '}
                      vs Bruciate{' '}
                      <strong className="text-sage">
                        {formatItalianInt(inspected.summary.tdee)}
                      </strong>
                    </span>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-34 select-none"
                >
                  {chartPoints.map((pt, idx) => {
                    const cH = Math.max(
                      2,
                      (pt.summary.consumedKcal / maxVal) * plotH
                    );
                    const bH = Math.max(2, (pt.summary.tdee / maxVal) * plotH);
                    const cx = idx * stepW + stepW / 2;
                    const showLabel =
                      chartPoints.length <= 7 ||
                      idx === 0 ||
                      idx === Math.floor(chartPoints.length / 2) ||
                      idx === chartPoints.length - 1;

                    return (
                      <g
                        key={pt.dateKey}
                        onClick={() => setSelectedBalanceIdx(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={idx * stepW}
                          y={0}
                          width={stepW}
                          height={svgH}
                          fill="transparent"
                        />
                        <rect
                          x={cx - pairW - 0.5}
                          y={padTop + plotH - cH}
                          width={pairW}
                          height={cH}
                          rx={pairW / 2}
                          fill="var(--accent-primary)"
                        />
                        <rect
                          x={cx + 0.5}
                          y={padTop + plotH - bH}
                          width={pairW}
                          height={bH}
                          rx={pairW / 2}
                          fill="var(--accent-sage)"
                        />
                        {showLabel && (
                          <text
                            x={cx}
                            y={svgH - 4}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill="var(--text-secondary)"
                          >
                            {formatShortDayMonth(pt.dateKey)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                <div className="flex items-center justify-center gap-4 text-[11px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-terracotta" />
                    Assunte
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-sage" />
                    Bruciate (BMR + Passi)
                  </span>
                </div>
              </section>
            );
          }

          /* 3. DISTRIBUZIONE PASTI & MACRO */
          if (chart.id === 'meals_and_macros') {
            const mealTotals: Record<MealType, number> = {
              colazione: 0,
              pranzo: 0,
              cena: 0,
              spuntini: 0,
            };
            let pG = 0;
            let cG = 0;
            let fG = 0;

            for (const d of loggedDays) {
              mealTotals.colazione += d.summary.byMeal.colazione;
              mealTotals.pranzo += d.summary.byMeal.pranzo;
              mealTotals.cena += d.summary.byMeal.cena;
              mealTotals.spuntini += d.summary.byMeal.spuntini;
              pG += d.summary.proteinG;
              cG += d.summary.carbsG;
              fG += d.summary.fatG;
            }

            const totalMealKcal = Math.max(
              1,
              mealTotals.colazione +
                mealTotals.pranzo +
                mealTotals.cena +
                mealTotals.spuntini
            );
            const macroKcalTotal = Math.max(1, pG * 4 + cG * 4 + fG * 9);
            const pPct = Math.round(((pG * 4) / macroKcalTotal) * 100);
            const cPct = Math.round(((cG * 4) / macroKcalTotal) * 100);
            const fPct = Math.max(0, 100 - pPct - cPct);

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3.5">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    3. Distribuzione Pasti & Macro
                  </h3>
                  <p className="text-xs text-muted">
                    Dove concentri l’energia durante la giornata
                  </p>
                </div>

                <div className="space-y-2">
                  {(
                    ['colazione', 'pranzo', 'cena', 'spuntini'] as MealType[]
                  ).map((m) => {
                    const pct =
                      loggedDays.length > 0
                        ? Math.round((mealTotals[m] / totalMealKcal) * 100)
                        : 0;
                    const avgMeal =
                      loggedDays.length > 0
                        ? Math.round(mealTotals[m] / loggedDays.length)
                        : 0;
                    return (
                      <div key={m} className="space-y-1">
                        <div className="flex items-center justify-between text-xs num">
                          <span className="font-medium text-ink">
                            {MEAL_LABELS[m]}
                          </span>
                          <span className="text-muted">
                            {avgMeal} kcal/g ·{' '}
                            <strong className="text-ink">{pct}%</strong>
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-track overflow-hidden">
                          <div
                            className="h-full rounded-full bg-terracotta transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="pt-2 border-t border-line/60 space-y-2">
                  <div className="text-xs font-semibold text-ink">
                    Ripartizione energetica media Macro
                  </div>
                  <div className="h-3 w-full rounded-full bg-track overflow-hidden flex">
                    <div
                      className="bg-sage h-full"
                      style={{ width: `${loggedDays.length ? pPct : 33}%` }}
                    />
                    <div
                      className="bg-terracotta h-full"
                      style={{ width: `${loggedDays.length ? cPct : 34}%` }}
                    />
                    <div
                      className="bg-amber h-full"
                      style={{ width: `${loggedDays.length ? fPct : 33}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs num text-muted">
                    <span>
                      <strong className="text-sage">P {loggedDays.length ? pPct : 0}%</strong>
                    </span>
                    <span>
                      <strong className="text-terracotta">
                        C {loggedDays.length ? cPct : 0}%
                      </strong>
                    </span>
                    <span>
                      <strong className="text-amber">
                        G {loggedDays.length ? fPct : 0}%
                      </strong>
                    </span>
                  </div>
                </div>
              </section>
            );
          }

          /* 4. ANDAMENTO PASSI & KCAL ATTIVE */
          if (chart.id === 'steps_trend') {
            const totalSteps = daySummaries.reduce(
              (a, d) => a + d.summary.steps,
              0
            );
            const avgSteps = Math.round(
              totalSteps / Math.max(1, daySummaries.length)
            );
            const totalKm = daySummaries.reduce((a, d) => a + d.summary.km, 0);
            const totalStepKcal = daySummaries.reduce(
              (a, d) => a + d.summary.stepKcal,
              0
            );
            const maxSteps = Math.max(
              profile.stepsGoal * 1.2,
              ...chartPoints.map((p) => p.summary.steps),
              8000
            );
            const inspected =
              selectedStepsIdx !== null && chartPoints[selectedStepsIdx]
                ? chartPoints[selectedStepsIdx]
                : chartPoints[chartPoints.length - 1];

            const svgW = 320;
            const svgH = 132;
            const padTop = 10;
            const padBot = 20;
            const plotH = svgH - padTop - padBot;
            const stepW = svgW / chartPoints.length;
            const barW = Math.max(3, Math.min(18, stepW * 0.62));
            const goalY = padTop + plotH * (1 - profile.stepsGoal / maxSteps);

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      4. Andamento Passi & Kcal Attive
                    </h3>
                    <p className="text-xs text-muted num">
                      Media <strong className="text-ink">{formatItalianInt(avgSteps)}</strong>{' '}
                      · Totale{' '}
                      <strong className="text-ink">
                        {formatItalianDecimal(totalKm, 1)} km
                      </strong>{' '}
                      (+{formatItalianInt(totalStepKcal)} kcal)
                    </p>
                  </div>
                  <Footprints className="h-4 w-4 text-amber shrink-0" />
                </div>

                {inspected && (
                  <div className="flex items-center justify-between rounded-xl bg-subtle/80 px-3 py-1.5 text-xs num">
                    <span className="font-semibold text-ink">
                      {formatShortDayMonth(inspected.dateKey)}
                    </span>
                    <span className="text-muted">
                      <strong className="text-amber">
                        {formatItalianInt(inspected.summary.steps)} passi
                      </strong>{' '}
                      · +{inspected.summary.stepKcal} kcal
                    </span>
                  </div>
                )}

                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full h-34 select-none"
                >
                  <line
                    x1={0}
                    y1={goalY}
                    x2={svgW}
                    y2={goalY}
                    stroke="var(--accent-amber)"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                  />
                  {chartPoints.map((pt, idx) => {
                    const s = pt.summary.steps;
                    const h = Math.max(s > 0 ? 4 : 2, (s / maxSteps) * plotH);
                    const x = idx * stepW + (stepW - barW) / 2;
                    const y = padTop + plotH - h;
                    const hitGoal = s >= profile.stepsGoal;
                    const showLabel =
                      chartPoints.length <= 7 ||
                      idx === 0 ||
                      idx === Math.floor(chartPoints.length / 2) ||
                      idx === chartPoints.length - 1;

                    return (
                      <g
                        key={pt.dateKey}
                        onClick={() => setSelectedStepsIdx(idx)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={idx * stepW}
                          y={0}
                          width={stepW}
                          height={svgH}
                          fill="transparent"
                        />
                        <rect
                          x={x}
                          y={y}
                          width={barW}
                          height={h}
                          rx={Math.min(6, barW / 2)}
                          fill={
                            s === 0
                              ? 'var(--ring-track)'
                              : hitGoal
                                ? 'var(--accent-sage)'
                                : 'var(--accent-amber)'
                          }
                        />
                        {showLabel && (
                          <text
                            x={idx * stepW + stepW / 2}
                            y={svgH - 4}
                            textAnchor="middle"
                            fontSize="9.5"
                            fill="var(--text-secondary)"
                          >
                            {formatShortDayMonth(pt.dateKey)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </section>
            );
          }

          /* 5. FERIALI VS WEEKEND */
          if (chart.id === 'weekday_vs_weekend') {
            const weekdays = daySummaries.filter(
              (d) => !isWeekendDateKey(d.dateKey)
            );
            const weekends = daySummaries.filter((d) =>
              isWeekendDateKey(d.dateKey)
            );

            const wdLogged = weekdays.filter((d) => d.summary.hasFoodEntries);
            const weLogged = weekends.filter((d) => d.summary.hasFoodEntries);

            const wdKcal =
              wdLogged.length > 0
                ? Math.round(
                    wdLogged.reduce((a, d) => a + d.summary.consumedKcal, 0) /
                      wdLogged.length
                  )
                : 0;
            const weKcal =
              weLogged.length > 0
                ? Math.round(
                    weLogged.reduce((a, d) => a + d.summary.consumedKcal, 0) /
                      weLogged.length
                  )
                : 0;

            const wdSteps =
              weekdays.length > 0
                ? Math.round(
                    weekdays.reduce((a, d) => a + d.summary.steps, 0) /
                      weekdays.length
                  )
                : 0;
            const weSteps =
              weekends.length > 0
                ? Math.round(
                    weekends.reduce((a, d) => a + d.summary.steps, 0) /
                      weekends.length
                  )
                : 0;

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    5. Feriali vs Weekend
                  </h3>
                  <p className="text-xs text-muted">
                    Confronto medio Lun–Ven rispetto a Sab–Dom
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-subtle/75 border border-line p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-muted">
                      Lun – Ven
                    </div>
                    <div className="num font-editorial text-xl font-semibold text-ink">
                      {formatItalianInt(wdKcal)}{' '}
                      <span className="text-xs font-sans font-normal text-muted">
                        kcal
                      </span>
                    </div>
                    <div className="text-xs num text-sage font-medium">
                      {formatItalianInt(wdSteps)} passi medi
                    </div>
                  </div>

                  <div className="rounded-2xl bg-subtle/75 border border-line p-3 space-y-1.5">
                    <div className="text-xs font-semibold text-muted">
                      Sab – Dom
                    </div>
                    <div className="num font-editorial text-xl font-semibold text-terracotta">
                      {formatItalianInt(weKcal)}{' '}
                      <span className="text-xs font-sans font-normal text-muted">
                        kcal
                      </span>
                    </div>
                    <div className="text-xs num text-amber font-medium">
                      {formatItalianInt(weSteps)} passi medi
                    </div>
                  </div>
                </div>
              </section>
            );
          }

          /* 6. FODMAP, PASSI & BENESSERE (CORRELAZIONI) */
          if (chart.id === 'fodmap_wellbeing') {
            const subgroupDaysCount: Record<FodmapSubgroup, number> = {
              fructans: 0,
              gos: 0,
              lactose: 0,
              fructose: 0,
              sorbitol: 0,
              mannitol: 0,
            };

            for (const d of loggedDays) {
              for (const sg of FODMAP_SUBGROUPS) {
                if (d.summary.fodmapDayTotals[sg] >= 0.7) {
                  subgroupDaysCount[sg] += 1;
                }
              }
            }

            const checkInDays = daySummaries.filter(
              (d) => Boolean(d.log?.energy) || Boolean(d.log?.digestive)
            );
            const missingCheckIns = Math.max(0, 4 - checkInDays.length);

            // Compute real data-driven correlation insight when >= 4 check-ins exist
            let synthesisText = '';
            if (missingCheckIns === 0) {
              const highEnergyDays = checkInDays.filter(
                (d) => d.log?.energy === 'attivo' || d.log?.energy === 'al_top'
              );
              const lowEnergyDays = checkInDays.filter(
                (d) => d.log?.energy === 'scarico' || d.log?.energy === 'sereno'
              );
              const avgStepsHigh =
                highEnergyDays.length > 0
                  ? Math.round(
                      highEnergyDays.reduce((a, d) => a + d.summary.steps, 0) /
                        highEnergyDays.length
                    )
                  : 0;
              const avgStepsLow =
                lowEnergyDays.length > 0
                  ? Math.round(
                      lowEnergyDays.reduce((a, d) => a + d.summary.steps, 0) /
                        lowEnergyDays.length
                    )
                  : 0;

              const bloatedDays = checkInDays.filter(
                (d) => d.log?.digestive === 'gonfio'
              );
              const stackedBloated = bloatedDays.filter(
                (d) => d.summary.hasAnyStacking
              ).length;

              if (bloatedDays.length > 0 && stackedBloated > 0) {
                synthesisText = `Nei ${bloatedDays.length} giorni in cui hai segnato gonfiore, ${stackedBloated} volte c’è stato un accumulo (stacking) FODMAP nello stesso pasto. Nei giorni ad alta energia cammini in media ${formatItalianInt(avgStepsHigh)} passi.`;
              } else if (highEnergyDays.length > 0 && avgStepsHigh > avgStepsLow + 700) {
                synthesisText = `Quando ti senti “Attivo” o “Al top” fai in media ${formatItalianInt(avgStepsHigh)} passi (contro ${formatItalianInt(avgStepsLow)} negli altri giorni) mantenendo un bilancio calorico regolare.`;
              } else {
                synthesisText = `Sulla base di ${checkInDays.length} check-in registrati, il tuo benessere resta stabile quando distribuisci le calorie senza accumuli FODMAP ravvicinati.`;
              }
            }

            return (
              <section key={chart.id} className="cozy-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      6. FODMAP, Passi & Benessere
                    </h3>
                    <p className="text-xs text-muted">
                      Frequenza sottogruppi ≥70% e correlazione con i tuoi
                      check-in
                    </p>
                  </div>
                  <HeartPulse className="h-4 w-4 text-sage shrink-0" />
                </div>

                {/* Frequency of the 6 FODMAP subgroups */}
                <div className="grid grid-cols-3 gap-2">
                  {FODMAP_SUBGROUPS.map((sg) => {
                    const count = subgroupDaysCount[sg];
                    return (
                      <div
                        key={sg}
                        className="rounded-2xl bg-subtle/75 border border-line/70 px-2.5 py-2 text-center"
                      >
                        <div className="text-[11px] text-muted truncate">
                          {FODMAP_SUBGROUP_META[sg].shortLabel}
                        </div>
                        <div className="num text-sm font-semibold text-ink mt-0.5">
                          {count}{' '}
                          <span className="text-[10px] font-normal text-muted">
                            gg
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Correlation summary */}
                <div className="rounded-2xl bg-sage-soft/65 border border-sage/25 p-3 text-xs text-ink leading-relaxed">
                  {missingCheckIns > 0 ? (
                    <span>
                      Registra ancora{' '}
                      <strong className="num text-sage">
                        {missingCheckIns}{' '}
                        {missingCheckIns === 1 ? 'check-in' : 'check-in'}
                      </strong>{' '}
                      in “Come ti senti oggi?” nella tab <em>Oggi</em> per
                      sbloccare la tua sintesi personale tra passi, FODMAP ed
                      energia.
                    </span>
                  ) : (
                    <span>{synthesisText}</span>
                  )}
                </div>
              </section>
            );
          }

          return null;
        })}

      {/* MODAL: Customize Charts */}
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
                  Personalizza grafici
                </h3>
                <p className="text-xs text-muted">
                  Attiva, nascondi o riordina le 6 schede statistiche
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
              {statsCharts.map((c, idx) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-subtle/80 border border-line px-3 py-2.5"
                >
                  <label className="flex items-center gap-2.5 flex-1 cursor-pointer min-w-0">
                    <input
                      type="checkbox"
                      checked={c.enabled}
                      onChange={() => toggleChart(c.id)}
                      className="h-4 w-4 accent-[#D47452]"
                    />
                    <span className="text-xs font-semibold text-ink truncate">
                      {CHART_TITLES[c.id]}
                    </span>
                  </label>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveChart(idx, -1)}
                      aria-label="Sposta su"
                      className="h-7 w-7 rounded-lg bg-card border border-line flex items-center justify-center text-muted disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === statsCharts.length - 1}
                      onClick={() => moveChart(idx, 1)}
                      aria-label="Sposta giù"
                      className="h-7 w-7 rounded-lg bg-card border border-line flex items-center justify-center text-muted disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setCustomizeOpen(false)}
              className="w-full rounded-2xl bg-terracotta text-white font-semibold py-3 text-sm"
            >
              Salva disposizione
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
