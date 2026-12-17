import { useEffect, useRef, useState } from 'react';
import { afterWrites, BUCKET_DATE, databaseUrl, db, MAX_DEPTH, writeInOrder, type Block, type SectionType, type Tag } from '../db/database';
import { writeNewTags, writeTaggedBlock } from '../db/tag-storage';
import { afterGroup, isChild } from '../utils/checklist';
import type { CopiedBlock } from '../utils/block-clipboard';

const ORDER_STEP = 1;
const HISTORY_LIMIT = 100;

interface Snapshot {
  ids: string[];
  blocks: Block[];
}

interface ChangeBatch {
  ids: Set<string>;
  operations: Array<() => Promise<unknown>>;
}

async function snapshot(ids: string[]): Promise<Snapshot> {
  const blocks = await db.blocks.bulkGet(ids);
  return { ids, blocks: blocks.filter(block => block !== undefined) };
}

async function restoreSnapshot(step: Snapshot) {
  return db.transaction('rw', db.blocks, db.tags, async () => {
    const inverse = await snapshot(step.ids);
    const tagIds = [...new Set(step.blocks.flatMap(block => block.tags))];
    const tags = await db.tags.bulkGet(tagIds);
    const valid = new Set(tags.flatMap(tag => tag ? [tag.id] : []));
    const current = new Map(inverse.blocks.map(block => [block.id, block]));
    const blocks = step.blocks.map(block => {
      const restored = { ...block, tags: block.tags.filter(id => valid.has(id)) };
      const latest = current.get(block.id);
      // 접기 자체는 실행 취소 대상이 아니므로 남아 있는 상위의 표시 상태를 유지한다.
      if (latest?.type === 'checklist' && block.type === 'checklist' && !isChild(latest) && !isChild(block)) {
        if (latest.collapsed) restored.collapsed = true;
        else delete restored.collapsed;
      }
      return restored;
    });
    const restored = new Set(blocks.map(block => block.id));
    await db.blocks.bulkDelete(step.ids.filter(id => !restored.has(id)));
    await db.blocks.bulkPut(blocks);
    return { inverse, blocks };
  });
}

export type Motion = 'enter' | 'leave';
export interface WeekRow {
  block: Block;
  motion?: Motion;
}

export interface InsertionPoint {
  id: string;
  side: 'before' | 'after';
}

function insertRow(rows: WeekRow[], draft: Block, anchor?: InsertionPoint): WeekRow[] {
  const peers = rows.filter(({ block }) => block.date === draft.date && block.type === draft.type);
  const anchorIndex = anchor ? peers.findIndex(({ block }) => block.id === anchor.id) : -1;
  const index = anchorIndex < 0 ? peers.length : anchorIndex + Number(anchor?.side === 'after');
  const live = (row: WeekRow) => row.motion !== 'leave';
  const previous = peers.slice(0, index).reverse().find(live)?.block;
  const next = peers.slice(index).find(live)?.block;
  const order = previous && next
    ? previous.order + (next.order - previous.order) / 2
    : next ? next.order - ORDER_STEP : (previous?.order ?? 0) + ORDER_STEP;
  const added: WeekRow = { block: { ...draft, order }, motion: 'enter' };
  return [...rows, added].sort((a, b) => a.block.order - b.block.order);
}

export function useWeekBlocks(firstDate: string, lastDate: string) {
  const [rows, setRows] = useState<WeekRow[] | null>(null);
  const [error, setError] = useState('');
  const drafts = useRef(new Set<string>());
  const writes = useRef(0);
  const history = useRef<{ undo: Snapshot[]; redo: Snapshot[] }>({ undo: [], redo: [] });
  const pending = useRef<ChangeBatch | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    let latest = 0;
    async function refresh() {
      const request = ++latest;
      try {
        const revision = writes.current;
        const blocks = await afterWrites(() => db.blocks.where('date').between(firstDate, lastDate, true, true)
          .or('date').equals(BUCKET_DATE).sortBy('order'));
        if (!active || request !== latest) return;
        if (revision !== writes.current) { void refresh(); return; }
        setRows(current => {
          const entering = new Set(current?.filter(row => row.motion === 'enter').map(row => row.block.id));
          const stored = new Set(blocks.map(block => block.id));
          const transient = current?.filter(({ block, motion }) => !stored.has(block.id)
            && (block.date === BUCKET_DATE || (block.date >= firstDate && block.date <= lastDate))
            && (drafts.current.has(block.id) || motion === 'leave')) ?? [];
          return [...blocks.map((block): WeekRow => entering.has(block.id) ? { block, motion: 'enter' } : { block }), ...transient]
            .sort((a, b) => a.block.order - b.block.order);
        });
      } catch {
        if (active) setError('선택한 기간의 블록을 불러올 수 없습니다.');
      }
    }
    const subscription = databaseUrl ? db.cloud.events.syncComplete.subscribe(refresh) : undefined;
    void refresh();
    return () => { active = false; subscription?.unsubscribe(); };
  }, [firstDate, lastDate, reload]);

  function writeFailed() {
    setError('로컬 저장소에 변경 사항을 기록하지 못했습니다.');
    setReload(value => value + 1);
  }

  function record(ids: string[], write: () => Promise<unknown>) {
    // 한 번의 삭제·붙여넣기가 여러 블록이나 구역에 걸쳐도 한 단계로 되돌린다.
    if (pending.current) {
      for (const id of ids) pending.current.ids.add(id);
      pending.current.operations.push(write);
      return;
    }
    const batch: ChangeBatch = { ids: new Set(ids), operations: [write] };
    pending.current = batch;
    queueMicrotask(() => { pending.current = null; });
    writes.current++;
    void writeInOrder(async () => {
      const before = await db.transaction('rw', db.blocks, db.tags, db.settings, async () => {
        const previous = await snapshot([...batch.ids]);
        for (const operation of batch.operations) await operation();
        return previous;
      });
      const { undo, redo } = history.current;
      undo.push(before);
      if (undo.length > HISTORY_LIMIT) undo.shift();
      redo.length = 0;
    }).catch(writeFailed);
  }

  function restore(direction: 'undo' | 'redo') {
    writes.current++;
    return writeInOrder(async () => {
      const source = history.current[direction];
      const step = source.at(-1);
      if (!step) return;
      const { inverse, blocks } = await restoreSnapshot(step);
      source.pop();
      history.current[direction === 'undo' ? 'redo' : 'undo'].push(inverse);
      const affected = new Set(step.ids);
      setRows(current => {
        if (!current) return current;
        const others = current.filter(row => !affected.has(row.block.id));
        return [...others, ...blocks.map(block => ({ block }))].sort((a, b) => a.block.order - b.block.order);
      });
      return blocks;
    }).catch(writeFailed);
  }

  function insert(date: string, type: SectionType, tags: string[], anchor?: InsertionPoint, depth?: number) {
    const draft: Block = { id: crypto.randomUUID(), date, order: 0, type, text: '', tags: [...tags] };
    if (depth) draft.depth = depth;
    drafts.current.add(draft.id);
    setRows(current => current && insertRow(current, draft, anchor));
    return draft;
  }

  function save(block: Block, updated: Block, created: Tag[]) {
    const isNew = drafts.current.delete(block.id);
    if (!isNew && updated.text === block.text
      && updated.start === block.start && updated.end === block.end && updated.tags === block.tags
      && updated.icon === block.icon && updated.color === block.color) return;
    setRows(current => current?.map(row => row.block.id === block.id ? { ...row, block: updated } : row) ?? null);
    record([block.id], () => writeTaggedBlock(updated, created, isNew ? undefined : block));
  }

  function saveSettings(block: Block, updated: Block, created: Tag[]) {
    if (drafts.current.has(block.id) && !updated.text.trim() && !updated.start) {
      setRows(current => current?.map(row => row.block.id === block.id ? { ...row, block: updated } : row) ?? null);
      if (created.length) void writeInOrder(() => writeNewTags(created)).catch(writeFailed);
      return;
    }
    save(block, updated, created);
  }

  function detachTag(id: string, blockId: string) {
    setRows(current => current?.map(row => {
      const block = row.block;
      if (block.id !== blockId || !block.tags.includes(id)) return row;
      return { ...row, block: { ...block, tags: block.tags.filter(tag => tag !== id) } };
    }) ?? null);
    if (!drafts.current.has(blockId)) {
      record([blockId], () => db.blocks.where('id').equals(blockId).modify(block => {
        block.tags = block.tags.filter(tag => tag !== id);
      }));
    }
  }

  function forgetTag(id: string) {
    setRows(current => current?.map(row => row.block.tags.includes(id)
      ? { ...row, block: { ...row.block, tags: row.block.tags.filter(tag => tag !== id) } } : row) ?? null);
  }

  function updateBlock(block: Block, changes: Partial<Block>, track = true) {
    setRows(current => current?.map(row => row.block.id === block.id ? { ...row, block: { ...row.block, ...changes } } : row) ?? null);
    if (drafts.current.has(block.id)) return;
    const write = () => db.blocks.update(block.id, changes);
    if (track) record([block.id], write);
    else {
      writes.current++;
      void writeInOrder(write).catch(writeFailed);
    }
  }

  function setCollapsed(block: Block, collapsed: boolean) {
    updateBlock(block, { collapsed: collapsed || undefined }, false);
  }

  function setDepth(block: Block, child: boolean) {
    updateBlock(block, { depth: child ? MAX_DEPTH : undefined, collapsed: undefined });
  }

  function move(blocks: Block[], date: string, type: SectionType, start: number, step: number, keepChild: boolean) {
    const changes = new Map<string, Partial<Block>>();
    blocks.forEach((block, index) => {
      const patch: Partial<Block> = { date, order: start + step * (index + 1) };
      const child = type === 'checklist' && (index > 0 || keepChild);
      if (type !== block.type) {
        patch.type = type;
        if (type !== 'timeline') Object.assign(patch, { start: undefined, end: undefined });
      }
      if (type !== 'checklist' || child !== isChild(block)) {
        patch.depth = child ? MAX_DEPTH : undefined;
        patch.collapsed = undefined;
      }
      changes.set(block.id, patch);
    });
    setRows(current => current?.map(row => {
      const patch = changes.get(row.block.id);
      return patch ? { ...row, block: { ...row.block, ...patch } } : row;
    }).sort((a, b) => a.block.order - b.block.order) ?? null);
    const updates = Array.from(changes, ([key, changes]) => ({ key, changes }));
    record([...changes.keys()], () => db.blocks.bulkUpdate(updates));
  }

  function paste(date: string, type: SectionType, items: CopiedBlock[], afterId?: string): Block[] {
    const peers = (rows ?? []).filter(row => row.motion !== 'leave' && row.block.type === type && row.block.date === date)
      .map(row => row.block).sort((a, b) => a.order - b.order);
    const index = peers.findIndex(block => block.id === afterId);
    let position = index < 0 ? peers.length : index + 1;
    if (type === 'checklist' && !isChild(items[0])) position = afterGroup(peers, position);
    const previous = peers[position - 1];
    const next = peers[position];
    const start = previous?.order ?? (next ? next.order - ORDER_STEP : 0);
    const step = next ? (next.order - start) / (items.length + 1) : ORDER_STEP;
    const blocks = items.map((item, i) => ({
      ...item, tags: [...item.tags], id: crypto.randomUUID(), date, type, order: start + step * (i + 1),
    }));
    if (!previous && isChild(blocks[0])) delete blocks[0].depth;
    if (previous?.collapsed && isChild(blocks[0])) setCollapsed(previous, false);
    const additions: WeekRow[] = blocks.map(block => ({ block, motion: 'enter' }));
    setRows(current => current && [...current, ...additions].sort((a, b) => a.block.order - b.block.order));
    record(blocks.map(block => block.id), () => db.blocks.bulkPut(blocks));
    return blocks;
  }

  function toggleChecked(block: Block) {
    updateBlock(block, { checked: !block.checked });
  }

  function remove(blocks: Block[], shownIds: Set<string>) {
    const ids = new Set(blocks.map(block => block.id));
    const stored = [...ids].filter(id => !drafts.current.delete(id));
    if (stored.length) record(stored, () => db.blocks.bulkDelete(stored));
    // 접기나 필터로 숨겨진 행은 종료 애니메이션 이벤트가 오지 않는다.
    setRows(current => current?.flatMap<WeekRow>(row => {
      if (!ids.has(row.block.id)) return [row];
      return shownIds.has(row.block.id) ? [{ ...row, motion: 'leave' }] : [];
    }) ?? null);
  }

  function finishMotion(id: string, motion: Motion) {
    setRows(current => {
      if (!current) return current;
      if (motion === 'leave') return current.filter(row => row.block.id !== id || row.motion !== motion);
      return current.map(row => row.block.id === id && row.motion === motion ? { block: row.block } : row);
    });
  }

  return { rows, drafts, error, insert, move, paste, save, saveSettings, detachTag, forgetTag, toggleChecked,
    setCollapsed, setDepth, remove, finishMotion, restore };
}
