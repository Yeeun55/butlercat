import { db, writeInOrder, type DayRecord, type Habit } from './database';
import { TAG_COLORS } from '../utils/tags';

export const MAX_STATUSES = 2;
export const MAX_HABITS = 3;

async function getDay(date: string): Promise<DayRecord> {
  return await db.days.get(date) ?? { date, statuses: [], habits: [] };
}

async function putDay(record: DayRecord) {
  if (record.statuses.length || record.habits.length || record.note?.trim()) await db.days.put(record);
  else await db.days.delete(record.date);
}

export function readDays(dates: string[]) {
  return db.days.bulkGet(dates);
}

export function writeStatuses(date: string, statuses: string[]) {
  return writeInOrder(() => db.transaction('rw', db.days, async () => {
    const record = await getDay(date);
    await putDay({ ...record, statuses: statuses.slice(0, MAX_STATUSES) });
  }));
}

export function writeNote(date: string, note: string) {
  return writeInOrder(() => db.transaction('rw', db.days, async () => {
    const record = await getDay(date);
    if (note.trim()) record.note = note;
    else delete record.note;
    await putDay(record);
  }));
}

export function toggleHabit(date: string, habitId: string) {
  return writeInOrder(() => db.transaction('rw', db.days, db.habits, async () => {
    if (!await db.habits.get(habitId)) return;
    const record = await getDay(date);
    record.habits = record.habits.includes(habitId)
      ? record.habits.filter(id => id !== habitId) : [...record.habits, habitId];
    await putDay(record);
  }));
}

export function readHabits() {
  return db.habits.orderBy('order').toArray();
}

export function writeHabit(habit: Habit, field?: 'name' | 'emoji' | 'color') {
  return writeInOrder(() => db.transaction('rw', db.habits, async () => {
    if (field) {
      // 다른 탭이 고친 필드를 덮거나 삭제된 습관을 되살리지 않는다.
      await db.habits.update(habit.id, { [field]: habit[field] });
      return;
    }
    if ((await db.habits.get(habit.id)) || await db.habits.count() < MAX_HABITS) await db.habits.put(habit);
  }));
}

export function addHabit() {
  return writeInOrder(() => db.transaction('rw', db.habits, async () => {
    const habits = await readHabits();
    if (habits.length >= MAX_HABITS) return;
    const color = TAG_COLORS.find(value => habits.every(habit => habit.color !== value)) ?? TAG_COLORS[0];
    await db.habits.put({ id: 'habit-' + crypto.randomUUID(), emoji: '⭐', name: '', color, order: (habits.at(-1)?.order ?? 0) + 1 });
  }));
}

export function deleteHabit(id: string) {
  return writeInOrder(() => db.transaction('rw', db.habits, db.days, async () => {
    await db.habits.delete(id);
    const affected = await db.days.filter(record => record.habits.includes(id)).toArray();
    for (const record of affected) await putDay({ ...record, habits: record.habits.filter(value => value !== id) });
  }));
}
