import { useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { addDays, dateFromKey, DAYS_PER_WEEK, localDateKey, startOfWeek, type PlannerView } from '../utils/week';
import { connectPeriodMotion } from './period-motion';
import { plannerHref, replacePlannerDate, type PlannerRoute } from '../utils/routes';

function firstRow(view: PlannerView, date: string) {
  if (view === 'day') return date;
  const start = dateFromKey(date);
  if (view === 'month') start.setDate(1);
  return localDateKey(startOfWeek(start));
}

function calendarWindow(view: PlannerView, start: string) {
  const stride = view === 'day' ? 1 : DAYS_PER_WEEK;
  const rows = view === 'month' ? 6 : view === 'two-weeks' ? 2 : 1;
  const buffer = rows * 2;
  const first = addDays(dateFromKey(start), -buffer * stride);
  const dates = Array.from({ length: (rows + 2 * buffer) * stride }, (_, index) => localDateKey(addDays(first, index)));
  return { dates, buffer, rows };
}

interface Anchor {
  row: HTMLElement;
  top: number;
}

// 실제 스크롤은 브라우저에 맡기고, 화면 앞뒤의 날짜만 교체한다.
export function usePeriodScroll(route: PlannerRoute) {
  const viewport = useRef<HTMLDivElement>(null);
  const { view, date } = route;
  const [start, setStart] = useState(() => firstRow(view, date));
  const range = useMemo(() => calendarWindow(view, start), [view, start]);
  const anchor = useRef<Anchor | null>(null);
  const applied = useRef('');
  const motion = useRef<ReturnType<typeof connectPeriodMotion> | null>(null);
  const key = plannerHref(view, date, route.target);
  const [reset, setReset] = useState(0);

  function resetPosition() {
    applied.current = '';
    setReset(n => n + 1);
  }

  // 화면 위쪽의 기록이 늦게 로드되거나 날짜를 앞에 추가해도 읽던 행을 고정한다.
  function compensate() {
    const node = viewport.current;
    const saved = anchor.current;
    if (!node || !saved || !node.contains(saved.row)) return;
    const top = saved.row.offsetTop;
    if (saved.top !== top) node.scrollTop += top - saved.top;
    saved.top = top;
  }

  useLayoutEffect(() => {
    const node = viewport.current!;
    if (applied.current === key) {
      compensate();
      return;
    }
    motion.current?.cancel();
    const first = firstRow(view, date);
    if (first !== start) {
      anchor.current = null;
      setStart(first);
      return;
    }
    const row = node.querySelector<HTMLElement>(`[data-calendar-row="${first}"]`);
    if (!row) return;
    applied.current = key;
    const heading = node.querySelector<HTMLElement>('[data-weekday]');
    node.scrollTop = row.offsetTop - (heading?.offsetHeight ?? 0);
    anchor.current = { row, top: row.offsetTop };
    const column = node.querySelector<HTMLElement>(`section[aria-labelledby="${date}"]`);
    if (column) node.scrollLeft = column.offsetLeft - (node.clientWidth - column.offsetWidth) / 2;
  }, [key, date, view, start, reset]);

  const track = useEffectEvent(() => {
    const node = viewport.current!;
    if (applied.current !== key) return;
    const rows = [...node.querySelectorAll<HTMLElement>('[data-calendar-row]')];
    if (!rows.length) return;
    const inset = node.querySelector<HTMLElement>('[data-weekday]')?.offsetHeight ?? 0;
    const top = node.scrollTop + inset;
    const point = top + (node.clientHeight - inset) * (view === 'two-weeks' ? .25 : .5);
    let index = 0;
    while (index + 1 < rows.length && rows[index + 1].offsetTop <= point) index++;
    if (view === 'two-weeks') index -= index % 2;
    const row = rows[index];
    const rowDate = row.dataset.calendarRow!;
    anchor.current = { row, top: row.offsetTop };

    const current = dateFromKey(date);
    const first = dateFromKey(rowDate);
    let next = rowDate;
    if (view === 'month') {
      const middle = addDays(first, 3);
      next = localDateKey(middle).slice(0, 7) === date.slice(0, 7) ? date : localDateKey(middle);
    } else if (view !== 'day') {
      next = localDateKey(addDays(first, (current.getDay() + DAYS_PER_WEEK - 1) % DAYS_PER_WEEK));
    }
    if (date !== next) {
      applied.current = plannerHref(view, next);
      replacePlannerDate(applied.current);
    }

    if (Math.abs(index - range.buffer) < range.rows) return;
    // 편집 중인 날짜가 렌더링 범위를 벗어날 때만 저장한다. 유효하지 않은 입력은 편집기에 남긴다.
    const editor = node.querySelector<HTMLElement>('[data-mode="edit"]');
    const editingDate = editor?.closest('section')?.getAttribute('aria-labelledby');
    if (editor && editingDate && !calendarWindow(view, rowDate).dates.includes(editingDate)) {
      editor.blur();
      requestAnimationFrame(() => {
        if (viewport.current && editor.dataset.mode !== 'edit') track();
      });
      return;
    }
    setStart(rowDate);
  });

  useLayoutEffect(() => {
    const node = viewport.current!;
    const observer = new ResizeObserver(compensate);
    node.querySelectorAll<HTMLElement>('[data-calendar-row]').forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, [range]);

  useLayoutEffect(() => {
    const handlers = connectPeriodMotion(viewport.current!, view, track);
    motion.current = handlers;
    return () => {
      handlers.disconnect();
      motion.current = null;
    };
  }, [view]);

  return { dates: range.dates, viewport, resetPosition };
}
