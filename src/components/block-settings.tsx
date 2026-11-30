import { useLayoutEffect, useRef, useState } from 'react';
import { Ban, Plus } from 'lucide-react';
import type { Block, Tag } from '../db/database';
import { rangeProblem, SECTION_LABELS } from '../utils/block-content';
import { EVENT_COLORS, EVENT_ICONS } from '../utils/event-options';
import { tagStyle } from '../utils/tags';
import { TimeRange } from './time-range';
import styles from './block-settings.module.css';
import tagStyles from './tags.module.css';

export interface SettingsTarget {
  block: Block;
  names: string[];
  x: number;
  y: number;
}

const VIEWPORT_GAP = 8;
const CLOCK_WIDTH = 5;
const TAG_NAME = /^[\p{L}\p{M}\p{N}_-]+$/u;

interface Props {
  target: SettingsTarget;
  tags: Tag[];
  onClose: () => void;
  onApply: (block: Block, names: string[]) => void;
}

export function BlockSettings({ target, tags, onClose, onApply }: Props) {
  const [block, setBlock] = useState(target.block);
  const [names, setNames] = useState(target.names);
  const [times, setTimes] = useState({ start: target.block.start ?? '', end: target.block.end ?? '' });
  const [timeError, setTimeError] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const panel = useRef<HTMLDialogElement>(null);
  const name = query.trim().replace(/^#/, '').normalize('NFC');
  const tagNames = [...new Set([...names, ...tags.map(tag => tag.name)])];
  const suggestions = tagNames.filter(item => item.includes(name));
  useLayoutEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    function place() {
      const bounds = dialog.getBoundingClientRect();
      dialog.style.left = Math.max(VIEWPORT_GAP, Math.min(target.x, window.innerWidth - bounds.width - VIEWPORT_GAP)) + 'px';
      dialog.style.top = Math.max(VIEWPORT_GAP, Math.min(target.y, window.innerHeight - bounds.height - VIEWPORT_GAP)) + 'px';
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    window.addEventListener('resize', place);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      dialog.close();
    };
  }, [target.x, target.y]);

  function warn(message: string) {
    setError(message);
    setAttempt(n => n + 1);
  }
  function addName() {
    if (!TAG_NAME.test(name)) return warn('태그 이름은 글자, 숫자, 밑줄, 붙임표로 입력해 주세요.');
    apply(block, [...new Set([...names, name])]);
    setQuery('');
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
    <dialog ref={panel} className={styles.panel} aria-label={SECTION_LABELS[block.type] + ' 설정'}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onPointerDown={e => {
        const r = e.currentTarget.getBoundingClientRect();
        if (e.target === e.currentTarget && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) onClose();
      }}>
      <div className={styles.fields}>
        {block.type === 'event' && <>
          <fieldset><legend>Icon</legend><div className={styles.options}>
            <button type="button" className={styles.tool} title="아이콘 없음" aria-label="아이콘 없음"
              aria-pressed={!block.icon} onClick={() => apply({ ...block, icon: undefined })}><Ban className="planner-icon" /></button>
            {EVENT_ICONS.map(({ id, name: label, Icon }) => <button type="button" key={id} className={styles.tool}
              aria-label={label + ' 아이콘'} title={label} aria-pressed={block.icon === id}
              onClick={() => apply({ ...block, icon: id })}><Icon className="planner-icon" /></button>)}
          </div></fieldset>
          <fieldset><legend>Background Color</legend><div className={styles.options}>
            <button type="button" className={styles.tool} aria-label="자동 배경색" title="자동 배경색" aria-pressed={!block.color}
              onClick={() => apply({ ...block, color: undefined })}><Ban className="planner-icon" /></button>
            {EVENT_COLORS.map(({name: label,value}) => <button key={value} type="button" className={styles.tool}
              title={label} aria-label={label + ' 배경색'} aria-pressed={block.color === value}
              onClick={() => apply({ ...block, color: value })}><span className={styles.swatch} style={{background: value}} /></button>)}
          </div></fieldset>
        </>}
        {block.type === 'timeline' && <>
          <TimeRange start={times.start} end={times.end} invalid={Boolean(timeError)}
            onChange={changeTime} onValidate={() => setTimeError(rangeProblem(times.start, times.end))} />
          {timeError && <div role="alert" className={styles.error}>{timeError}</div>}
        </>}
        <fieldset><legend>Tag</legend>
          <div className={styles.addTag}><input aria-label="태그 이름" placeholder="태그 찾기 또는 추가"
            value={query} onChange={e => { setQuery(e.target.value); setError(''); }}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && name) { e.preventDefault(); addName(); }
            }} /><button type="button" className={styles.tool} aria-label="태그 추가" title="태그 추가"
              disabled={!name} onClick={addName}><Plus className="planner-icon" /></button></div>
          {suggestions.length > 0 && <div className={styles.tagList}>{suggestions.map(item => {
            const tag = tags.find(t => t.name === item);
            return <button key={item} type="button" className={tagStyles.chip} style={tag ? tagStyle(tag.color) : undefined}
              aria-pressed={names.includes(item)} title={item + (names.includes(item) ? ' 태그 떼기' : ' 태그 추가')} onClick={() => {
                apply(block, names.includes(item) ? names.filter(n => n !== item) : [...names, item]);
                setQuery('');
              }}><span>{item}</span></button>;
          })}</div>}
        </fieldset>
        {error && <div key={attempt} role="alert" className={styles.error}>{error}</div>}
      </div>
    </dialog>
  );
}
