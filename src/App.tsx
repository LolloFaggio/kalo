import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Compass,
  Settings,
  Sun,
} from 'lucide-react';
import type {
  ActiveTab,
  DayLog,
  DigestiveLevel,
  EnergyLevel,
  FavoriteFood,
  HomeWidgetId,
  KaloStoreData,
  LoggedFoodEntry,
  MealType,
  PackagedFoodProduct,
  StatsChartId,
  StepRecord,
  ThemePreference,
  ToastMessage,
  UserProfile,
  WidgetPreference,
} from './types/kalo';
import { calculateDaySummary, resolveStepMetrics } from './lib/calorieEngine';
import {
  formatItalianInt,
  shiftDateKey,
  toDateKey,
} from './lib/dateUtils';
import { parseHealthSyncParams } from './lib/healthParser';
import {
  exportBackupJson,
  loadRealStoreData,
  parseImportedBackupJson,
  purgeLegacyStorage,
  saveRealStoreData,
} from './lib/storage';
import {
  AccessRevokedError,
  fetchLatestSyncedSteps,
  loadAccessToken,
  loadLastCloudStepsTs,
  saveAccessToken,
  saveLastCloudStepsTs,
} from './lib/kaloCloud';
import { LockScreen } from './components/LockScreen';
import { OnboardingModal } from './components/OnboardingModal';
import { AddFoodSheet, MEAL_LABELS } from './components/AddFoodSheet';
import {
  HealthSyncGuideSheet,
  QuickStepsSheet,
} from './components/StepsSheetAndGuide';
import { OggiTab } from './components/OggiTab';
import { RicetteTab } from './components/RicetteTab';
import { StatisticheTab } from './components/StatisticheTab';
import { RitmoTab } from './components/RitmoTab';
import { SettingsSheet } from './components/SettingsSheet';

export function App() {
  const todayKey = useMemo(() => toDateKey(), []);

  const [store, setStore] = useState<KaloStoreData>(() => {
    purgeLegacyStorage();
    return loadRealStoreData();
  });

  const [accessToken, setAccessToken] = useState<string>(() => loadAccessToken());
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [activeTab, setActiveTab] = useState<ActiveTab>('oggi');

  // Modals & sheets
  const [addFoodMeal, setAddFoodMeal] = useState<MealType | null>(null);
  const [stepsSheetOpen, setStepsSheetOpen] = useState(false);
  const [healthGuideOpen, setHealthGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (
      text: string,
      options?: {
        tone?: ToastMessage['tone'];
        undoLabel?: string;
        onUndo?: () => void;
      }
    ) => {
      const id = `toast-${Date.now()}`;
      setToast({
        id,
        text,
        tone: options?.tone ?? 'warm',
        undoLabel: options?.undoLabel,
        onUndo: options?.onUndo,
      });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((cur) => (cur?.id === toast.id ? null : cur));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const updateStore = useCallback(
    (updater: (prev: KaloStoreData) => KaloStoreData) => {
      setStore((prev) => {
        const nextData = updater(prev);
        saveRealStoreData(nextData);
        return nextData;
      });
    },
    []
  );

  // Sync theme (Chiaro Cozy / Scuro Sera / Sistema) + iOS/Android status bar theme-color
  useEffect(() => {
    const applyTheme = () => {
      const prefersDark =
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const isDark =
        store.ui.theme === 'dark' ||
        (store.ui.theme === 'system' && prefersDark);

      document.documentElement.classList.toggle('dark', isDark);
      const metaTheme = document.getElementById('meta-theme-color');
      if (metaTheme) {
        metaTheme.setAttribute('content', isDark ? '#161311' : '#FAF6F0');
      }
    };

    applyTheme();
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    mq?.addEventListener?.('change', applyTheme);
    return () => mq?.removeEventListener?.('change', applyTheme);
  }, [store.ui.theme]);

  // Apply Apple Health / Android URL Sync on initial load (?steps=...&km=...&kcal=...&date=YYYY-MM-DD)
  const applyHealthSyncQuery = useCallback(
    (queryString: string, allowUndo = false) => {
      const parsed = parseHealthSyncParams(queryString, todayKey);
      if (!parsed) return false;

      const previousRecord = store.days[parsed.date]?.stepRecord;
      const newRecord: StepRecord = {
        steps: parsed.steps,
        km: parsed.km,
        activeKcal: parsed.activeKcal,
        source: 'health',
        syncedAt: new Date().toISOString(),
      };

      const resolved = resolveStepMetrics(newRecord, store.profile);

      updateStore((prev) => {
        const existingDay = prev.days[parsed.date] ?? {
          date: parsed.date,
          entries: [],
          waterGlasses: 0,
        };
        return {
          ...prev,
          days: {
            ...prev.days,
            [parsed.date]: {
              ...existingDay,
              stepRecord: newRecord,
            },
          },
        };
      });

      setSelectedDate(parsed.date);

      showToast(
        `Sincronizzato da Apple Salute: ${formatItalianInt(
          resolved.steps
        )} passi (+${resolved.activeKcal} kcal)`,
        allowUndo
          ? {
              tone: 'sage',
              undoLabel: 'Annulla',
              onUndo: () => {
                updateStore((prev) => {
                  const curDay = prev.days[parsed.date];
                  if (!curDay) return prev;
                  return {
                    ...prev,
                    days: {
                      ...prev.days,
                      [parsed.date]: {
                        ...curDay,
                        stepRecord: previousRecord,
                      },
                    },
                  };
                });
                setToast(null);
              },
            }
          : { tone: 'sage' }
      );

      return true;
    },
    [showToast, store.days, store.profile, todayKey, updateStore]
  );

  useEffect(() => {
    const search = window.location.search;
    if (!search) return;
    const synced = applyHealthSyncQuery(search, false);
    if (synced) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    // Run once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pull steps sent in background by iOS Comandi Rapidi ("Ottieni contenuti dell'URL")
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    const checkCloudSteps = async () => {
      try {
        const sync = await fetchLatestSyncedSteps(accessToken);
        if (cancelled || !sync || sync.updatedAt <= loadLastCloudStepsTs()) return;
        saveLastCloudStepsTs(sync.updatedAt);

        const newRecord: StepRecord = {
          steps: sync.steps,
          km: sync.km,
          activeKcal: sync.activeKcal,
          source: 'health',
          syncedAt: new Date(sync.updatedAt).toISOString(),
        };
        const resolved = resolveStepMetrics(newRecord, store.profile);

        updateStore((prev) => {
          const existingDay = prev.days[sync.date] ?? {
            date: sync.date,
            entries: [],
            waterGlasses: 0,
          };
          return {
            ...prev,
            days: {
              ...prev.days,
              [sync.date]: {
                ...existingDay,
                stepRecord: newRecord,
              },
            },
          };
        });

        showToast(
          `Sincronizzato da Apple Salute: ${formatItalianInt(
            resolved.steps
          )} passi (+${resolved.activeKcal} kcal)`,
          { tone: 'sage' }
        );
      } catch (err) {
        if (err instanceof AccessRevokedError && !cancelled) {
          saveAccessToken('');
          setAccessToken('');
        }
      }
    };

    void checkCloudSteps();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkCloudSteps();
      }
    };
    const onFocus = () => void checkCloudSteps();

    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [accessToken, showToast, store.profile, updateStore]);

  const ensureDay = (
    days: Record<string, DayLog>,
    dateKey: string
  ): DayLog => {
    return (
      days[dateKey] ?? {
        date: dateKey,
        entries: [],
        waterGlasses: 0,
      }
    );
  };

  const currentDayLog = store.days[selectedDate];
  const yesterdayKey = shiftDateKey(selectedDate, -1);
  const yesterdayLog = store.days[yesterdayKey];

  const currentDaySummary = useMemo(
    () => calculateDaySummary(currentDayLog, store.profile, selectedDate),
    [currentDayLog, store.profile, selectedDate]
  );

  const handleAddEntries = (entries: LoggedFoodEntry[], mealLabel: string) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            entries: [...day.entries, ...entries],
          },
        },
      };
    });
    const totalKcal = entries.reduce((a, e) => a + e.kcal, 0);
    showToast(`Aggiunto a ${mealLabel} (+${totalKcal} kcal)`, { tone: 'sage' });
  };

  const handleDeleteEntry = (entryId: string) => {
    const removed = currentDayLog?.entries.find((e) => e.id === entryId);
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            entries: day.entries.filter((e) => e.id !== entryId),
          },
        },
      };
    });
    if (removed) {
      showToast(`Rimosso “${removed.name}”`, {
        undoLabel: 'Ripristina',
        onUndo: () => {
          updateStore((prev) => {
            const day = ensureDay(prev.days, selectedDate);
            return {
              ...prev,
              days: {
                ...prev.days,
                [selectedDate]: {
                  ...day,
                  entries: [...day.entries, removed],
                },
              },
            };
          });
          setToast(null);
        },
      });
    }
  };

  const handleUpdateEntry = (updated: LoggedFoodEntry) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            entries: day.entries.map((e) =>
              e.id === updated.id ? updated : e
            ),
          },
        },
      };
    });
    showToast('Quantità aggiornata');
  };

  const handleCopyMealFromYesterday = (meal: MealType) => {
    const items = (yesterdayLog?.entries ?? []).filter((e) => e.meal === meal);
    if (items.length === 0) return;

    const cloned: LoggedFoodEntry[] = items.map((item, idx) => ({
      ...item,
      id: `copy-${Date.now()}-${idx}`,
      createdAt: new Date().toISOString(),
    }));
    handleAddEntries(cloned, MEAL_LABELS[meal]);
  };

  const handleSaveRecurringMeal = (meal: MealType, title: string) => {
    const items = (currentDayLog?.entries ?? []).filter((e) => e.meal === meal);
    if (items.length === 0) return;

    updateStore((prev) => ({
      ...prev,
      savedMeals: [
        {
          id: `saved-meal-${Date.now()}`,
          name: title,
          defaultMeal: meal,
          items: items.map((e) => ({
            name: e.name,
            brand: e.brand,
            grams: e.grams,
            portionCount: e.portionCount,
            portionLabel: e.portionLabel,
            kcal: e.kcal,
            protein: e.protein,
            carbs: e.carbs,
            fat: e.fat,
            foodId: e.foodId,
            isQuickAdd: e.isQuickAdd,
            fodmap: e.fodmap,
            fodmapPer100g: e.fodmapPer100g,
          })),
        },
        ...prev.savedMeals,
      ],
    }));
    showToast(`“${title}” salvato nei tuoi pasti ricorrenti`, {
      tone: 'sage',
    });
  };

  const handleToggleFavoriteFood = (fav: Omit<FavoriteFood, 'id'>) => {
    updateStore((prev) => {
      const exists = prev.favoriteFoods.find(
        (x) =>
          (fav.foodId && x.foodId === fav.foodId) ||
          x.name.toLowerCase() === fav.name.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          favoriteFoods: prev.favoriteFoods.filter((x) => x.id !== exists.id),
        };
      }
      return {
        ...prev,
        favoriteFoods: [
          { ...fav, id: `fav-${Date.now()}` },
          ...prev.favoriteFoods,
        ],
      };
    });
  };

  const handleCacheProduct = (product: PackagedFoodProduct) => {
    updateStore((prev) => {
      const filtered = prev.cachedProducts.filter(
        (p) => p.id !== product.id && (!product.barcode || p.barcode !== product.barcode)
      );
      return {
        ...prev,
        cachedProducts: [product, ...filtered].slice(0, 300),
      };
    });
  };

  const handleUpdateSteps = (steps: number) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: {
            ...day,
            stepRecord: {
              steps: Math.max(0, Math.round(steps)),
              source: 'manual',
              syncedAt: new Date().toISOString(),
            },
          },
        },
      };
    });
    showToast(`Passi aggiornati: ${formatItalianInt(steps)}`, { tone: 'amber' });
  };

  const handleSetWater = (waterGlasses: number) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: { ...day, waterGlasses },
        },
      };
    });
  };

  const handleSetEnergy = (energy: EnergyLevel | undefined) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: { ...day, energy },
        },
      };
    });
  };

  const handleSetDigestive = (digestive: DigestiveLevel | undefined) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, selectedDate);
      return {
        ...prev,
        days: {
          ...prev.days,
          [selectedDate]: { ...day, digestive },
        },
      };
    });
  };

  const handleToggleFreeDay = (dateKey: string) => {
    updateStore((prev) => {
      const day = ensureDay(prev.days, dateKey);
      const nextVal = !day.isFreeDay;
      return {
        ...prev,
        days: {
          ...prev.days,
          [dateKey]: { ...day, isFreeDay: nextVal },
        },
      };
    });
  };

  const handleUpdateProfile = (patch: Partial<UserProfile>) => {
    updateStore((prev) => ({
      ...prev,
      profile: { ...prev.profile, ...patch },
    }));
  };

  const handleSetTheme = (theme: ThemePreference) => {
    updateStore((prev) => ({
      ...prev,
      ui: { ...prev.ui, theme },
    }));
  };

  const handleUpdateHomeWidgets = (
    homeWidgets: WidgetPreference<HomeWidgetId>[]
  ) => {
    updateStore((prev) => ({
      ...prev,
      ui: { ...prev.ui, homeWidgets },
    }));
  };

  const handleUpdateStatsCharts = (
    statsCharts: WidgetPreference<StatsChartId>[]
  ) => {
    updateStore((prev) => ({
      ...prev,
      ui: { ...prev.ui, statsCharts },
    }));
  };

  const handleUnlocked = (token: string) => {
    saveAccessToken(token);
    setAccessToken(token);
  };

  const handleLockDevice = (message?: string) => {
    saveAccessToken('');
    setAccessToken('');
    setSettingsOpen(false);
    setAddFoodMeal(null);
    if (message) showToast(message, { tone: 'amber' });
  };

  const handleExportBackup = () => {
    const json = exportBackupJson(store);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kalo-backup-${todayKey}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Backup JSON scaricato con successo', { tone: 'sage' });
  };

  const handleImportBackupFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedBackupJson(String(reader.result));
        saveRealStoreData(imported);
        setStore(imported);
        showToast('Backup ripristinato correttamente!', { tone: 'sage' });
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Impossibile leggere il file di backup.',
          { tone: 'amber' }
        );
      }
    };
    reader.readAsText(file);
  };

  // Private access: only devices unlocked with the shared PIN can use Kalo
  if (!accessToken) {
    return <LockScreen onUnlocked={handleUnlocked} />;
  }

  // First-launch Onboarding screen
  if (!store.profile.onboarded) {
    return (
      <OnboardingModal
        initialProfile={store.profile}
        onComplete={(completedProfile) => {
          updateStore((prev) => ({
            ...prev,
            profile: completedProfile,
          }));
          showToast('Benvenuto su Kalo! Buon equilibrio.', { tone: 'sage' });
        }}
      />
    );
  }

  return (
    <div className="min-h-dvh w-full flex justify-center">
      <div className="w-full max-w-md min-h-dvh bg-base text-ink flex flex-col relative shadow-sm">
        {/* TOP BAR (Wordmark + single clean Settings icon) */}
        <header className="sticky top-0 z-30 bg-base/90 backdrop-blur-md border-b border-line/60 px-4 safe-top pb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg
              viewBox="0 0 512 512"
              aria-hidden="true"
              className="h-7 w-7 rounded-lg shrink-0"
              fill="none"
            >
              <rect width="512" height="512" rx="116" fill="#FAF6F0" />
              <circle cx="256" cy="256" r="176" fill="#F3ECE2" />
              <path
                d="M364.8 179.4A134 134 0 1 1 214.2 128.7"
                stroke="#D47452"
                strokeWidth="40"
                strokeLinecap="round"
              />
              <circle cx="314" cy="140" r="22" fill="#D99B4E" />
              <path
                d="M256 206C282 232 294 256 294 278C294 299 277 316 256 316C235 316 218 299 218 278C218 256 230 232 256 206Z"
                fill="#6B9080"
              />
            </svg>
            <span className="font-editorial text-xl font-semibold tracking-tight text-ink">
              Kalo
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="open-settings-btn"
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Impostazioni"
              className="h-9 w-9 rounded-full bg-card border border-line flex items-center justify-center text-ink hover:bg-subtle shadow-2xs transition-colors"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* WARM TOAST NOTIFICATION */}
        {toast && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-[410px] pointer-events-auto animate-soft-in">
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-ink text-base px-3.5 py-2.5 shadow-lg text-xs font-medium">
              <span>{toast.text}</span>
              {toast.undoLabel && toast.onUndo && (
                <button
                  type="button"
                  onClick={toast.onUndo}
                  className="shrink-0 rounded-xl bg-terracotta text-white font-semibold px-2.5 py-1 text-[11px]"
                >
                  {toast.undoLabel}
                </button>
              )}
            </div>
          </div>
        )}

        {/* MAIN TAB CONTENT */}
        <main className="flex-1 px-4 pt-3 pb-24">
          {activeTab === 'oggi' && (
            <OggiTab
              selectedDate={selectedDate}
              todayKey={todayKey}
              dayLog={currentDayLog}
              yesterdayLog={yesterdayLog}
              daySummary={currentDaySummary}
              profile={store.profile}
              homeWidgets={store.ui.homeWidgets}
              onShiftDate={(delta) =>
                setSelectedDate((prev) => shiftDateKey(prev, delta))
              }
              onJumpToday={() => setSelectedDate(todayKey)}
              onOpenAddFood={(meal) => setAddFoodMeal(meal)}
              onDeleteEntry={handleDeleteEntry}
              onUpdateEntry={handleUpdateEntry}
              onCopyMealFromYesterday={handleCopyMealFromYesterday}
              onSaveRecurringMeal={handleSaveRecurringMeal}
              onOpenStepsSheet={() => setStepsSheetOpen(true)}
              onOpenHealthGuide={() => setHealthGuideOpen(true)}
              onSetWaterGlasses={handleSetWater}
              onSetEnergy={handleSetEnergy}
              onSetDigestive={handleSetDigestive}
              onUpdateHomeWidgets={handleUpdateHomeWidgets}
            />
          )}

          {activeTab === 'ricette' && (
            <RicetteTab
              profile={store.profile}
              daySummary={currentDaySummary}
              onLogRecipeEntry={(entry, mealLabel) =>
                handleAddEntries([entry], mealLabel)
              }
              pantry={store.pantry}
              customRecipes={store.customRecipes}
              accessToken={accessToken}
              onAccessRevoked={() =>
                handleLockDevice('Il PIN è cambiato: inseriscilo di nuovo per continuare.')
              }
              onUpdatePantry={(pantry) => updateStore((prev) => ({ ...prev, pantry }))}
              onSaveCustomRecipe={(recipe) => {
                updateStore((prev) =>
                  prev.customRecipes.some((r) => r.id === recipe.id)
                    ? prev
                    : { ...prev, customRecipes: [...prev.customRecipes, recipe] }
                );
                showToast('Salvata nel ricettario: la trovi tra le tue ricette.', { tone: 'sage' });
              }}
              onDeleteCustomRecipe={(id) => {
                const removed = store.customRecipes.find((r) => r.id === id);
                updateStore((prev) => ({
                  ...prev,
                  customRecipes: prev.customRecipes.filter((r) => r.id !== id),
                }));
                if (removed) {
                  showToast('Ricetta rimossa dal ricettario.', {
                    undoLabel: 'Annulla',
                    onUndo: () =>
                      updateStore((prev) => ({
                        ...prev,
                        customRecipes: [...prev.customRecipes, removed],
                      })),
                  });
                }
              }}
            />
          )}

          {activeTab === 'statistiche' && (
            <StatisticheTab
              todayKey={todayKey}
              daysMap={store.days}
              profile={store.profile}
              statsCharts={store.ui.statsCharts}
              onUpdateStatsCharts={handleUpdateStatsCharts}
            />
          )}

          {activeTab === 'ritmo' && (
            <RitmoTab
              todayKey={todayKey}
              selectedDate={selectedDate}
              todaySummary={currentDaySummary}
              daysMap={store.days}
              profile={store.profile}
              onToggleFreeDay={handleToggleFreeDay}
              onUpdateProfile={handleUpdateProfile}
            />
          )}
        </main>

        {/* BOTTOM NAVIGATION BAR (4 Clean Tabs) */}
        <nav
          aria-label="Navigazione principale"
          className="fixed bottom-0 left-1/2 -translate-x-1/2 z-30 w-full max-w-md bg-card/95 backdrop-blur-md border-t border-line px-2 pt-1.5 safe-bottom-nav"
          style={{ boxShadow: 'var(--shadow-nav)' }}
        >
          <div className="grid grid-cols-4 gap-1">
            {(
              [
                ['oggi', 'Oggi', Sun],
                ['ricette', 'Ricette', BookOpen],
                ['statistiche', 'Statistiche', BarChart3],
                ['ritmo', 'Ritmo', Compass],
              ] as const
            ).map(([tabId, label, Icon]) => {
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  id={`nav-tab-${tabId}`}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-colors ${
                    active ? 'text-terracotta' : 'text-muted hover:text-ink'
                  }`}
                >
                  <div
                    className={`px-3.5 py-1 rounded-full transition-colors ${
                      active ? 'bg-terracotta-soft' : ''
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.9]'}`}
                    />
                  </div>
                  <span className="text-[11px] font-semibold">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* SHEETS & MODALS */}
        <AddFoodSheet
          isOpen={addFoodMeal !== null}
          initialMeal={addFoodMeal ?? 'pranzo'}
          profile={store.profile}
          favoriteFoods={store.favoriteFoods}
          savedMeals={store.savedMeals}
          cachedProducts={store.cachedProducts}
          accessToken={accessToken}
          onAccessRevoked={() =>
            handleLockDevice('Il PIN è cambiato: inseriscilo di nuovo per continuare.')
          }
          onClose={() => setAddFoodMeal(null)}
          onAddEntries={handleAddEntries}
          onToggleFavoriteFood={handleToggleFavoriteFood}
          onDeleteFavoriteFood={(id) =>
            updateStore((prev) => ({
              ...prev,
              favoriteFoods: prev.favoriteFoods.filter((f) => f.id !== id),
            }))
          }
          onDeleteSavedMeal={(id) =>
            updateStore((prev) => ({
              ...prev,
              savedMeals: prev.savedMeals.filter((m) => m.id !== id),
            }))
          }
          onCacheProduct={handleCacheProduct}
        />

        <QuickStepsSheet
          isOpen={stepsSheetOpen}
          dateLabel={selectedDate === todayKey ? 'Oggi' : selectedDate}
          currentRecord={currentDayLog?.stepRecord}
          profile={store.profile}
          onClose={() => setStepsSheetOpen(false)}
          onUpdateSteps={handleUpdateSteps}
          onOpenGuide={() => setHealthGuideOpen(true)}
        />

        <HealthSyncGuideSheet
          isOpen={healthGuideOpen}
          accessToken={accessToken}
          onClose={() => setHealthGuideOpen(false)}
          onTestSync={() => {
            applyHealthSyncQuery(
              `?steps=7.420&km=5,42&kcal=285&date=${selectedDate}`,
              true
            );
          }}
        />

        <SettingsSheet
          isOpen={settingsOpen}
          storeData={store}
          onClose={() => setSettingsOpen(false)}
          onUpdateProfile={handleUpdateProfile}
          onSetTheme={handleSetTheme}
          onOpenHealthGuide={() => setHealthGuideOpen(true)}
          onExportBackup={handleExportBackup}
          onImportBackupFile={handleImportBackupFile}
          onLockDevice={() => handleLockDevice()}
        />
      </div>
    </div>
  );
}

export default App;
