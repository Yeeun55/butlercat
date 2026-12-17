import { useEffect, useState } from 'react';
import { NotebookPen, Plus } from './icons';
import type { DayRecord, Habit } from '../db/database';
import { MAX_STATUSES, toggleHabit, writeStatuses } from '../db/day-storage';
import { tagStyle } from '../utils/tags';
import { EmojiPicker } from './emoji-picker';
import styles from './day-header.module.css';

interface Props {
  date: string;
  weekday: string;
  today: string;
  record?: DayRecord;
  habits: Habit[];
  readOnly: boolean;
  large: boolean;
  returnLabel: string;
  onEssay?: () => void;
  essayOpen?: boolean;
  onOpen: () => void;
}

export function DayHeader({ date, weekday, today, record, habits, readOnly, large, returnLabel, onOpen, onEssay, essayOpen }: Props) {
  const [picker, setPicker] = useState<{ index: number; x: number; y: number } | null>(null);
  useEffect(() => { if (readOnly) setPicker(null); }, [readOnly]);
  const statuses = record?.statuses ?? [];
  const title = large ? returnLabel : date + ' 하루 보기';
  function openPicker(index: number, button: HTMLButtonElement) {
    const rect = button.getBoundingClientRect();
    setPicker({ index, x: rect.left, y: rect.bottom + 4 });
  }
  return <header className={styles.header} data-day={large || undefined}>
    <div className={styles.titleRow}><h2 id={date} className={styles.weekday}><button className={styles.openDay}
      data-tooltip={title} aria-label={title} onClick={e => { if (e.detail < 2) onOpen(); }}>{weekday}</button></h2>
      {onEssay && <button className={styles.essay} data-tooltip="에세이" aria-label="에세이" aria-pressed={Boolean(essayOpen)}
        data-filled={Boolean(record?.note?.trim()) || undefined} onClick={onEssay}><NotebookPen className="planner-icon" /></button>}
    </div>
    <div className={styles.dateRow}>
      <time className={styles.date} dateTime={date} data-tooltip={title} onClick={e => { if (e.detail < 2) onOpen(); }}
        aria-current={date === today ? 'date' : undefined}>{date.replaceAll('-', '.')}</time>
      {statuses.map((emoji, i) => <button type="button" key={i} className={styles.status} disabled={readOnly}
        aria-label={'상태 ' + emoji} data-tooltip="상태 바꾸기" onClick={e => openPicker(i, e.currentTarget)}>{emoji}</button>)}
      {!readOnly && statuses.length < MAX_STATUSES && <button type="button" className={styles.addStatus} data-tooltip="상태 추가"
        aria-label="상태 추가" onClick={e => openPicker(statuses.length, e.currentTarget)}><Plus className="planner-icon" /></button>}
    </div>
    <div className={styles.habits}>{habits.map(habit => {
      const done = record?.habits?.includes(habit.id) ?? false;
      const name = habit.name || '이름 없는 습관';
      return <button type="button" key={habit.id} role="checkbox" disabled={readOnly} aria-checked={done} data-tooltip={name} aria-label={name}
        style={tagStyle(habit.color)} onClick={() => toggleHabit(date, habit.id)}>{done ? habit.emoji : ''}</button>;
    })}</div>
    {picker && !readOnly && <EmojiPicker label="날짜 상태" x={picker.x} y={picker.y} current={statuses[picker.index]}
      onPick={emoji => { const next = [...statuses]; next[Math.min(picker.index, next.length)] = emoji; void writeStatuses(date, next); }}
      onRemove={picker.index < statuses.length ? () => writeStatuses(date, statuses.filter((_, i) => i !== picker.index)) : undefined}
      onClose={() => setPicker(null)} />}
  </header>;
}
