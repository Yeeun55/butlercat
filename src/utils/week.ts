export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;
export const DAYS_PER_WEEK = WEEKDAYS.length;
const MONDAY = 1;
const DATE_PART_WIDTH = 2;

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function startOfWeek(date: Date): Date {
  const offset = (date.getDay() - MONDAY + DAYS_PER_WEEK) % DAYS_PER_WEEK;
  const monday = addDays(date, -offset);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(DATE_PART_WIDTH, '0');
  const day = String(date.getDate()).padStart(DATE_PART_WIDTH, '0');
  return [date.getFullYear(), month, day].join('-');
}

export function dateFromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}
