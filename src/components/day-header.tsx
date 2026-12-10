import { useEffect, useState } from 'react';
import { NotebookPen, SmilePlus } from 'lucide-react';
import type { DayRecord, Habit } from '../db/database';
import { MAX_STATUSES, toggleHabit, writeStatuses } from '../db/day-storage';
import { WEEKDAYS } from '../utils/week';
import { tagStyle } from '../utils/tags';
import { EmojiPicker } from './emoji-picker';
import styles from './day-header.module.css';

interface Props {
  date: string;
  weekday: typeof WEEKDAYS[number];
  today: string;
  record?: DayRecord;
  habits: Habit[];
  readOnly: boolean;
  large: boolean;
  onEssay?: () => void;
  essayOpen?: boolean;
  onOpen: () => void;
}

export function DayHeader({ date, weekday, today, record, habits, readOnly, large, onOpen, onEssay, essayOpen }: Props) {
  const [picker, setPicker] = useState<{ index: number; x: number; y: number } | null>(null);
  useEffect(() => { if (readOnly) setPicker(null); }, [readOnly]);
  const statuses = record?.statuses ?? [];
  const title = large ? '주간으로 돌아가기' : date + ' 하루 보기';
  const weekdayKo = ['월', '화', '수', '목', '금', '토', '일'][WEEKDAYS.indexOf(weekday)] + '요일';
  function openPicker(index: number, button: HTMLButtonElement) {
    const rect = button.getBoundingClientRect();
    setPicker({ index, x: rect.left, y: rect.bottom + 4 });
  }
  return <header className={styles.header} data-day={large || undefined}>
    <div className={styles.titleRow}><h2 id={date} className={styles.weekday}>
      <button type="button" title={title} aria-label={title} onClick={onOpen}>
        <time className={styles.date} dateTime={date} aria-current={date === today ? 'date' : undefined}>{date.slice(-2)}</time>
        <span>{weekdayKo}</span>
      </button></h2>
      {onEssay && <button className={styles.essay} title="에세이" aria-label="에세이" aria-pressed={Boolean(essayOpen)}
        data-filled={Boolean(record?.note?.trim()) || undefined} onClick={onEssay}><NotebookPen className="planner-icon" /></button>}
    </div>
    <div className={styles.dateRow}>
      {statuses.map((emoji, i) => <button type="button" key={i} className={styles.status} disabled={readOnly}
        aria-label={'상태 ' + emoji} title="상태 바꾸기" onClick={e => openPicker(i, e.currentTarget)}>{emoji}</button>)}
      {!readOnly && statuses.length < MAX_STATUSES && <button type="button" className={styles.addStatus} title="상태 추가"
        aria-label="상태 추가" onClick={e => openPicker(statuses.length, e.currentTarget)}><SmilePlus className="planner-icon" />{large && !statuses.length && <span>기분 기록</span>}</button>}
      <div className={styles.habits}>{habits.map(habit => {
      const done = record?.habits?.includes(habit.id) ?? false;
      const name = habit.name || '이름 없는 습관';
      return <button type="button" key={habit.id} role="checkbox" disabled={readOnly} aria-checked={done} title={name} aria-label={name}
        style={tagStyle(habit.color)} onClick={() => toggleHabit(date, habit.id)}>{habit.emoji}{large && habit.name && <span>{habit.name}</span>}</button>;
    })}</div></div>
    {picker && !readOnly && <EmojiPicker label="날짜 상태" x={picker.x} y={picker.y} current={statuses[picker.index]}
      onPick={emoji => { const next = [...statuses]; next[Math.min(picker.index, next.length)] = emoji; void writeStatuses(date, next); }}
      onRemove={picker.index < statuses.length ? () => writeStatuses(date, statuses.filter((_, i) => i !== picker.index)) : undefined}
      onClose={() => setPicker(null)} />}
  </header>;
}
