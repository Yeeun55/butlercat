import type { TAG_COLORS } from '../utils/tags';
import Dexie, { type Table } from 'dexie';

export const SECTION_TYPES = ['event', 'checklist', 'timeline', 'memo'] as const;

export type SectionType = typeof SECTION_TYPES[number];

export interface Block {
  id: string;
  date: string;
  order: number;
  type: SectionType;
  text: string;
  tags: string[];
  checked?: boolean;
  start?: string;
  end?: string;
  color?: string;
  icon?: string;
}

export interface Tag {
  id: string;
  name: string;
  color: string;
  icon?: string;
}

export interface DayRecord {
  date: string;
  statuses: string[];
  habits: string[];
  note?: string;
}

export interface Habit {
  id: string;
  emoji: string;
  name: string;
  color: typeof TAG_COLORS[number];
  order: number;
}

const DAY_SCHEMA_VERSION = 3;
const BASE_SCHEMA_VERSION = 1;
const TAG_COLOR_SCHEMA_VERSION = 2;

class ButlercatDatabase extends Dexie {
  declare days: Table<DayRecord, string>;
  declare habits: Table<Habit, string>;
  declare blocks: Table<Block, string>;
  declare tags: Table<Tag, string>;
  declare settings: Table<{ key: string; value: number }, string>;

  constructor() {
    super('butlercat');
    this.version(BASE_SCHEMA_VERSION).stores({
      blocks: 'id, date, [date+order]',
      tags: 'id, name',
    });
    this.version(TAG_COLOR_SCHEMA_VERSION).stores({ settings: 'key' });
    this.version(DAY_SCHEMA_VERSION).stores({ days: 'date', habits: 'id, order' });
  }
}

export const db = new ButlercatDatabase();

let pendingWrites: Promise<unknown> = Promise.resolve();

// 편집 종료와 태그 해제가 같은 클릭에서 일어나도 화면에서 반영한 순서대로 기록한다.
export function writeInOrder<T>(operation: () => Promise<T>): Promise<T> {
  const result = pendingWrites.then(operation);
  pendingWrites = result.catch(() => undefined);
  return result;
}

export function afterWrites<T>(read: () => Promise<T>): Promise<T> {
  return pendingWrites.then(read);
}
