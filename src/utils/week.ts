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

export const PLANNER_VIEWS = {
  day: '1일', week: '1주', 'two-weeks': '2주', month: '한 달',
} as const;
export type PlannerView = keyof typeof PLANNER_VIEWS;

export function plannerLabel(date: Date, view: PlannerView) {
  const monthLabel = `${date.getFullYear()}년 ${date.getMonth() + 1}월`;
  if (view === 'month') return monthLabel;
  if (view === 'day') return `${monthLabel} ${date.getDate()}일`;

  const first = startOfWeek(date);
  const last = addDays(first, (view === 'week' ? 1 : 2) * DAYS_PER_WEEK - 1);
  const start = `${first.getFullYear()}년 ${first.getMonth() + 1}월 ${first.getDate()}일`;
  const endYear = first.getFullYear() !== last.getFullYear() ? `${last.getFullYear()}년 ` : '';
  const endMonth = first.getMonth() !== last.getMonth() ? `${last.getMonth() + 1}월 ` : '';
  return `${start} – ${endYear}${endMonth}${last.getDate()}일`;
}
