import type {
  CustomRecipeData,
  DietPreference,
  FodmapLevel,
  FodmapProfile,
  FodmapSubgroup,
  MealType,
} from '../types/kalo';
import { FODMAP_SUBGROUPS, ZERO_FODMAP } from './fodmapEngine';

/** Private Kalo API (Cloudflare Worker): PIN unlock + free dish-photo AI. */
export const KALO_API_BASE = 'https://kalo-api.ilfaggio-manutenzioni.workers.dev';
export const ACCESS_STORAGE_KEY = 'kalo_access_v1';

export interface AiEstimatedDishItem {
  id: string;
  selected: boolean;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fodmapLevel: FodmapLevel;
  fodmapSubgroups: FodmapSubgroup[];
  fodmapNote: string;
  fodmap: FodmapProfile;
}

/** Thrown when the server says this device is no longer authorized (e.g. PIN changed). */
export class AccessRevokedError extends Error {
  constructor() {
    super('Accesso scaduto: inserisci di nuovo il PIN.');
    this.name = 'AccessRevokedError';
  }
}

export function loadAccessToken(): string {
  try {
    const raw = window.localStorage.getItem(ACCESS_STORAGE_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { token?: unknown };
    return typeof parsed.token === 'string' && parsed.token.split('.').length === 3
      ? parsed.token
      : '';
  } catch {
    return '';
  }
}

export function saveAccessToken(token: string): void {
  try {
    if (!token) {
      window.localStorage.removeItem(ACCESS_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        ACCESS_STORAGE_KEY,
        JSON.stringify({ token, unlockedAt: new Date().toISOString() })
      );
    }
  } catch {
    // ignore storage errors
  }
}

function describeDevice(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) {
    const model = /Android[^;]*;\s*([^;)]+)/i.exec(ua)?.[1]?.trim();
    return model ? `Android · ${model}` : 'Android';
  }
  return 'Browser';
}

export type UnlockResult =
  | { ok: true; token: string }
  | { ok: false; message: string };

export async function unlockWithPin(pin: string): Promise<UnlockResult> {
  const trimmed = pin.trim();
  if (!trimmed) return { ok: false, message: 'Inserisci il PIN.' };

  let res: Response;
  try {
    res = await fetch(`${KALO_API_BASE}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: trimmed, label: describeDevice() }),
    });
  } catch {
    return {
      ok: false,
      message: 'Serve la connessione internet solo per questo primo sblocco. Riprova appena sei online.',
    };
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // keep empty body
  }

  if (res.ok && typeof body.token === 'string') {
    return { ok: true, token: body.token };
  }
  if (res.status === 429) {
    const minutes = Number(body.retryAfterMin) || 15;
    return {
      ok: false,
      message: `Troppi tentativi. Riprova tra ${minutes} ${minutes === 1 ? 'minuto' : 'minuti'}.`,
    };
  }
  if (res.status === 401) {
    const left = Number(body.attemptsLeft);
    return {
      ok: false,
      message:
        Number.isFinite(left) && left <= 2
          ? `PIN non corretto. ${left === 0 ? 'Ultimo tentativo esaurito per ora.' : `Ancora ${left} ${left === 1 ? 'tentativo' : 'tentativi'}.`}`
          : 'PIN non corretto.',
    };
  }
  return { ok: false, message: `Il servizio non risponde (HTTP ${res.status}). Riprova tra poco.` };
}

/**
 * Resizes an image file in the browser to max 1024px JPEG for fast upload and low bandwidth.
 */
export async function resizeImageToBase64(
  file: File,
  maxDimension = 1024
): Promise<{ base64: string; mimeType: string; previewDataUrl: string }> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Impossibile leggere la foto selezionata.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Formato immagine non supportato dal browser.'));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossibile elaborare l’immagine.');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const previewDataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const base64 = previewDataUrl.split(',')[1] ?? '';
  return { base64, mimeType: 'image/jpeg', previewDataUrl };
}

/** Converts raw AI items (already sanitized by the server) into app-ready entries. */
export function mapAiItems(rawItems: Array<Record<string, unknown>>): AiEstimatedDishItem[] {
  return rawItems.slice(0, 6).map((raw, idx) => {
    const grams = Math.max(5, Math.min(1500, Math.round(Number(raw.grams) || 100)));
    const kcal = Math.max(0, Math.min(4000, Math.round(Number(raw.kcal) || 120)));
    const protein = Math.max(0, Math.round((Number(raw.protein) || 0) * 10) / 10);
    const carbs = Math.max(0, Math.round((Number(raw.carbs) || 0) * 10) / 10);
    const fat = Math.max(0, Math.round((Number(raw.fat) || 0) * 10) / 10);

    const fodmapLevel: FodmapLevel =
      raw.fodmapLevel === 'high' || raw.fodmapLevel === 'moderate'
        ? raw.fodmapLevel
        : 'low';

    const fodmapSubgroups = Array.isArray(raw.fodmapSubgroups)
      ? raw.fodmapSubgroups.filter((s): s is FodmapSubgroup =>
          FODMAP_SUBGROUPS.includes(s as FodmapSubgroup)
        )
      : [];

    const fodmap: FodmapProfile = { ...ZERO_FODMAP };
    const loadValue =
      fodmapLevel === 'high' ? 1.1 : fodmapLevel === 'moderate' ? 0.8 : 0.15;
    if (fodmapSubgroups.length > 0) {
      for (const sg of fodmapSubgroups) {
        fodmap[sg] = loadValue;
      }
    } else if (fodmapLevel !== 'low') {
      fodmap.fructans = loadValue;
    }

    return {
      id: `ai-item-${Date.now()}-${idx}`,
      selected: true,
      name:
        typeof raw.name === 'string' && raw.name.trim()
          ? raw.name.trim()
          : `Pietanza ${idx + 1}`,
      grams,
      kcal,
      protein,
      carbs,
      fat,
      fodmapLevel,
      fodmapSubgroups,
      fodmapNote:
        typeof raw.fodmapNote === 'string' && raw.fodmapNote.trim()
          ? raw.fodmapNote.trim()
          : 'Stima visiva: verifica eventuali condimenti nascosti come aglio o cipolla.',
      fodmap,
    };
  });
}

export async function analyzeDishPhoto(
  file: File,
  token: string
): Promise<{ items: AiEstimatedDishItem[]; previewDataUrl: string }> {
  const { base64, previewDataUrl } = await resizeImageToBase64(file, 1024);

  let res: Response;
  try {
    res = await fetch(`${KALO_API_BASE}/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ image: base64 }),
    });
  } catch {
    throw new Error('Sei offline o la rete non risponde. Riprova appena torna la connessione.');
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // keep empty body
  }

  if (res.status === 401) {
    throw new AccessRevokedError();
  }
  if (res.status === 429) {
    throw new Error(
      body.error === 'daily_limit'
        ? 'Hai analizzato tantissime foto oggi: il limite si azzera domani.'
        : 'Il servizio foto è molto richiesto in questo momento. Riprova tra qualche minuto.'
    );
  }
  if (res.status === 400) {
    throw new Error('Foto non valida: prova a scattarne un’altra.');
  }
  if (!res.ok) {
    throw new Error('Non sono riuscito ad analizzare la foto. Riprova con più luce.');
  }

  const rawItems = Array.isArray(body.items)
    ? (body.items as Array<Record<string, unknown>>)
    : [];
  if (rawItems.length === 0) {
    throw new Error('Nessun alimento riconosciuto nell’immagine. Prova a inquadrare meglio il piatto.');
  }

  return { items: mapAiItems(rawItems), previewDataUrl };
}

export interface PantryRecipeRequest {
  ingredients: Array<{ id: string; name: string; kcal100: number; lfMax?: number }>;
  meal: MealType;
  diet: DietPreference;
  lowFodmap: boolean;
  targetKcal: number;
  avoidTitles: string[];
}

/** Chiede al servizio privato di inventare una ricetta con la dispensa. I valori li ricalcola Kalo. */
export async function generatePantryRecipe(
  request: PantryRecipeRequest,
  token: string
): Promise<CustomRecipeData> {
  let res: Response;
  try {
    res = await fetch(`${KALO_API_BASE}/recipe`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(request),
    });
  } catch {
    throw new Error('Sei offline: per inventare una ricetta serve internet. Le ricette del ricettario funzionano anche offline.');
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await res.json()) as Record<string, unknown>;
  } catch {
    // keep empty body
  }

  if (res.status === 401) throw new AccessRevokedError();
  if (res.status === 429) {
    throw new Error(
      body.error === 'daily_limit'
        ? 'Per oggi hai inventato tantissime ricette: il limite si azzera domani.'
        : 'Il servizio è molto richiesto in questo momento. Riprova tra qualche minuto.'
    );
  }
  if (res.status === 400) {
    throw new Error('Aggiungi almeno 2 ingredienti adatti ai filtri scelti.');
  }
  if (!res.ok) {
    throw new Error('Non sono riuscito a creare la ricetta. Riprova tra poco.');
  }

  const raw = body.recipe as Record<string, unknown> | undefined;
  const ingredients = Array.isArray(raw?.ingredients)
    ? (raw.ingredients as Array<Record<string, unknown>>)
        .filter((i) => typeof i.id === 'string')
        .map((i) => ({
          foodId: String(i.id),
          grams: Math.max(1, Math.min(600, Math.round(Number(i.grams) || 50))),
        }))
    : [];
  const steps = Array.isArray(raw?.steps)
    ? (raw.steps as unknown[]).filter((st): st is string => typeof st === 'string' && st.trim() !== '')
    : [];
  if (!raw || typeof raw.title !== 'string' || ingredients.length < 2 || steps.length === 0) {
    throw new Error('Non sono riuscito a creare la ricetta. Riprova tra poco.');
  }

  return {
    id: `mia-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: raw.title.trim(),
    subtitle: typeof raw.subtitle === 'string' ? raw.subtitle.trim() : '',
    mealTypes: [request.meal],
    prepMinutes: Math.max(3, Math.min(180, Math.round(Number(raw.prepMinutes) || 20))),
    ingredients,
    steps,
    tip: typeof raw.tip === 'string' && raw.tip.trim() ? raw.tip.trim() : undefined,
    createdAt: new Date().toISOString(),
  };
}

export const CLOUD_STEPS_TS_KEY = 'kalo_steps_cloud_ts_v1';

export interface CloudStepsSyncPayload {
  date: string;
  steps: number;
  km?: number;
  activeKcal?: number;
  updatedAt: number;
}

export function loadLastCloudStepsTs(): number {
  try {
    const raw = window.localStorage.getItem(CLOUD_STEPS_TS_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveLastCloudStepsTs(ts: number): void {
  try {
    window.localStorage.setItem(CLOUD_STEPS_TS_KEY, String(ts));
  } catch {
    // ignore storage errors
  }
}

/**
 * Builds the personal background-sync URL for iOS Comandi Rapidi ("Ottieni contenuti dell'URL").
 * Works directly with the full-screen Home Screen Web App without opening Safari tabs.
 */
export function buildDirectStepsSyncUrl(token: string): string {
  return `${KALO_API_BASE}/steps?t=${encodeURIComponent(token)}&steps=PASSI`;
}

export async function fetchLatestSyncedSteps(
  token: string
): Promise<CloudStepsSyncPayload | null> {
  if (!token) return null;
  let res: Response;
  try {
    res = await fetch(`${KALO_API_BASE}/steps/latest`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return null;
  }

  if (res.status === 401) throw new AccessRevokedError();
  if (!res.ok) return null;

  try {
    const body = (await res.json()) as { sync?: Record<string, unknown> | null };
    const s = body?.sync;
    if (!s || typeof s.date !== 'string' || typeof s.steps !== 'number') return null;
    return {
      date: s.date,
      steps: Math.max(0, Math.round(s.steps)),
      km: typeof s.km === 'number' && Number.isFinite(s.km) ? s.km : undefined,
      activeKcal:
        typeof s.activeKcal === 'number' && Number.isFinite(s.activeKcal)
          ? Math.round(s.activeKcal)
          : undefined,
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

