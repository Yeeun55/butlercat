import { createPortal } from 'react-dom';
import type { Tag } from '../db/database';
import { tagStyle } from '../utils/tags';
import { TagLabel } from './tag-label';
import styles from './tag-suggest.module.css';

interface Props {
  tags: Tag[];
  index: number;
  x: number;
  y: number;
  onPick: (tag: Tag) => void;
}

export function TagSuggest({ tags, index, x, y, onPick }: Props) {
  const left = Math.max(8, Math.min(x, innerWidth - 180 - 8));
  return createPortal(
    <div className={styles.panel} role="listbox" aria-label="태그 자동완성" id="tag-suggest"
      style={{ top: y, left }} onMouseDown={event => event.preventDefault()}>
      {tags.map((tag, i) => (
        <button key={tag.id} id={`tag-option-${i}`} type="button" role="option" tabIndex={-1}
          className={styles.option} style={tagStyle(tag.color)} aria-selected={i === index}
          onClick={() => onPick(tag)}>
          <span className={styles.dot} aria-hidden="true" />
          <TagLabel tag={tag} />
        </button>
      ))}
    </div>,
    document.body,
  );
}
