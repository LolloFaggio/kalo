export function toDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateKey(dt);
}

export function getDateRangeKeys(endDateKey: string, totalDays: number): string[] {
  const keys: string[] = [];
  for (let i = totalDays - 1; i >= 0; i -= 1) {
    keys.push(shiftDateKey(endDateKey, -i));
  }
  return keys;
}

export function getMondayWeekKeys(referenceDateKey: string): string[] {
  const dt = parseDateKey(referenceDateKey);
  const jsDay = dt.getDay(); // 0 = Sun, 1 = Mon ... 6 = Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayKey = shiftDateKey(referenceDateKey, diffToMonday);
  return Array.from({ length: 7 }, (_, idx) => shiftDateKey(mondayKey, idx));
}

export function isWeekendDateKey(dateKey: string): boolean {
  const day = parseDateKey(dateKey).getDay();
  return day === 0 || day === 6;
}

const SHORT_WEEKDAYS_IT = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
const SHORT_MONTHS_IT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

export function formatFriendlyDateLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Oggi';
  if (dateKey === shiftDateKey(todayKey, -1)) return 'Ieri';
  if (dateKey === shiftDateKey(todayKey, 1)) return 'Domani';
  const dt = parseDateKey(dateKey);
  return `${SHORT_WEEKDAYS_IT[dt.getDay()]} ${dt.getDate()} ${SHORT_MONTHS_IT[dt.getMonth()]}`;
}

export function formatShortDayMonth(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${dt.getDate()} ${SHORT_MONTHS_IT[dt.getMonth()]}`;
}

export function formatWeekdayShort(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return SHORT_WEEKDAYS_IT[dt.getDay()];
}

export function getTimeGreeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour >= 5 && hour < 13) return 'Buongiorno';
  if (hour >= 13 && hour < 18) return 'Buon pomeriggio';
  return 'Buonasera';
}

export function formatItalianInt(value: number): string {
  return Math.round(value).toLocaleString('it-IT', { useGrouping: 'always' });
}

export function formatItalianDecimal(value: number, decimals = 1): string {
  return value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatTimeHHMM(isoString?: string): string {
  if (!isoString) return '';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}
