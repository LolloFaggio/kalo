import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Footprints,
  Play,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { StepRecord, UserProfile } from '../types/kalo';
import { estimateStepMetrics } from '../lib/calorieEngine';
import { formatItalianDecimal, formatItalianInt } from '../lib/dateUtils';
import { buildDirectStepsSyncUrl } from '../lib/kaloCloud';

export function QuickStepsSheet({
  isOpen,
  dateLabel,
  currentRecord,
  profile,
  onClose,
  onUpdateSteps,
  onOpenGuide,
}: {
  isOpen: boolean;
  dateLabel: string;
  currentRecord: StepRecord | undefined;
  profile: UserProfile;
  onClose: () => void;
  onUpdateSteps: (steps: number) => void;
  onOpenGuide: () => void;
}) {
  const [stepsInput, setStepsInput] = useState(
    String(currentRecord?.steps ?? 0)
  );

  useEffect(() => {
    if (isOpen) {
      setStepsInput(String(currentRecord?.steps ?? 0));
    }
  }, [isOpen, currentRecord?.steps]);

  if (!isOpen) return null;

  const currentVal = Math.max(0, Math.round(Number(stepsInput) || 0));
  const preview = estimateStepMetrics(
    currentVal,
    profile.heightCm,
    profile.weightKg
  );

  const applyQuickDelta = (delta: number) => {
    const next = Math.max(0, (currentRecord?.steps ?? 0) + delta);
    onUpdateSteps(next);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
      style={{ backgroundColor: 'var(--overlay-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl bg-card border-t border-line p-4 safe-bottom-sheet space-y-4 animate-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-line-strong" />
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-editorial text-xl font-semibold text-ink">
              Passi · {dateLabel}
            </h3>
            <p className="text-xs text-muted">
              Aggiungi al volo o sincronizza automaticamente da Salute
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 1-Tap Quick Increments */}
        <div>
          <span className="text-xs font-semibold text-muted block mb-2">
            Aggiunta rapida in 1 tocco (da{' '}
            {formatItalianInt(currentRecord?.steps ?? 0)} passi)
          </span>
          <div className="grid grid-cols-3 gap-2">
            {[500, 1000, 2500].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => applyQuickDelta(delta)}
                className="rounded-2xl bg-amber-soft border border-amber/30 py-2.5 px-3 text-sm num font-semibold text-amber hover:opacity-90 transition-opacity"
              >
                +{formatItalianInt(delta)}
              </button>
            ))}
          </div>
        </div>

        {/* Exact steps input */}
        <div className="rounded-2xl bg-subtle/80 border border-line p-3.5 space-y-2.5">
          <label className="block text-xs font-semibold text-ink">
            Oppure imposta il totale esatto di oggi
          </label>
          <div className="flex gap-2">
            <input
              id="exact-steps-input"
              type="number"
              inputMode="numeric"
              value={stepsInput}
              onChange={(e) => setStepsInput(e.target.value)}
              className="flex-1 rounded-2xl bg-card border border-line px-3.5 py-2.5 text-ink num font-semibold focus:outline-none focus:border-terracotta"
            />
            <button
              id="save-exact-steps-btn"
              type="button"
              onClick={() => {
                onUpdateSteps(currentVal);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-terracotta text-white font-semibold px-4 py-2.5 text-sm"
            >
              <Check className="h-4 w-4" />
              <span>Salva</span>
            </button>
          </div>
          <div className="flex items-center justify-between text-xs text-muted num">
            <span>
              Distanza stimata:{' '}
              <strong className="text-ink">
                {formatItalianDecimal(preview.km, 2)} km
              </strong>
            </span>
            <span>
              Consumo attivo:{' '}
              <strong className="text-sage">+{preview.activeKcal} kcal</strong>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenGuide();
          }}
          className="w-full flex items-center justify-between rounded-2xl bg-subtle hover:bg-subtle-hover border border-line px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2.5">
            <Smartphone className="h-4 w-4 text-terracotta shrink-0" />
            <span className="text-xs font-semibold text-ink">
              Collega Apple Salute / Android in 2 minuti
            </span>
          </span>
          <span className="text-xs font-semibold text-terracotta">Guida →</span>
        </button>
      </div>
    </div>
  );
}

export function HealthSyncGuideSheet({
  isOpen,
  accessToken,
  onClose,
  onTestSync,
}: {
  isOpen: boolean;
  accessToken?: string;
  onClose: () => void;
  onTestSync: () => void;
}) {
  const [platform, setPlatform] = useState<'iphone' | 'android'>('iphone');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const baseAppUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://lollofaggio.github.io/kalo/';

  const shortcutTemplateUrl = accessToken
    ? buildDirectStepsSyncUrl(accessToken)
    : `${baseAppUrl}?steps=PASSI`;

  const displayUrl = accessToken
    ? `${shortcutTemplateUrl.split('?')[0]}?t=•••&steps=PASSI`
    : shortcutTemplateUrl;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shortcutTemplateUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center animate-backdrop"
      style={{ backgroundColor: 'var(--overlay-backdrop)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl bg-card border-t border-line animate-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 pt-3 pb-2.5 border-b border-line shrink-0">
          <div className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-line-strong" />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Footprints className="h-5 w-5 text-terracotta" />
              <h3 className="font-editorial text-xl font-semibold text-ink">
                Collega i passi in 2 minuti
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi"
              className="h-8 w-8 rounded-full bg-subtle flex items-center justify-center text-muted"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-subtle p-1">
            <button
              type="button"
              onClick={() => setPlatform('iphone')}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                platform === 'iphone'
                  ? 'bg-card text-ink shadow-xs'
                  : 'text-muted'
              }`}
            >
              iPhone (Apple Salute)
            </button>
            <button
              type="button"
              onClick={() => setPlatform('android')}
              className={`rounded-xl py-2 text-xs font-semibold transition-all ${
                platform === 'android'
                  ? 'bg-card text-ink shadow-xs'
                  : 'text-muted'
              }`}
            >
              Android (Chrome)
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 safe-bottom-sheet space-y-4">
          {platform === 'iphone' ? (
            <div className="space-y-3">
              <p className="text-xs text-muted leading-relaxed">
                Con <strong>Comandi Rapidi</strong> l’iPhone legge i passi da{' '}
                <strong>Salute</strong> e li invia direttamente a Kalo in
                background (anche se usi Kalo come app sulla schermata Home,
                senza aprire Safari):
              </p>

              <ol className="space-y-2.5 text-xs text-ink">
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>1.</strong> Tocca <strong>Copia URL</strong> qui sotto,
                  poi apri l’app <strong>Comandi Rapidi</strong> e tocca{' '}
                  <strong>+</strong> in alto a destra.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>2.</strong> Cerca e aggiungi{' '}
                  <strong>“Trova campioni di dati sanitari”</strong> → Tipo:{' '}
                  <em>Passi</em>, poi tocca <em>Aggiungi filtro</em> →{' '}
                  <em>Data di inizio</em> → <em>è oggi</em>.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>3.</strong> Cerca e aggiungi{' '}
                  <strong>“Calcola statistiche”</strong> → assicurati che
                  calcoli la <em>Somma</em> di <em>Campioni di dati sanitari</em>.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>4.</strong> Cerca e aggiungi{' '}
                  <strong>“Ottieni contenuti dell’URL”</strong>, incolla l’URL
                  copiato, cancella la parola <code>PASSI</code> in fondo e
                  inserisci la variabile <em>Somma</em> sopra la tastiera.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>5.</strong> Per farlo partire da solo: scheda{' '}
                  <strong>Automazione</strong> → <strong>+</strong> →{' '}
                  <em>Ora del giorno</em> (es. 13:30 e 20:30,{' '}
                  <em>Esegui immediatamente</em>) oppure aggiungi in fondo{' '}
                  <strong>“Apri l’app” → Kalo</strong>.
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted leading-relaxed">
                Su Android puoi installare Kalo come vera app sulla Home e
                aggiornare i passi in un secondo o automatizzarli in background:
              </p>
              <ol className="space-y-2.5 text-xs text-ink">
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>1. Installa Kalo sulla Home:</strong> in Chrome tocca
                  i tre puntini <strong>⋮</strong> →{' '}
                  <strong>“Installa app”</strong> (o{' '}
                  <em>Aggiungi a schermata Home</em>) per usarla a schermo
                  intero senza barre.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>2. Aggiornamento 1-tocco:</strong> tocca la card Passi
                  in <em>Oggi</em> e usa i pulsanti rapidi{' '}
                  <code>+500 / +1.000 / +2.500</code> o copia il totale da
                  Google Fit / Samsung Health.
                </li>
                <li className="rounded-2xl bg-subtle/70 border border-line p-3">
                  <strong>3. Automazione (MacroDroid / Tasker):</strong> fai
                  chiamare in HTTP GET l’URL personale qui sotto sostituendo{' '}
                  <code>PASSI</code> con la variabile passi del telefono.
                </li>
              </ol>
            </div>
          )}

          {/* URL Box + Copy & Test buttons */}
          <div className="rounded-2xl bg-subtle border border-line p-3.5 space-y-3">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted mb-1">
                URL personale di questo telefono
              </div>
              <div className="rounded-xl bg-card border border-line px-3 py-2 text-xs font-mono text-ink break-all">
                {displayUrl}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                id="copy-sync-url-btn"
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-card hover:bg-subtle-hover border border-line py-2.5 px-3 text-xs font-semibold text-ink"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-sage" />
                    <span className="text-sage">URL copiato!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-terracotta" />
                    <span>Copia URL</span>
                  </>
                )}
              </button>

              <button
                id="test-health-sync-btn"
                type="button"
                onClick={() => {
                  onTestSync();
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-terracotta hover:bg-terracotta-hover text-white py-2.5 px-3 text-xs font-semibold"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Testa sincronizzazione</span>
              </button>
            </div>

            <p className="flex items-center gap-1.5 text-[11px] text-muted">
              <Sparkles className="h-3.5 w-3.5 text-amber shrink-0" />
              <span>
                Il test simula un invio reale da Salute (7.420 passi · 5,42 km ·
                285 kcal) con opzione “Annulla” immediata.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
