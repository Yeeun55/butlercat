import { createPortal } from 'react-dom';
import type { Tag } from '../db/database';
import type { MemoPreset } from '../utils/memo-presets';
import { tagStyle } from '../utils/tags';
import { TagLabel } from './tag-label';
import styles from './tag-suggest.module.css';

interface Props {
  options: (Tag | MemoPreset)[];
  index: number;
  x: number;
  y: number;
  onPick: (item: Tag | MemoPreset) => void;
}

export function TagSuggest({ options, index, x, y, onPick }: Props) {
  const left = Math.max(8, Math.min(x, innerWidth - 180 - 8));
  const label = 'Icon' in options[0] ? '메모 프리셋 자동완성' : '태그 자동완성';
  return createPortal(
    <div className={styles.panel} role="listbox" aria-label={label} id="tag-suggest"
      style={{ top: y, left }} onMouseDown={event => event.preventDefault()}>
      {options.map((item, i) => (
        <button key={'id' in item ? item.id : item.name} id={`tag-option-${i}`} type="button" role="option" tabIndex={-1}
          className={styles.option} style={'color' in item ? tagStyle(item.color) : undefined} aria-selected={i === index}
          onClick={() => onPick(item)}>
          {'Icon' in item ? <><item.Icon className="planner-icon" aria-hidden="true" /><span>{item.name}</span></> : <>
            <span className={styles.dot} aria-hidden="true" />
            <TagLabel tag={item} />
          </>}
        </button>
      ))}
    </div>,
    document.body,
  );
}
