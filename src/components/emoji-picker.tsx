import { useState } from 'react';
import { SettingsDialog } from './settings-dialog';
import styles from './day-header.module.css';

export const EMOJI_PRESETS = [
  '🩸', '😊', '🙂', '😐', '😢', '😡', '😴', '🤒',
  '💊', '☕', '🍺', '🍰', '🏃', '💪', '🧘', '📚',
  '💼', '✈️', '🎉', '❤️', '⭐', '🔥', '🌧️', '☀️',
];

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });

interface Props {
  label: string;
  x: number;
  y: number;
  current?: string;
  onPick: (emoji: string) => void;
  onRemove?: () => void;
  onClose: () => void;
}

export function EmojiPicker({ label, x, y, current, onPick, onRemove, onClose }: Props) {
  const [input, setInput] = useState('');
  const first = segmenter.segment(input.trim())[Symbol.iterator]().next().value?.segment;
  function pick(emoji: string) {
    onPick(emoji);
    onClose();
  }
  return <SettingsDialog label={label} x={x} y={y} onClose={onClose}>
    <div className={styles.presets}>{EMOJI_PRESETS.map(emoji => (
      <button type="button" key={emoji} aria-pressed={current === emoji} onClick={() => pick(emoji)}>{emoji}</button>
    ))}</div>
    <form className={styles.custom} onSubmit={event => { event.preventDefault(); if (first) pick(first); }}>
      <input aria-label="직접 입력" placeholder="직접 입력 (Win + .)" value={input} onChange={e => setInput(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault(); }} />
      <button type="submit" disabled={!first}>확인</button>
    </form>
    {onRemove && <button className={styles.remove} type="button" onClick={() => { onRemove(); onClose(); }}>지우기</button>}
  </SettingsDialog>;
}
