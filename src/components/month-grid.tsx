import type { DayRecord, SectionType, Tag } from '../db/database';
import type { WeekRow } from '../hooks/use-week-blocks';
import { WEEKDAYS } from '../utils/week';
import { tagStyle } from '../utils/tags';
import { eventColor } from '../utils/event-options';
import { SECTION_LABELS } from '../utils/block-content';
import { NotebookPen } from './icons';
import styles from './month-grid.module.css';

interface Props {
  month: string;
  today: string;
  dates: string[];
  records: Map<string, DayRecord>;
  tags: Map<string, Tag>;
  displayed: Map<string, Record<SectionType, WeekRow[]>>;
  ready: boolean;
  onDay: (date: string) => void;
}

const PREVIEW_LIMIT = 3;

export function MonthGrid({ month, today, dates, records, tags, displayed, ready, onDay }: Props) {
  return <div className={styles.month} aria-busy={!ready}>
    {WEEKDAYS.map(weekday => <div className={styles.weekday} data-weekday="" key={weekday}>{weekday}</div>)}
    {dates.map((date, index) => {
      const record = records.get(date);
      const groups = displayed.get(date)!;
      const items = [...groups.event, ...groups.checklist, ...groups.memo]
        .filter(row => row.motion !== 'leave');
      const extra = items.length - PREVIEW_LIMIT;
      return <button type="button" key={date} className={styles.cell} data-outside={!date.startsWith(month) || undefined}
        data-calendar-row={index % WEEKDAYS.length === 0 ? date : undefined}
        onClick={() => onDay(date)} aria-label={date + ' 하루 보기'} aria-describedby={date}>
        <span className={styles.heading}>
          {date.endsWith('-01') && <strong className={styles.monthName}>{Number(date.slice(5, 7))}월</strong>}
          <time dateTime={date} aria-current={date === today ? 'date' : undefined}>{Number(date.slice(-2))}</time>
          <span className={styles.status}>{record?.statuses?.join(' ')}</span>
          {record?.note?.trim() && <NotebookPen className="planner-icon" aria-label="에세이" />}
        </span>
        <span id={date} className={styles.items}>
          {items.slice(0, PREVIEW_LIMIT).map(({ block }) => {
            const tag = tags.get(block.tags[0]);
            return <span key={block.id} className={styles.item} data-type={block.type} data-checked={block.checked || undefined}
              style={{ ...(tag && tagStyle(tag.color)), backgroundColor: eventColor(block.color) }}>
              {block.text || tag?.name || SECTION_LABELS[block.type]}
            </span>;
          })}
          {extra > 0 && <span className={styles.more}>+{extra}개</span>}
        </span>
      </button>;
    })}
  </div>;
}
