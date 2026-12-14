import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useNumberSetting } from '../hooks/use-number-setting';
import { useDays } from '../hooks/use-days';
import { useFollowPointer } from '../hooks/use-follow-pointer';
import { addDays, dateFromKey, localDateKey, WEEKDAYS } from '../utils/week';
import { DayNote } from './day-note';
import styles from './essay-panel.module.css';

const DEFAULT_WIDTH = 640;
const MIN_WIDTH = 320;
const MAX_WIDTH_RATIO = .9;

export function EssayPanel({ date, readOnly, onDate, onClose }: {
  date: string; readOnly: boolean; onDate: (date: string) => void; onClose: () => void;
}) {
  const [width, save] = useNumberSetting('essay-panel-width', DEFAULT_WIDTH);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const panel = useRef<HTMLElement>(null);
  const panelWidth = Math.max(MIN_WIDTH, dragWidth ?? width);
  const maxWidth = MAX_WIDTH_RATIO * 100 + 'vw';
  useLayoutEffect(() => {
    // 에세이 너비를 바꿔도 툴바에서 버킷으로 바로 전환할 수 있어야 한다.
    const page = panel.current?.parentElement;
    page?.style.setProperty('--essay-width', `min(${panelWidth}px, ${maxWidth})`);
    return () => { page?.style.removeProperty('--essay-width'); };
  }, [panelWidth, maxWidth]);
  const followPointer = useFollowPointer();
  const record = useDays([date]).get(date);
  const current = dateFromKey(date);
  const weekday = WEEKDAYS[(current.getDay() + WEEKDAYS.length - 1) % WEEKDAYS.length];
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) {
        event.preventDefault(); onClose();
      }
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, [onClose]);
  return <aside ref={panel} aria-label="에세이" className={styles.panel} style={{ width: panelWidth, maxWidth }}>
    <header><button aria-label="이전 날" data-tooltip="이전 날" onClick={() => onDate(localDateKey(addDays(current, -1)))}><ChevronLeft className="planner-icon" /></button>
      <div><strong>{weekday}</strong><time dateTime={date}>{date.replaceAll('-', '.')}</time></div>
      <button aria-label="다음 날" data-tooltip="다음 날" onClick={() => onDate(localDateKey(addDays(current, 1)))}><ChevronRight className="planner-icon" /></button>
      <button aria-label="닫기 (Esc)" data-tooltip="닫기 (Esc)" onClick={onClose}><X className="planner-icon" /></button></header>
    <div className={styles.body}><DayNote key={date} date={date} readOnly={readOnly} note={record?.note} /></div>
    <div className={styles.resizer} data-tooltip="끌어서 너비 조절 · 두 번 클릭: 되돌리기" onDoubleClick={() => save(DEFAULT_WIDTH)}
      onPointerDown={event => {
        if (event.button !== 0) return;
        const start = event.currentTarget.parentElement!.getBoundingClientRect().width;
        const x = event.clientX;
        let next = start;
        followPointer(event, e => {
          next = Math.min(innerWidth * MAX_WIDTH_RATIO, Math.max(MIN_WIDTH, Math.round(start + x - e.clientX)));
          setDragWidth(next);
        }, (_, cancelled) => { if (!cancelled && next !== start) void save(next); setDragWidth(null); });
      }} />
  </aside>;
}
