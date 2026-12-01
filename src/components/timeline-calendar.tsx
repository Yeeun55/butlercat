import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import type { Block, Tag } from '../db/database';
import { clampHourHeight } from '../hooks/use-calendar-hour-height';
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
const MIN_TICK_GAP = 18;
const HOUR_LABEL_WIDTH = 18;
const MINUTE_LABEL_WIDTH = 26;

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
  return remainder ? hour + ':' + String(remainder).padStart(2, '0') : String(hour);
}

export function isTimed(block: Block) {
  return block.type === 'timeline' && Boolean(block.start && block.end && block.start < block.end);
}

export function calendarHours(blocks: Block[]) {
  if (!blocks.length) return { first: 9, last: 18 };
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
  hourHeight: number;
  onHourHeight: (height: number, done: boolean) => void;
  onOpen: (block: Block, x: number, y: number) => void;
}

export function TimelineCalendar({ blocks, hours, tags, readOnly, hourHeight, onHourHeight, onOpen }: Props) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-body').trim();
  const boxes = placeBlocks(blocks, hourHeight, family);
  const count = hours.last - hours.first;
  const minWidth = boxes.reduce((right, box) => Math.max(right, box.left + box.width), 0);
  const tick = TICK_STEPS.find(step => step / HOUR * hourHeight >= MIN_TICK_GAP) ?? TICK_STEPS[TICK_STEPS.length - 1];
  const ticks = Array.from({ length: Math.floor(count * HOUR / tick) + 1 }, (_, i) => ({
    minute: hours.first * HOUR + i * tick,
    top: i * tick / HOUR * hourHeight,
  }));

  const listeners = useRef<AbortController | null>(null);
  useEffect(() => () => listeners.current?.abort(), []);

  function startResize(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || listeners.current) return;
    event.preventDefault();
    const handle = event.currentTarget;
    const pointer = event.pointerId;
    const startY = event.clientY;
    handle.setPointerCapture(pointer);
    const controller = new AbortController();
    listeners.current = controller;
    const options = { signal: controller.signal };
    let latest = hourHeight;
    function move(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      const next = clampHourHeight(hourHeight + (e.clientY - startY) / Math.max(1, count));
      if (next !== latest) {
        latest = next;
        onHourHeight(next, false);
      }
    }
    function finish(e: PointerEvent) {
      if (e.pointerId !== pointer) return;
      controller.abort();
      listeners.current = null;
      if (latest !== hourHeight) onHourHeight(latest, true);
    }
    handle.addEventListener('pointermove', move, options);
    handle.addEventListener('pointerup', finish, options);
    handle.addEventListener('pointercancel', finish, options);
    handle.addEventListener('lostpointercapture', finish, options);
  }

  return <div className={styles.calendar} aria-label="시간표">
    <div className={styles.hours} style={{ width: tick < HOUR ? MINUTE_LABEL_WIDTH : HOUR_LABEL_WIDTH }}>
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
            onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onOpen(block, r.left, r.bottom); }}
            onContextMenu={e => { if (!readOnly) { e.preventDefault(); onOpen(block, e.clientX, e.clientY); } }}>
            {size !== 'bar' && <strong>{block.text}</strong>}
            {size === 'full' && <span>{time}</span>}
          </button>;
        })}
      </div>
    </div>
    <div className={styles.resizer} aria-hidden="true" title="끌어서 시간 간격 조절" onPointerDown={startResize} />
  </div>;
}
