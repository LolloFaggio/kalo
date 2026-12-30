import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react';
import { unlockWithPin } from '../lib/kaloCloud';

/**
 * Private access gate: Kalo works only on the phones unlocked with the shared PIN.
 * The PIN is verified server-side (rate limited); the device then stays unlocked,
 * even offline, until the PIN changes or the device is locked from Settings.
 */
export function LockScreen({
  onUnlocked,
}: {
  onUnlocked: (token: string) => void;
}) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!pin.trim() || loading) return;
    setLoading(true);
    setError('');
    const res = await unlockWithPin(pin);
    setLoading(false);
    if (res.ok) {
      onUnlocked(res.token);
    } else {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-dvh w-full bg-base text-ink flex justify-center">
      <div className="w-full max-w-md px-5 safe-top pb-10 flex flex-col justify-center">
        <div className="flex flex-col items-center text-center animate-soft-in">
          <svg
            viewBox="0 0 512 512"
            aria-hidden="true"
            className="h-20 w-20 rounded-[1.4rem] shadow-sm"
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

          <h1 className="mt-5 font-editorial text-3xl font-semibold tracking-tight">
            Kalo è solo vostra
          </h1>
          <p className="mt-2 text-sm text-muted leading-relaxed max-w-[19rem]">
            Inserisci il PIN per sbloccare questo telefono. Basta farlo una
            volta sola: poi Kalo si apre subito, anche offline.
          </p>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="mt-7 cozy-card p-4 space-y-3"
        >
          <label htmlFor="kalo-pin-input" className="block text-xs font-semibold text-muted">
            PIN di accesso
          </label>
          <div className="relative">
            <Lock className="h-4 w-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="kalo-pin-input"
              type={showPin ? 'text' : 'password'}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError('');
              }}
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={64}
              autoFocus
              className="w-full rounded-2xl bg-subtle border border-line pl-10 pr-12 py-3 text-base text-ink tracking-[0.2em] focus:outline-none focus:border-terracotta"
            />
            <button
              type="button"
              onClick={() => setShowPin((v) => !v)}
              aria-label={showPin ? 'Nascondi PIN' : 'Mostra PIN'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 h-9 w-9 rounded-xl flex items-center justify-center text-muted hover:text-ink"
            >
              {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-2xl bg-rust-soft text-rust text-xs font-medium px-3 py-2"
            >
              {error}
            </p>
          )}

          <button
            id="unlock-btn"
            type="submit"
            disabled={!pin.trim() || loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-terracotta hover:bg-terracotta-hover disabled:opacity-45 text-white font-semibold py-3.5 px-4 shadow-sm transition-colors"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'Verifico…' : 'Sblocca Kalo'}</span>
          </button>
        </form>

        <p className="mt-5 text-[11px] text-muted text-center leading-relaxed px-4">
          Tutto incluso e gratuito. Diario e dati personali restano solo su
          questo telefono.
        </p>
      </div>
    </div>
  );
}
