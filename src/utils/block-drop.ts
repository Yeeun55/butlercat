import type { SectionType } from '../db/database';

export interface DropTarget { date: string; beforeId: string | null }

export function findDropTarget(event: PointerEvent, type: SectionType): DropTarget | null {
  const group = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-drop-date]');
  if (!group || group.dataset.section !== type) return null;
  const rows = [...group.querySelectorAll<HTMLElement>(':scope > [data-row-id]:not([inert])')];
  const column = rows.filter(row => {
    const box = row.getBoundingClientRect();
    return box.left <= event.clientX && event.clientX <= box.right;
  });
  const candidates = column.length ? column : rows;
  const before = candidates.find(row => {
    const box = row.getBoundingClientRect();
    return event.clientY < box.top + box.height / 2;
  });
  const last = candidates.at(-1);
  const next = before ?? (last && rows[rows.indexOf(last) + 1]);
  return { date: group.dataset.dropDate!, beforeId: next?.dataset.rowId ?? null };
}
