import type { TAG_COLORS } from '../utils/tags';
import Dexie, { type Table } from 'dexie';
import dexieCloud from 'dexie-cloud-addon';

export const databaseUrl: string | undefined = import.meta.env.VITE_DEXIE_CLOUD_URL;

export const SECTION_TYPES = ['event', 'checklist', 'timeline', 'memo'] as const;

export type SectionType = typeof SECTION_TYPES[number];

// 날짜가 정해지지 않은 할 일은 date를 비워 버킷에 둔다. 주간 조회는 날짜 범위로 읽어서 섞이지 않는다.
export const BUCKET_DATE = '';
export const BUCKET_SECTION: SectionType = 'checklist';
export const MAX_DEPTH = 1;

export interface Block {
  id: string;
  date: string;
  order: number;
  type: SectionType;
  text: string;
  tags: string[];
  checked?: boolean;
  depth?: number;
  collapsed?: boolean;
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
  id: string;
  date: string;
  statuses?: string[];
  habits?: string[];
  note?: string;
}

export interface Habit {
  id: string;
  emoji: string;
  name: string;
  color: typeof TAG_COLORS[number];
  order: number;
}

export interface NotebookPage {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
  pinned: boolean;
  trashed: boolean;
}

class ButlercatDatabase extends Dexie {
  declare notes: Table<NotebookPage, string>;
  declare days: Table<DayRecord, string>;
  declare habits: Table<Habit, string>;
  declare blocks: Table<Block, string>;
  declare tags: Table<Tag, string>;
  declare settings: Table<{ key: string; value: number }, string>;

  constructor() {
    super(databaseUrl ? 'butlercat-cloud' : 'butlercat-dev', { addons: databaseUrl ? [dexieCloud] : [] });
    this.version(1).stores({
      blocks: 'id, date, [date+order]',
      tags: 'id, name',
      days: 'id, date',
      habits: 'id, order',
      settings: 'key',
    });
    this.version(2).stores({ notes: 'id, updatedAt' });
    if (databaseUrl) this.cloud.configure({
      databaseUrl,
      requireAuth: true,
      customLoginGui: true,
      unsyncedTables: ['settings'],
    });
  }
}

export const db = new ButlercatDatabase();

// Dates and tag names can be identical across private user accounts.
export function personalKey(value: string) {
  return databaseUrl ? JSON.stringify([db.cloud.currentUserId, value]) : value;
}

let pendingWrites: Promise<unknown> = Promise.resolve();
let outstandingWrites = 0;
function protectWrite(event: BeforeUnloadEvent) {
  event.preventDefault();
  event.returnValue = '';
}

// 편집 종료와 태그 해제가 같은 클릭에서 일어나도 화면에서 반영한 순서대로 기록한다.
export function writeInOrder<T>(operation: () => Promise<T>): Promise<T> {
  if (outstandingWrites++ === 0) window.addEventListener('beforeunload', protectWrite);
  const result = pendingWrites.then(operation).finally(() => {
    if (--outstandingWrites === 0) window.removeEventListener('beforeunload', protectWrite);
  });
  pendingWrites = result.catch(() => undefined);
  return result;
}

export function afterWrites<T>(read: () => Promise<T>): Promise<T> {
  return pendingWrites.then(read);
}
