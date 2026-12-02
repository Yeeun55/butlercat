import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Block, Tag } from '../db/database';
import { tagStyle } from '../utils/tags';
import styles from './timeline-calendar.module.css';

const HOUR = 60;
const MIN_EVENT_WIDTH = 40;
const MAX_EVENT_WIDTH = 200;
const EVENT_PADDING_X = 16;
const LANE_OVERLAP = 16;
const BAR_MAX_HEIGHT = 11;
const TITLE_ONLY_MAX_HEIGHT = 27;
const MIN_EVENT_HEIGHT = 3;
const EVENT_GAP = 2;
const TICK_STEPS = [10, 15, 30, 60, 120, 180, 240] as const;
const MIN_TICK_GAP = 24;
const LABEL_WIDTH = 34;
const FILL_BOTTOM_GAP = 16;
const FILL_MIN_HEIGHT = 240;
const CALENDAR_PADDING_TOP = 6;
const FIT_HEIGHT = 360;
const FIT_MIN_HOUR_HEIGHT = 20;
const FIT_MAX_HOUR_HEIGHT = 48;
const EMPTY_HOUR_HEIGHT = 12;
const MIN_HOUR_HEIGHT = 6;
const MAX_HOUR_HEIGHT = 240;
const ZOOM_SPEED = 0.0015;
const ZOOM_EASING = 0.35;
const ZOOM_SETTLE = 0.05;
const MINUTE_MS = 60_000;
const HOURS_PER_DAY = 24;

function clampHourHeight(value: number) {
  return Math.max(MIN_HOUR_HEIGHT, Math.min(MAX_HOUR_HEIGHT, value));
}

function localMinute() {
  const now = new Date();
  return now.getHours() * HOUR + now.getMinutes();
}

function useNowMinute(enabled: boolean) {
  const [now, setNow] = useState(localMinute);
  useEffect(() => {
    if (!enabled) return;
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setNow(localMinute());
      timer = window.setTimeout(refresh, MINUTE_MS - Date.now() % MINUTE_MS);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [enabled]);
  return now;
}

function axisTop(root: HTMLElement) {
  // 확대되지 않는 위 패딩을 빼고 실제 시간축을 기준으로 커서를 고정한다.
  return root.getBoundingClientRect().top + parseFloat(getComputedStyle(root).paddingTop) - root.scrollTop;
}

let context: CanvasRenderingContext2D | null | undefined;

function textWidth(text: string, font: string) {
  if (context === undefined) context = document.createElement('canvas').getContext('2d');
  if (!context) return MAX_EVENT_WIDTH;
  context.font = font;
  return context.measureText(text).width;
}

function minutes(value: string) {
  const [hours, minute] = value.split(':').map(Number);
  return hours * HOUR + minute;
}

function tickLabel(minute: number) {
  const hour = Math.floor(minute / HOUR);
  const remainder = minute % HOUR;
  return String(hour).padStart(2, '0') + ':' + String(remainder).padStart(2, '0');
}

export function isTimed(block: Block) {
  return block.type === 'timeline' && Boolean(block.start && block.end && block.start < block.end);
}

export function calendarHours(blocks: Block[]) {
  if (!blocks.length) return { first: 9, last: 17 };
  return {
    first: Math.floor(Math.min(...blocks.map(block => minutes(block.start!))) / HOUR),
    last: Math.ceil(Math.max(...blocks.map(block => minutes(block.end!))) / HOUR),
  };
}

type BoxSize = 'bar' | 'title' | 'full';

interface CalendarBox {
  block: Block;
  start: number;
  end: number;
  lane: number;
  left: number;
  width: number;
  height: number;
  size: BoxSize;
  time: string;
}

function placeBlocks(blocks: Block[], hourHeight: number, family: string) {
  const ends: number[] = [];
  const boxes: CalendarBox[] = [];
  for (const block of blocks) {
    const start = minutes(block.start!);
    const end = minutes(block.end!);
    if (ends.every(value => value <= start)) ends.length = 0;
    const free = ends.findIndex(value => value <= start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = end;

    const height = Math.max(MIN_EVENT_HEIGHT, (end - start) / HOUR * hourHeight - EVENT_GAP);
    const size = height <= BAR_MAX_HEIGHT ? 'bar' : height <= TITLE_ONLY_MAX_HEIGHT ? 'title' : 'full';
    const time = block.start + '–' + block.end;
    const titleWidth = textWidth(block.text, '600 11px ' + family);
    const timeWidth = size === 'full' ? textWidth(time, '10px ' + family) : 0;
    const wanted = Math.ceil(Math.max(titleWidth, timeWidth)) + EVENT_PADDING_X;
    const width = Math.max(MIN_EVENT_WIDTH, Math.min(MAX_EVENT_WIDTH, wanted));
    boxes.push({ block, start, end, lane, left: 0, width, height, size, time });
  }

  // 나중에 시작한 낮은 레인의 일정도 겹칠 수 있어, 레인 배정을 끝낸 뒤 위치를 정한다.
  const byLane = [...boxes].sort((a, b) => a.lane - b.lane);
  for (const box of byLane) {
    for (const lower of byLane) {
      if (lower.lane === box.lane) break;
      if (lower.start < box.end && lower.end > box.start) {
        box.left = Math.max(box.left, lower.left + lower.width - LANE_OVERLAP);
      }
    }
  }
  return boxes;
}

interface Props {
  blocks: Block[];
  hours: ReturnType<typeof calendarHours>;
  tags: Map<string, Tag>;
  readOnly: boolean;
  viewHeight: number | null;
  fill?: boolean;
  isToday: boolean;
  onOpen: (block: Block, x: number, y: number) => void;
}

export function TimelineCalendar({ blocks, hours: dayHours, tags, readOnly, viewHeight, isToday, fill = false, onOpen }: Props) {
  const now = useNowMinute(isToday);
  const nowHour = Math.floor(now / HOUR);
  const hours = isToday ? {
    first: Math.min(dayHours.first, nowHour),
    last: Math.max(dayHours.last, Math.min(HOURS_PER_DAY, nowHour + 1)),
  } : dayHours;
  const count = hours.last - hours.first;
  const [hourHeight, setHourHeight] = useState(() => blocks.length
    ? clampHourHeight(Math.min(FIT_MAX_HOUR_HEIGHT, Math.max(FIT_MIN_HOUR_HEIGHT, FIT_HEIGHT / Math.max(1, count))))
    : EMPTY_HOUR_HEIGHT);
  const root = useRef<HTMLDivElement>(null);
  const [fillHeight, setFillHeight] = useState<number | null>(null);
  const zoomed = useRef(false);
  const panelHeight = fill ? fillHeight : viewHeight;
  const latest = useRef(hourHeight);
  const anchor = useRef<{ minute: number; clientY: number } | null>(null);

  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-body').trim();
  const boxes = placeBlocks(blocks, hourHeight, family);
  const minWidth = boxes.reduce((right, box) => Math.max(right, box.left + box.width), 0);
  const tick = TICK_STEPS.find(step => step / HOUR * hourHeight >= MIN_TICK_GAP) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const ticks = Array.from({ length: Math.floor(count * HOUR / tick) + 1 }, (_, i) => ({
    minute: hours.first * HOUR + i * tick,
    top: i * tick / HOUR * hourHeight,
  }));

  useLayoutEffect(() => {
    const node = root.current;
    if (!fill || !node) return;
    function measure() {
      if (!node) return;
      const height = Math.max(FILL_MIN_HEIGHT, window.innerHeight - node.getBoundingClientRect().top - FILL_BOTTOM_GAP);
      setFillHeight(height);
      if (!zoomed.current) setHourHeight((height - CALENDAR_PADDING_TOP) / Math.max(1, count));
    }
    measure();
    window.addEventListener('resize', measure);
    const section = node.closest('section');
    const observer = new ResizeObserver(measure);
    for (const child of section?.children ?? []) {
      if (child.matches('header, [data-section="event"]')) observer.observe(child);
    }
    section?.addEventListener('animationend', measure);
    return () => {
      observer.disconnect();
      section?.removeEventListener('animationend', measure);
      window.removeEventListener('resize', measure);
    };
  }, [fill, count]);

  useLayoutEffect(() => {
    latest.current = hourHeight;
    const node = root.current;
    const point = anchor.current;
    if (!node || !point) return;
    const drift = axisTop(node) + point.minute / HOUR * hourHeight - point.clientY;
    if (node.hasAttribute('data-scroll') && node.scrollHeight > node.clientHeight) node.scrollTop += drift;
    else window.scrollBy(0, drift);
  }, [hourHeight]);

  useEffect(() => {
    let frame: number | null = null;
    let target: number | null = null;
    let current = latest.current;
    function step() {
      if (target === null) return;
      current += (target - current) * ZOOM_EASING;
      if (Math.abs(target - current) < ZOOM_SETTLE) current = target;
      setHourHeight(current);
      if (current === target) {
        frame = null;
        target = null;
      } else frame = requestAnimationFrame(step);
    }
    function wheel(event: WheelEvent) {
      const node = root.current;
      if (!event.ctrlKey || !node) return;
      const rect = node.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX >= rect.right || event.clientY < rect.top || event.clientY >= rect.bottom) return;
      event.preventDefault();
      zoomed.current = true;
      const shown = latest.current;
      anchor.current = { minute: (event.clientY - axisTop(node)) / shown * HOUR, clientY: event.clientY };
      target = clampHourHeight((target ?? shown) * Math.exp(-event.deltaY * ZOOM_SPEED));
      if (frame === null) {
        current = shown;
        frame = requestAnimationFrame(step);
      }
    }
    // 확대 중 눈금이나 일정의 자식 요소가 교체되어도 같은 휠 동작을 계속 받는다.
    window.addEventListener('wheel', wheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', wheel);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, []);

  return <div ref={root} className={styles.calendar} aria-label="시간표" title="Ctrl+휠: 시간 축척 조절"
    data-scroll={panelHeight !== null || undefined} style={panelHeight !== null ? { height: panelHeight } : undefined}>
    <div className={styles.hours} style={{ width: LABEL_WIDTH }}>
      {ticks.map(({ minute, top }) => <span key={minute} style={{ top }}>{tickLabel(minute)}</span>)}
    </div>
    <div className={styles.scroller}>
      <div className={styles.surface} style={{ height: count * hourHeight, minWidth }}>
        {ticks.map(({ minute, top }) => <div key={minute} className={styles.line} style={{ top }} />)}
        {boxes.map(({ block, start, lane, left, width, height, size, time }) => {
          const tag = tags.get(block.tags[0]);
          const label = (block.text + ' ' + time).trim();
          return <button key={block.id} type="button" disabled={readOnly} className={styles.event}
            title={label} aria-label={label} data-size={size}
            style={{ ...(tag && tagStyle(tag.color)), top: (start / HOUR - hours.first) * hourHeight,
              height, width, left, zIndex: lane + 1 }}
            onClick={e => onOpen(block, e.clientX, e.clientY)}
            onContextMenu={e => { if (!readOnly) { e.preventDefault(); onOpen(block, e.clientX, e.clientY); } }}>
            {size !== 'bar' && <strong>{block.text}</strong>}
            {size === 'full' && <span>{time}</span>}
          </button>;
        })}
        {isToday && <div className={styles.now} style={{ top: (now / HOUR - hours.first) * hourHeight }} aria-hidden="true" />}
      </div>
    </div>
  </div>;
}
