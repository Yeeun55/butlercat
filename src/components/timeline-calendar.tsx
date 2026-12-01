import type { Block, Tag } from '../db/database';
import { tagStyle } from '../utils/tags';
import styles from './timeline-calendar.module.css';

const HOUR = 60;
const HOUR_HEIGHT = 32;
const LANE_WIDTH = 96;
const LANE_STEP = 64;

function minutes(value: string) {
  const [hours, minute] = value.split(':').map(Number);
  return hours * HOUR + minute;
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

interface CalendarBox { block: Block; start: number; end: number; lane: number; lanes: number }

function layout(blocks: Block[]) {
  const boxes: CalendarBox[] = [];
  let group: CalendarBox[] = [];
  let ends: number[] = [];
  function finishGroup() {
    for (const box of group) box.lanes = ends.length;
    group = [];
    ends = [];
  }
  for (const block of blocks) {
    const start = minutes(block.start!);
    const end = minutes(block.end!);
    if (ends.length && ends.every(value => value <= start)) finishGroup();
    const free = ends.findIndex(value => value <= start);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = end;
    const box = { block, start, end, lane, lanes: 1 };
    group.push(box);
    boxes.push(box);
  }
  finishGroup();
  return boxes;
}

interface Props {
  blocks: Block[];
  hours: ReturnType<typeof calendarHours>;
  tags: Map<string, Tag>;
  readOnly: boolean;
  onOpen: (block: Block, x: number, y: number) => void;
}

export function TimelineCalendar({ blocks, hours, tags, readOnly, onOpen }: Props) {
  const boxes = layout(blocks);
  const count = hours.last - hours.first;
  const lanes = Math.max(1, ...boxes.map(box => box.lanes));
  return <div className={styles.calendar} aria-label="시간표">
    <div className={styles.axis}>{Array.from({ length: count }, (_, i) => <div key={i}>{hours.first + i}</div>)}</div>
    <div className={styles.scroll}><div className={styles.surface} style={{ height: count * HOUR_HEIGHT,
      minWidth: lanes > 1 ? LANE_WIDTH + (lanes - 1) * LANE_STEP : undefined }}>
      {Array.from({ length: count }, (_, i) => <div key={i} className={styles.line} style={{ top: i * HOUR_HEIGHT }} />)}
      {boxes.map(({ block, start, end, lane, lanes: groupLanes }) => {
        const tag = tags.get(block.tags[0]);
        return <button key={block.id} type="button" disabled={readOnly} className={styles.box}
          aria-label={block.text + ' ' + block.start + ' ~ ' + block.end}
          style={{ ...(tag && tagStyle(tag.color)), top: (start / HOUR - hours.first) * HOUR_HEIGHT,
            height: (end - start) / HOUR * HOUR_HEIGHT, width: groupLanes > 1 ? LANE_WIDTH : '100%', left: lane * LANE_STEP, zIndex: lane + 1 }}
          onClick={e => { const r = e.currentTarget.getBoundingClientRect(); onOpen(block, r.left, r.bottom); }}
          onContextMenu={e => { if (!readOnly) { e.preventDefault(); onOpen(block, e.clientX, e.clientY); } }}>
          <strong>{block.text}</strong><small>{block.start} ~ {block.end}</small>
        </button>;
      })}
    </div></div>
  </div>;
}
