import { isValidDateKey } from './dateUtils';

/**
 * Hardened parser for Apple Health / iOS Italian Shortcuts & Android URL numbers.
 * Handles Italian thousands dots ("7.420"), decimal commas ("5,42"), special spaces,
 * and trailing units ("312 kcal", "5,4 km", "7.420 passi").
 * Never returns NaN or negative values; returns null when input is empty, invalid, or negative.
 */
export function parseHealthNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;

  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0) return null;
    return raw;
  }

  if (typeof raw !== 'string') return null;

  const cleaned = raw
    .replace(/[\u00A0\u202F\u2009\u2007]/g, ' ')
    .trim();

  if (!cleaned) return null;

  // Reject negative numbers explicitly (ASCII hyphen or Unicode minus)
  if (/^[-−]/.test(cleaned)) return null;

  // Match a clean leading numeric token optionally followed by a unit (e.g. "kcal", "km", "passi")
  const match = cleaned.match(/^([+]?\d[\d., ]*?)(?:\s*[a-zA-ZàèéìòùÀÈÉÌÒÙ%°/]+(?:\s*[a-zA-Z]+)*)?$/);
  if (!match) return null;

  const numToken = match[1].replace(/^\+/, '').replace(/\s+/g, '');
  if (!numToken || !/\d/.test(numToken)) return null;

  let normalized = numToken;
  const hasDot = numToken.includes('.');
  const hasComma = numToken.includes(',');

  if (hasDot && hasComma) {
    const lastDot = numToken.lastIndexOf('.');
    const lastComma = numToken.lastIndexOf(',');
    if (lastComma > lastDot) {
      // Italian format: "1.234,56" -> "1234.56"
      normalized = numToken.replace(/\./g, '').replace(',', '.');
    } else {
      // International format: "1,234.56" -> "1234.56"
      normalized = numToken.replace(/,/g, '');
    }
  } else if (hasComma) {
    const commaParts = numToken.split(',');
    if (commaParts.length > 2) {
      // Multiple commas: thousands separators "1,234,567"
      if (!commaParts.slice(1).every((part) => part.length === 3)) return null;
      normalized = commaParts.join('');
    } else {
      // Single comma: Italian decimal separator ("5,42", "5,4", "0,75")
      normalized = numToken.replace(',', '.');
    }
  } else if (hasDot) {
    const dotParts = numToken.split('.');
    if (dotParts.length > 2) {
      // Multiple dots: Italian thousands separators "1.234.567"
      if (!dotParts.slice(1).every((part) => part.length === 3)) return null;
      normalized = dotParts.join('');
    } else {
      // Single dot: in Italian iOS Shortcuts "7.420" or "12.500" (non-zero integer part + 3 digits)
      // represents thousands, whereas "0.750", "5.4", "5.42" represent decimals.
      const [intPart, fracPart] = dotParts;
      if (/^[1-9]\d{0,2}$/.test(intPart) && fracPart.length === 3) {
        normalized = `${intPart}${fracPart}`;
      } else {
        normalized = numToken;
      }
    }
  }

  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) return null;

  return parsed;
}

export interface ParsedHealthSyncPayload {
  date: string;
  steps: number;
  km?: number;
  activeKcal?: number;
}

/**
 * Parses URL query parameters (?steps=...&km=...&kcal=...&date=YYYY-MM-DD).
 * Returns null if no valid steps parameter is present.
 */
export function parseHealthSyncParams(
  search: string,
  fallbackDateKey: string
): ParsedHealthSyncPayload | null {
  if (!search || !search.includes('=')) return null;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);

  const rawSteps = params.get('steps');
  if (rawSteps === null) return null;

  const parsedSteps = parseHealthNumber(rawSteps);
  if (parsedSteps === null) return null;

  const rawKm = params.get('km');
  const rawKcal = params.get('kcal');
  const rawDate = params.get('date')?.trim();

  const parsedKm = rawKm !== null ? parseHealthNumber(rawKm) : null;
  const parsedKcal = rawKcal !== null ? parseHealthNumber(rawKcal) : null;
  const targetDate = isValidDateKey(rawDate) ? rawDate : fallbackDateKey;

  return {
    date: targetDate,
    steps: Math.min(200000, Math.round(parsedSteps)),
    km: parsedKm !== null ? Math.min(300, Math.round(parsedKm * 100) / 100) : undefined,
    activeKcal: parsedKcal !== null ? Math.min(15000, Math.round(parsedKcal)) : undefined,
  };
}
