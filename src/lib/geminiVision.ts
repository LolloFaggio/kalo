import type {
  FodmapLevel,
  FodmapProfile,
  FodmapSubgroup,
} from '../types/kalo';
import { FODMAP_SUBGROUPS, ZERO_FODMAP } from './fodmapEngine';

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

export async function verifyGeminiApiKey(
  apiKey: string
): Promise<{ ok: boolean; message: string }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { ok: false, message: 'Inserisci prima una chiave Gemini API.' };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash?key=${encodeURIComponent(
        trimmed
      )}`
    );
    if (res.ok) {
      return {
        ok: true,
        message: 'Chiave verificata! Il pulsante "Foto piatto (AI)" è ora attivo in + Aggiungi.',
      };
    }
    if (res.status === 400 || res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: 'Chiave API non valida o non autorizzata. Controlla di averla copiata per intero da Google AI Studio.',
      };
    }
    if (res.status === 429) {
      return {
        ok: false,
        message: 'Quota temporaneamente esaurita per questa chiave Gemini.',
      };
    }
    return {
      ok: false,
      message: `Risposta inattesa dal servizio Gemini (HTTP ${res.status}).`,
    };
  } catch {
    return {
      ok: false,
      message: 'Connessione internet assente: impossibile verificare la chiave in questo momento.',
    };
  }
}

export async function analyzeDishPhotoWithGemini(
  file: File,
  apiKey: string
): Promise<{ items: AiEstimatedDishItem[]; previewDataUrl: string }> {
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Configura prima la tua chiave Gemini gratuita nelle Impostazioni.');
  }

  const { base64, mimeType, previewDataUrl } = await resizeImageToBase64(file, 1024);

  const prompt = `Sei un nutrizionista italiano esperto in cucina mediterranea, vegetariana e protocollo Low-FODMAP.
Analizza la foto del piatto e restituisci SOLO un oggetto JSON valido con questa struttura esatta:
{
  "items": [
    {
      "name": "Nome alimento/pietanza in italiano",
      "grams": 150,
      "kcal": 240,
      "protein": 8.5,
      "carbs": 35.0,
      "fat": 7.0,
      "fodmapLevel": "low" | "moderate" | "high",
      "fodmapSubgroups": ["fructans", "gos", "lactose", "fructose", "sorbitol", "mannitol"],
      "fodmapNote": "Breve nota gentile sui possibili FODMAP (es. soffritto, legumi, grano o latticini)"
    }
  ]
}
Regole:
- Scomponi il piatto nelle 1-5 componenti principali visibili.
- Stima grammi e valori nutrizionali realistici per la porzione fotografata.
- In fodmapSubgroups includi SOLO i sottogruppi effettivamente rilevanti (array vuoto se Low-FODMAP).`;

  let res: Response;
  try {
    res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        trimmedKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: base64 } },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      }
    );
  } catch {
    throw new Error('Sei offline o la rete non risponde. Riprova appena torna la connessione.');
  }

  if (res.status === 400 || res.status === 401 || res.status === 403) {
    throw new Error('Chiave Gemini API non valida. Verificala nelle Impostazioni.');
  }
  if (res.status === 429) {
    throw new Error('Limite gratuito Gemini raggiunto al momento. Riprova tra qualche minuto.');
  }
  if (!res.ok) {
    throw new Error(`Errore del servizio Gemini (HTTP ${res.status}).`);
  }

  const payload = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  if (!rawText) {
    throw new Error('Non sono riuscito a riconoscere alimenti chiari nella foto. Riprova con più luce.');
  }

  let parsed: { items?: Array<Record<string, unknown>> };
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    parsed = JSON.parse(cleaned) as { items?: Array<Record<string, unknown>> };
  } catch {
    throw new Error('Risposta AI non leggibile. Prova a scattare di nuovo la foto.');
  }

  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  if (rawItems.length === 0) {
    throw new Error('Nessun alimento rilevato nell’immagine.');
  }

  const items: AiEstimatedDishItem[] = rawItems.slice(0, 6).map((raw, idx) => {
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

  return { items, previewDataUrl };
}
