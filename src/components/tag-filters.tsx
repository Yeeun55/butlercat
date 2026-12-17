import { TagLabel } from './tag-label';
import type { Tag } from '../db/database';
import { tagStyle } from '../utils/tags';
import styles from './tags.module.css';

export const NO_TAG_FILTER = 'no-tag';

interface Props {
  showUntagged: boolean;
  onSettings?: (tag: Tag, x: number, y: number) => void;
  tags: Tag[];
  active: string[];
  onToggle: (id: string) => void;
}

export function TagFilters({ tags, active, onToggle, showUntagged, onSettings }: Props) {
  if (!tags.length && !showUntagged) return null;
  return (
    <div className={styles.filters} data-native-scroll="" role="group" aria-label="태그 필터"
      onClickCapture={() => {
        const editor = document.activeElement;
        if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
      }}>
      {showUntagged && <button data-tooltip="태그 없음 필터 (0)" className={styles.chip} aria-pressed={active.includes(NO_TAG_FILTER)}
        onClick={() => onToggle(NO_TAG_FILTER)}>태그 없음</button>}
      {tags.map((tag, index) => (
        <button key={tag.id} type="button" className={styles.chip} style={tagStyle(tag.color)}
          aria-pressed={active.includes(tag.id)} data-tooltip={tag.name + ' 필터 (' + (index + 1) + ')'}
          onContextMenu={event => {
            if (!onSettings) return;
            event.preventDefault();
            onSettings(tag, event.clientX, event.clientY);
          }} onClick={() => onToggle(tag.id)}>
          <TagLabel tag={tag} />
        </button>
      ))}
    </div>
  );
}
