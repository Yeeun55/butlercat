import type { Tag } from '../db/database';
import { tagStyle } from '../utils/tags';
import styles from './tags.module.css';

interface Props {
  tags: Tag[];
  active: string[];
  onToggle: (id: string) => void;
}

export function TagFilters({ tags, active, onToggle }: Props) {
  if (!tags.length) return null;
  return (
    <div className={styles.filters} role="group" aria-label="태그 필터"
      onClickCapture={() => {
        const editor = document.activeElement;
        if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
      }}>
      {tags.map(tag => (
        <button key={tag.id} type="button" className={styles.chip} style={tagStyle(tag.color)}
          aria-pressed={active.includes(tag.id)} title={tag.name + ' 필터'}
          onClick={() => onToggle(tag.id)}>
          <span>{tag.name}</span>
        </button>
      ))}
    </div>
  );
}
