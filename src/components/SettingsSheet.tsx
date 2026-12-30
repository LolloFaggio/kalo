import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  Footprints,
  KeyRound,
  Loader2,
  Moon,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ActivityLevel,
  DietPreference,
  KaloStoreData,
  ThemePreference,
  UserProfile,
} from '../types/kalo';
import { ACTIVITY_LABELS, calculateBMR } from '../lib/calorieEngine';
import { formatItalianInt } from '../lib/dateUtils';
import { verifyGeminiApiKey } from '../lib/geminiVision';

export function SettingsSheet({
  isOpen,
  focusAiSection,
  storeData,
  demoActive,
  geminiApiKey,
  onClose,
  onUpdateProfile,
  onSetTheme,
  onSaveGeminiKey,
  onOpenHealthGuide,
  onExportBackup,
  onImportBackupFile,
  onToggleDemoMode,
}: {
  isOpen: boolean;
  focusAiSection: boolean;
  storeData: KaloStoreData;
  demoActive: boolean;
  geminiApiKey: string;
  onClose: () => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => void;
  onSetTheme: (theme: ThemePreference) => void;
  onSaveGeminiKey: (key: string) => void;
  onOpenHealthGuide: () => void;
  onExportBackup: () => void;
  onImportBackupFile: (file: File) => void;
  onToggleDemoMode: (enabled: boolean) => void;
}) {
  const { profile, ui } = storeData;

  const [age, setAge] = useState(String(profile.age));
  const [weightKg, setWeightKg] = useState(String(profile.weightKg));
  const [heightCm, setHeightCm] = useState(String(profile.heightCm));
  const [keyDraft, setKeyDraft] = useState(geminiApiKey);
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [keyStatus, setKeyStatus] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const aiSectionRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAge(String(profile.age));
      setWeightKg(String(profile.weightKg));
      setHeightCm(String(profile.heightCm));
      setKeyDraft(geminiApiKey);
      setKeyStatus(null);
      if (focusAiSection) {
        window.setTimeout(() => {
          aiSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    }
  }, [
    isOpen,
    profile.age,
    profile.weightKg,
    profile.heightCm,
    geminiApiKey,
    focusAiSection,
  ]);

  if (!isOpen) return null;

  const commitPhysicalStats = () => {
    onUpdateProfile({
      age: Math.min(105, Math.max(14, Math.round(Number(age) || profile.age))),
      weightKg: Math.min(
        240,
        Math.max(
          35,
          Math.round(
            (Number(weightKg.replace(',', '.')) || profile.weightKg) * 10
          ) / 10
        )
      ),
      heightCm: Math.min(
        230,
        Math.max(125, Math.round(Number(heightCm) || profile.heightCm))
      ),
    });
  };

  const handleVerifyAndSaveKey = async () => {
    const trimmed = keyDraft.trim();
    if (!trimmed) return;
    setVerifyingKey(true);
    setKeyStatus(null);
    const res = await verifyGeminiApiKey(trimmed);
    setVerifyingKey(false);
    if (res.ok) {
      onSaveGeminiKey(trimmed);
    } else {
      // Still allow local save if offline, or report invalid key clearly
      if (res.message.includes('Connessione internet assente')) {
        onSaveGeminiKey(trimmed);
      }
    }
    setKeyStatus({ ok: res.ok, text: res.message });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
      style={{ backgroundColor: 'var(--overlay-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92dvh] flex flex-col rounded-t-3xl bg-card border-t border-line animate-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-3 pb-2.5 border-b border-line shrink-0">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong" />
          <div className="flex items-center justify-between">
            <h3 className="font-editorial text-xl font-semibold text-ink">
              Impostazioni
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi Impostazioni"
              className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 safe-bottom-sheet space-y-4">
          {/* 1. TEMA */}
          <section className="rounded-3xl bg-subtle/60 border border-line p-4 space-y-2.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">
              Tema visivo
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['light', 'Chiaro Cozy', Sun],
                  ['dark', 'Scuro Sera', Moon],
                  ['system', 'Sistema', Sparkles],
                ] as const
              ).map(([val, label, Icon]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onSetTheme(val)}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl py-2.5 px-2 text-xs font-semibold border transition-all ${
                    ui.theme === val
                      ? 'bg-terracotta text-white border-terracotta'
                      : 'bg-card text-ink border-line'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* 2. DIETA & LOW-FODMAP */}
          <section className="rounded-3xl bg-subtle/60 border border-line p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">
              Alimentazione & FODMAP
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['vegetarian', 'Vegetariana'],
                  ['vegan', 'Vegana'],
                  ['omnivore', 'Onnivora'],
                ] as Array<[DietPreference, string]>
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => onUpdateProfile({ dietPreference: val })}
                  className={`rounded-2xl py-2 text-xs font-semibold border ${
                    profile.dietPreference === val
                      ? 'bg-sage text-white border-sage'
                      : 'bg-card text-ink border-line'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              id="toggle-low-fodmap-settings"
              type="button"
              onClick={() =>
                onUpdateProfile({ lowFodmapMode: !profile.lowFodmapMode })
              }
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-card border border-line p-3 text-left"
            >
              <div>
                <div className="text-sm font-semibold text-ink">
                  Modalità Low-FODMAP
                </div>
                <div className="text-xs text-muted">
                  6 sottogruppi, avviso stacking nei pasti e scanner etichette
                </div>
              </div>
              <div
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${
                  profile.lowFodmapMode ? 'bg-sage' : 'bg-line-strong'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    profile.lowFodmapMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>
          </section>

          {/* 3. PROFILO FISICO & PASSI NEL BUDGET */}
          <section className="rounded-3xl bg-subtle/60 border border-line p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                Profilo metabolico
              </span>
              <span className="text-xs num text-muted">
                BMR:{' '}
                <strong className="text-ink">
                  {formatItalianInt(calculateBMR(profile))} kcal
                </strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(['female', 'male'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onUpdateProfile({ sex: s })}
                  className={`rounded-2xl py-2 text-xs font-semibold border ${
                    profile.sex === s
                      ? 'bg-terracotta text-white border-terracotta'
                      : 'bg-card text-ink border-line'
                  }`}
                >
                  {s === 'female' ? 'Donna' : 'Uomo'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] text-muted">Età</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  onBlur={commitPhysicalStats}
                  className="mt-0.5 w-full rounded-xl bg-card border border-line px-2.5 py-2 text-ink num font-semibold"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-muted">Peso (kg)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  onBlur={commitPhysicalStats}
                  className="mt-0.5 w-full rounded-xl bg-card border border-line px-2.5 py-2 text-ink num font-semibold"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-muted">Altezza (cm)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={heightCm}
                  onChange={(e) => setHeightCm(e.target.value)}
                  onBlur={commitPhysicalStats}
                  className="mt-0.5 w-full rounded-xl bg-card border border-line px-2.5 py-2 text-ink num font-semibold"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                ['sedentary', 'light', 'moderate', 'active'] as ActivityLevel[]
              ).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onUpdateProfile({ activityLevel: lvl })}
                  className={`rounded-xl px-2.5 py-2 text-xs font-semibold border ${
                    profile.activityLevel === lvl
                      ? 'bg-terracotta-soft border-terracotta text-ink'
                      : 'bg-card border-line text-muted'
                  }`}
                >
                  {ACTIVITY_LABELS[lvl].label}
                </button>
              ))}
            </div>

            <button
              id="toggle-steps-in-budget"
              type="button"
              onClick={() =>
                onUpdateProfile({
                  includeStepCaloriesInBudget:
                    !profile.includeStepCaloriesInBudget,
                })
              }
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-card border border-line p-3 text-left"
            >
              <div>
                <div className="text-sm font-semibold text-ink">
                  Somma le calorie dei passi al budget del giorno
                </div>
                <div className="text-xs text-muted">
                  Se disattivato, mantiene un tetto calorico fisso indipendente
                  dai passi
                </div>
              </div>
              <div
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${
                  profile.includeStepCaloriesInBudget
                    ? 'bg-terracotta'
                    : 'bg-line-strong'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    profile.includeStepCaloriesInBudget
                      ? 'translate-x-5'
                      : 'translate-x-0'
                  }`}
                />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenHealthGuide();
              }}
              className="w-full flex items-center justify-between rounded-2xl bg-card hover:bg-subtle border border-line p-3 text-left"
            >
              <span className="flex items-center gap-2.5">
                <Footprints className="h-4 w-4 text-amber shrink-0" />
                <span className="text-xs font-semibold text-ink">
                  Guida collegamento Passi (iPhone Apple Salute / Android)
                </span>
              </span>
              <span className="text-xs font-semibold text-terracotta">
                Apri →
              </span>
            </button>
          </section>

          {/* 4. ANALISI FOTO PIATTO (AI OPZIONALE - GEMINI BYOK) */}
          <section
            ref={aiSectionRef}
            className="rounded-3xl bg-subtle/60 border border-line p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 text-terracotta" />
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Analisi Foto Piatto (AI Opzionale)
                </span>
              </div>
              {geminiApiKey && (
                <span className="rounded-full bg-sage-soft px-2 py-0.5 text-[10px] font-semibold text-sage">
                  Attiva
                </span>
              )}
            </div>

            <p className="text-xs text-muted leading-relaxed">
              1. Apri <strong>aistudio.google.com/apikey</strong> con il tuo
              account Google.
              <br />
              2. Tocca <em>“Create API Key”</em> (piano gratuito, 0 €).
              <br />
              3. Incollala qui sotto: resta salvata esclusivamente nel tuo
              browser e sblocca il tasto <strong>Foto piatto (AI)</strong>.
            </p>

            <div className="relative">
              <KeyRound className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="gemini-api-key-input"
                type="password"
                placeholder="AIzaSy..."
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                className="w-full rounded-2xl bg-card border border-line pl-10 pr-3.5 py-2.5 text-ink focus:outline-none focus:border-terracotta"
              />
            </div>

            <div className="flex gap-2">
              <button
                id="verify-gemini-key-btn"
                type="button"
                disabled={verifyingKey || !keyDraft.trim()}
                onClick={() => void handleVerifyAndSaveKey()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-terracotta disabled:opacity-45 text-white font-semibold py-2.5 px-3 text-xs"
              >
                {verifyingKey ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Check className="h-3.5 w-3.5" />
                )}
                <span>Verifica e salva chiave</span>
              </button>

              {(geminiApiKey || keyDraft) && (
                <button
                  id="remove-gemini-key-btn"
                  type="button"
                  onClick={() => {
                    onSaveGeminiKey('');
                    setKeyDraft('');
                    setKeyStatus({
                      ok: true,
                      text: 'Chiave rimossa dal browser.',
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-2xl bg-card border border-line px-3 py-2.5 text-xs font-semibold text-rust"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Rimuovi</span>
                </button>
              )}
            </div>

            {keyStatus && (
              <p
                className={`text-xs font-medium rounded-2xl px-3 py-2 ${
                  keyStatus.ok
                    ? 'bg-sage-soft text-sage'
                    : 'bg-rust-soft text-rust'
                }`}
              >
                {keyStatus.text}
              </p>
            )}
          </section>

          {/* 5. BACKUP JSON & MODALITÀ DEMO */}
          <section className="rounded-3xl bg-subtle/60 border border-line p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted">
              Dati, Backup & Modalità Demo
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                id="export-backup-btn"
                type="button"
                onClick={onExportBackup}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-card border border-line py-2.5 px-3 text-xs font-semibold text-ink hover:bg-subtle"
              >
                <Download className="h-3.5 w-3.5 text-terracotta" />
                <span>Esporta JSON</span>
              </button>

              <button
                id="import-backup-btn"
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-card border border-line py-2.5 px-3 text-xs font-semibold text-ink hover:bg-subtle"
              >
                <Upload className="h-3.5 w-3.5 text-sage" />
                <span>Importa JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) onImportBackupFile(file);
                }}
              />
            </div>

            <p className="text-[11px] text-muted">
              Per sicurezza, l’esportazione JSON non include mai la tua chiave
              Gemini API personale.
            </p>

            <button
              id="toggle-demo-mode-btn"
              type="button"
              onClick={() => onToggleDemoMode(!demoActive)}
              className="w-full flex items-center justify-between gap-3 rounded-2xl bg-card border border-line p-3 text-left"
            >
              <div>
                <div className="text-sm font-semibold text-ink">
                  Modalità Demo (30 giorni realistici)
                </div>
                <div className="text-xs text-muted">
                  Isolata dai tuoi dati reali: disattivandola ritrovi tutto
                  intatto
                </div>
              </div>
              <div
                className={`h-7 w-12 shrink-0 rounded-full p-1 transition-colors ${
                  demoActive ? 'bg-amber' : 'bg-line-strong'
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    demoActive ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </div>
            </button>
          </section>

          {/* 6. DISCLAIMER TRASPARENTE */}
          <p className="text-[11px] text-muted leading-relaxed text-center px-2 pt-1">
            Kalo è uno strumento di supporto al benessere personale e non
            sostituisce il parere di un medico o nutrizionista. I valori FODMAP
            sono stime orientative basate su porzioni di riferimento e lista
            ingredienti.
          </p>
        </div>
      </div>
    </div>
  );
}
