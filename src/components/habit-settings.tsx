import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Habit } from '../db/database';
import { addHabit, deleteHabit, MAX_HABITS, writeHabit } from '../db/day-storage';
import { TAG_COLORS, tagStyle } from '../utils/tags';
import { EmojiPicker } from './emoji-picker';
import styles from './block-settings.module.css';

function HabitRow({ habit }: { habit: Habit }) {
  const [name, setName] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [confirming, setConfirming] = useState(false);
  function saveName() {
    if (name !== null && name !== habit.name) void writeHabit({ ...habit, name }, 'name');
    setName(null);
  }
  if (confirming) return <div className={styles.confirm}>
    '{habit.name}' 습관과 지금까지의 기록을 모두 지울까요?
    <div><button onClick={() => setConfirming(false)}>취소</button>
      <button className={styles.danger} onClick={() => deleteHabit(habit.id)}>삭제</button></div>
  </div>;
  return <div className={styles.habitRow}>
    <button className={styles.habitEmoji} aria-label="습관 이모지" data-tooltip="습관 이모지" style={tagStyle(habit.color)}
      onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}>{habit.emoji}</button>
    <input aria-label="습관 이름" placeholder="습관 이름" value={name ?? habit.name}
      onChange={e => setName(e.target.value)} onBlur={saveName} onKeyDown={e => {
        if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
      }} />
    <div className={styles.habitColors}>{TAG_COLORS.map(color => <button key={color} type="button"
      data-tooltip={color} aria-label={color} aria-pressed={habit.color === color} style={tagStyle(color)}
      onClick={() => writeHabit({ ...habit, color }, 'color')} />)}</div>
    <button className={styles.tool} aria-label="습관 삭제" data-tooltip="습관 삭제" onClick={() => setConfirming(true)}>
      <Trash2 className="planner-icon" /></button>
    {anchor && <EmojiPicker label="습관 이모지" x={anchor.left} y={anchor.bottom + 4} current={habit.emoji}
      onPick={emoji => writeHabit({ ...habit, emoji }, 'emoji')} onClose={() => setAnchor(null)} />}
  </div>;
}

export function HabitSettings({ habits }: { habits: Habit[] }) {
  return <div className={styles.habitList}>
    {habits.map(habit => <HabitRow key={habit.id} habit={habit} />)}
    {habits.length < MAX_HABITS && <button type="button" className={styles.addHabit} onClick={addHabit}>
      <Plus className="planner-icon" />습관 추가</button>}
  </div>;
}
