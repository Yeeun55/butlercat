import { useRef, type PointerEvent } from 'react';
import { Eraser } from 'lucide-react';
import styles from './block-settings.module.css';

const MINUTES_PER_HOUR = 60;
const DAY = 24 * MINUTES_PER_HOUR;
const STEP = 15;
const DEFAULT_START = 9 * MINUTES_PER_HOUR;
const DEFAULT_END = 17 * MINUTES_PER_HOUR;
const PAD = 2;

function minutes(value: string, fallback: number) {
  if (!/^\d{1,2}:\d{2}$/.test(value)) return fallback;
  const [hour, minute] = value.split(':').map(Number);
  return Math.min(DAY, hour * MINUTES_PER_HOUR + minute);
}

function format(value: number) {
  return [Math.floor(value / MINUTES_PER_HOUR), value % MINUTES_PER_HOUR]
    .map(part => String(part).padStart(PAD, '0')).join(':');
}

interface Props {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
  invalid: boolean;
  onValidate: () => void;
}

export function TimeRange({ start, end, onChange, invalid, onValidate }: Props) {
  const from = minutes(start, DEFAULT_START);
  const to = minutes(end, DEFAULT_END);
  const drag = useRef<{ origin: number; from: number; to: number; part: 'start' | 'end' | 'both' } | null>(null);
  function position(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    return Math.round(ratio * DAY / STEP) * STEP;
  }
  function move(value: number) {
    const state = drag.current;
    if (!state) return;
    if (state.part === 'both') {
      const shift = Math.max(-state.from, Math.min(DAY - state.to, value - state.origin));
      onChange(format(state.from + shift), format(state.to + shift));
    } else if (state.part === 'start') onChange(format(value), format(state.to));
    else onChange(format(state.from), format(value));
  }

  return (
    <div className={styles.timeRange}>
      <div className={styles.times} onBlur={e => {
        if (!e.currentTarget.contains(e.relatedTarget)) onValidate();
      }} onKeyDown={e => { if (e.key === 'Enter') onValidate(); }}>
        <label>시작<input aria-label="시작 시간" aria-invalid={invalid} placeholder="09:00"
          value={start} onChange={e => onChange(e.target.value, end)} /></label>
        <label>종료<input aria-label="종료 시간" aria-invalid={invalid} placeholder="17:00"
          value={end} onChange={e => onChange(start, e.target.value)} /></label>
        <button type="button" className={styles.tool} aria-label="시간 지우기" data-tooltip="시간 지우기"
          onClick={() => onChange('', '')}><Eraser className="planner-icon" /></button>
      </div>
      <div className={styles.rail} aria-hidden="true" data-empty={!start && !end || undefined}
        data-tooltip="양 끝을 끌어 시간 조정 · 가운데를 끌어 구간 이동" onPointerDown={e => {
        if (e.button !== 0) return;
        const value = position(e);
        const hit = (e.target as HTMLElement).dataset.part;
        const part = hit === 'both' && from < to ? 'both' : hit === 'start' || hit === 'end' ? hit
          : Math.abs(value - from) < Math.abs(value - to) ? 'start' : 'end';
        drag.current = { origin: value, from, to, part };
        e.currentTarget.setPointerCapture(e.pointerId);
        if (part !== 'both') move(value);
      }} onPointerMove={e => { if (drag.current) move(position(e)); }}
        onLostPointerCapture={() => { drag.current = null; }}>
        <span className={styles.track} />
        <span className={styles.band} data-part="both" style={{ left: `${from / DAY * 100}%`, width: `${Math.max(0, to - from) / DAY * 100}%` }} />
        {([['start', from], ['end', to]] as const).map(([part, value]) => (
          <span key={part} data-part={part} className={styles.handle} style={{ left: `${value / DAY * 100}%` }} />
        ))}
      </div>
      <div className={styles.ticks} aria-hidden="true"><span>00</span><span>12</span><span>24</span></div>
    </div>
  );
}
