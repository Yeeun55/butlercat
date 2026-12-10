import { Plus, CalendarDays, SquareCheck, Clock, StickyNote } from 'lucide-react';
import type { SectionType } from '../db/database';
import { SECTION_LABELS } from '../utils/block-content';
import styles from './week-view.module.css';

const ICONS = { event: CalendarDays, checklist: SquareCheck, timeline: Clock, memo: StickyNote };

interface Props {
  date: string;
  section: SectionType;
  empty?: boolean;
  before?: string;
  selected?: boolean;
  disabled?: boolean;
  onInsert: () => void;
}

export function InsertButton({ date, section, empty, before, selected, disabled, onInsert }: Props) {
  const Icon = before ? Plus : ICONS[section];
  const label = SECTION_LABELS[section] + ' 추가';
  return (
    <div className={styles.slot} data-bottom={before ? undefined : ''}
      data-empty={empty ? '' : undefined} data-selected={selected ? '' : undefined}>
      <button type="button" className={styles.add} tabIndex={before || disabled ? -1 : 0} disabled={disabled}
        data-add-date={before ? undefined : date} data-before={before} data-add-section={before ? undefined : section}
        aria-label={before ? `이 위치에 ${label}` : `${date} ${label}`} title={label}
        onMouseDown={event => event.preventDefault()}
        onClick={() => {
          const editor = document.activeElement;
          if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
          onInsert();
        }}>
        <span className={styles.addFace} aria-hidden="true">
          <Icon className="planner-icon" />
          {!before && <><span>{SECTION_LABELS[section]}</span><Plus className={styles.addGlyph} size={13}/></>}
        </span>
      </button>
    </div>
  );
}
