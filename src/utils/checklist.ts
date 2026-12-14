import { MAX_DEPTH, type Block } from '../db/database';

export function isChild(block: Pick<Block, 'type' | 'depth'>) {
  return block.type === 'checklist' && block.depth === MAX_DEPTH;
}

// 필터와 접기가 바뀌어도 부모가 바뀌지 않도록 전체 목록의 순서로 관계를 정한다.
export function checklistTree(blocks: Block[]) {
  const parents = new Map<string, Block>();
  const children = new Map<string, Block[]>();
  const latest = new Map<string, Block>();
  for (const block of blocks) {
    if (block.type !== 'checklist') continue;
    if (!isChild(block)) {
      latest.set(block.date, block);
      continue;
    }
    const parent = latest.get(block.date);
    if (!parent) continue;
    parents.set(block.id, parent);
    const group = children.get(parent.id) ?? [];
    group.push(block);
    children.set(parent.id, group);
  }
  return { parents, children };
}

export function afterGroup(peers: Block[], index: number) {
  while (index < peers.length && isChild(peers[index])) index++;
  return index;
}

// 편집 중 들여쓰기를 바꿔도 입력 노드가 교체되지 않도록 묶음별로 그리드 위치만 정한다.
export function checklistCells(blocks: Block[], columns: number, parents: Map<string, Block>) {
  const cells = new Map<string, { gridRow: number; gridColumn: number }>();
  let gridColumn = 0;
  let firstRow = 1;
  let lastRow = 0;
  let gridRow = 1;
  for (const block of blocks) {
    const parent = parents.get(block.id);
    if (parent && cells.has(parent.id)) {
      gridRow++;
    } else {
      if (gridColumn === columns) {
        gridColumn = 0;
        firstRow = lastRow + 1;
      }
      gridColumn++;
      gridRow = firstRow;
    }
    cells.set(block.id, { gridRow, gridColumn });
    lastRow = Math.max(lastRow, gridRow);
  }
  return cells;
}
