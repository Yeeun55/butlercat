import { BUCKET_DATE, type Block, type SectionType } from '../db/database';

export interface DropTarget { date: string; section: SectionType; beforeId: string | null }

export function findDropTarget(event: PointerEvent, block: Block): DropTarget | null {
  const group = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('[data-drop-date]');
  if (!group) return null;
  const date = group.dataset.dropDate!;
  const section = group.dataset.section as SectionType;
  // 버킷을 오가는 블록만 다른 종류의 칸에 놓을 수 있다.
  if (section !== block.type && block.date !== BUCKET_DATE && date !== BUCKET_DATE) return null;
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
  return { date, section, beforeId: next?.dataset.rowId ?? null };
}
