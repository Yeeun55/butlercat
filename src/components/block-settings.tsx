import { useState } from 'react';
import { Ban, Plus, Trash2 } from 'lucide-react';
import type { Block, Tag } from '../db/database';
import { rangeProblem, SECTION_LABELS } from '../utils/block-content';
import { eventColor, EVENT_COLORS, EVENT_ICONS } from '../utils/event-options';
import { MAX_TAGS, TAG_LIMIT_MESSAGE, tagStyle } from '../utils/tags';
import { SettingsDialog } from './settings-dialog';
import { TagLabel } from './tag-label';
import { TimeRange } from './time-range';
import styles from './block-settings.module.css';
import tagStyles from './tags.module.css';

export interface SettingsTarget {
  block: Block;
  names: string[];
  x: number;
  y: number;
}

const CLOCK_WIDTH = 5;
const TAG_NAME = /^[\p{L}\p{M}\p{N}_-]+$/u;

interface Props {
  target: SettingsTarget;
  tags: Tag[];
  onClose: () => void;
  onDelete: () => void;
  onApply: (block: Block, names: string[]) => void;
}

export function BlockSettings({ target, tags, onClose, onDelete, onApply }: Props) {
  const [block, setBlock] = useState(target.block);
  const [names, setNames] = useState(target.names);
  const [times, setTimes] = useState({ start: target.block.start ?? '', end: target.block.end ?? '' });
  const [timeError, setTimeError] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const name = query.trim().replace(/^#/, '').normalize('NFC');
  const tagNames = [...new Set([...names, ...tags.map(tag => tag.name)])];
  const suggestions = tagNames.filter(item => item.includes(name));
  function warn(message: string) {
    setError(message);
    setAttempt(n => n + 1);
  }
  function addName() {
    if (!TAG_NAME.test(name)) return warn('태그 이름은 글자, 숫자, 밑줄, 붙임표로 입력해 주세요.');
    if (!tags.some(tag => tag.name === name) && tags.length >= MAX_TAGS) return warn(TAG_LIMIT_MESSAGE);
    apply(block, [...new Set([...names, name])]);
    setQuery('');
    setAdding(false);
    setError('');
  }
  function apply(nextBlock: Block, nextNames = names) {
    setBlock(nextBlock);
    setNames(nextNames);
    onApply(nextBlock, nextNames);
  }

  function changeTime(start: string, end: string) {
    setTimes({ start, end });
    const problem = rangeProblem(start, end);
    if (problem) {
      const complete = [start, end].every(value => /^\d{1,2}:\d{2}$/.test(value));
      setTimeError(complete ? problem : '');
      return;
    }
    setTimeError('');
    const from = start ? start.padStart(CLOCK_WIDTH, '0') : undefined;
    const to = end ? end.padStart(CLOCK_WIDTH, '0') : undefined;
    if (from !== block.start || to !== block.end) apply({ ...block, start: from, end: to });
  }

  return (
    <SettingsDialog label={SECTION_LABELS[block.type] + ' 설정'} x={target.x} y={target.y} onClose={onClose}>
      {block.type === 'event' && <>
        <fieldset><legend>아이콘</legend><div className={styles.options}>
          <button type="button" className={styles.tool} data-tooltip="아이콘 없음" aria-label="아이콘 없음"
            aria-pressed={!block.icon} onClick={() => apply({ ...block, icon: undefined })}><Ban className="planner-icon" /></button>
          {EVENT_ICONS.map(({ id, name: label, Icon }) => <button type="button" key={id} className={styles.tool}
            aria-label={label + ' 아이콘'} data-tooltip={label} aria-pressed={block.icon === id}
            onClick={() => apply({ ...block, icon: id })}><Icon className="planner-icon" /></button>)}
        </div></fieldset>
        <fieldset><legend>배경색</legend><div className={styles.options}>
          <button type="button" className={styles.tool} aria-label="자동 배경색" data-tooltip="자동 배경색" aria-pressed={!block.color}
            onClick={() => apply({ ...block, color: undefined })}><Ban className="planner-icon" /></button>
          {EVENT_COLORS.map(({name: label,value}) => <button key={value} type="button" className={styles.tool}
            data-tooltip={label} aria-label={label + ' 배경색'} aria-pressed={eventColor(block.color) === value}
            onClick={() => apply({ ...block, color: value })}><span className={styles.swatch} style={{background: value}} /></button>)}
        </div></fieldset>
      </>}
      {block.type === 'timeline' && <>
        <label className={styles.textField}>내용<input aria-label="타임라인 내용" value={block.text}
          onChange={event => apply({ ...block, text: event.target.value })} /></label>
        <TimeRange start={times.start} end={times.end} invalid={Boolean(timeError)}
          onChange={changeTime} onValidate={() => setTimeError(rangeProblem(times.start, times.end))} />
        {timeError && <div role="alert" className={styles.error}>{timeError}</div>}
      </>}
      <fieldset><legend>태그</legend>
        <div className={styles.tagList}>{suggestions.map(item => {
          const tag = tags.find(t => t.name === item);
          return <button key={item} type="button" className={tagStyles.chip} style={tag ? tagStyle(tag.color) : undefined}
            aria-pressed={names.includes(item)} onClick={() => {
              apply(block, names.includes(item) ? names.filter(n => n !== item) : [...names, item]);
              setQuery(''); setAdding(false);
            }}><TagLabel tag={tag ?? { name: item }} /></button>;
        })}
        {adding ? <input autoFocus className={styles.tagInput} aria-label="태그 이름" value={query}
          onChange={e => { setQuery(e.target.value); setError(''); }} onBlur={() => { if (!query.trim()) setAdding(false); }}
          onKeyDown={e => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'Enter' && name) { e.preventDefault(); addName(); }
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setQuery(''); setError(''); setAdding(false); }
          }} /> : <button className={tagStyles.chip} aria-label="태그 추가" data-tooltip="태그 추가" onClick={() => setAdding(true)}>
            <Plus className="planner-icon" /></button>}</div>
      </fieldset>
      {error && <div key={attempt} role="alert" className={styles.error}>{error}</div>}
      {confirming ? <div className={styles.confirm}>이 블록을 삭제할까요?
        <div><button onClick={() => setConfirming(false)}>취소</button><button className={styles.danger} onClick={onDelete}>삭제</button></div>
      </div> : <button className={styles.deleteBlock} onClick={() => setConfirming(true)}><Trash2 size={14} />블록 삭제</button>}
    </SettingsDialog>
  );
}
