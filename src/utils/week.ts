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

const PERIOD_DAYS = { day: 1, week: DAYS_PER_WEEK, 'two-weeks': 2 * DAYS_PER_WEEK };

export function moveDate(date: Date, view: PlannerView, direction: number): Date {
  if (view !== 'month') return addDays(date, direction * PERIOD_DAYS[view]);
  const month = date.getMonth() + direction;
  const lastDay = new Date(date.getFullYear(), month + 1, 0).getDate();
  return new Date(date.getFullYear(), month, Math.min(date.getDate(), lastDay));
}

export function plannerPeriod(date: Date, view: PlannerView) {
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = startOfWeek(view === 'month' ? new Date(year, month, 1) : date);
  // 하루와 주간은 같은 주의 데이터를 공유해 화면을 오갈 때 실행 취소 기록을 유지한다.
  const last = view === 'month'
    ? addDays(startOfWeek(new Date(year, month + 1, 0)), DAYS_PER_WEEK - 1)
    : addDays(first, PERIOD_DAYS[view === 'day' ? 'week' : view] - 1);
  const dates: string[] = [];
  for (let day = first; day <= last; day = addDays(day, 1)) dates.push(localDateKey(day));
  const monthLabel = `${year}년 ${month + 1}월`;
  if (view === 'month') return { dates, label: monthLabel };
  if (view === 'day') return { dates, label: `${monthLabel} ${date.getDate()}일` };

  const start = `${first.getFullYear()}년 ${first.getMonth() + 1}월 ${first.getDate()}일`;
  const endYear = first.getFullYear() !== last.getFullYear() ? `${last.getFullYear()}년 ` : '';
  const endMonth = first.getMonth() !== last.getMonth() ? `${last.getMonth() + 1}월 ` : '';
  return { dates, label: `${start} – ${endYear}${endMonth}${last.getDate()}일` };
}
