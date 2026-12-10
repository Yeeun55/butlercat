import { add, remove } from 'dexie';
import { db, personalKey, writeInOrder, type Habit } from './database';
import { TAG_COLORS } from '../utils/tags';

export const MAX_STATUSES = 2;
export const MAX_HABITS = 3;

export function readDays(dates: string[]) {
  return db.days.bulkGet(dates.map(personalKey));
}

export function writeStatuses(date: string, statuses: string[]) {
  return writeInOrder(() => db.days.upsert(personalKey(date), { date, statuses: statuses.slice(0, MAX_STATUSES) }));
}

export function writeNote(date: string, note: string) {
  return writeInOrder(() => db.days.upsert(personalKey(date), { date, note: note.trim() ? note : '' }));
}

export function toggleHabit(date: string, habitId: string) {
  return writeInOrder(() => db.transaction('rw', db.days, db.habits, async () => {
    if (!await db.habits.get(habitId)) return;
    const id = personalKey(date);
    const record = await db.days.get(id);
    const habits = record?.habits?.includes(habitId) ? remove([habitId]) : add([habitId]);
    await db.days.upsert(id, { date, habits });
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
    const affected = await db.days.filter(record => Boolean(record.habits?.includes(id))).primaryKeys();
    await db.days.where(':id').anyOf(affected).modify({ habits: remove([id]) });
  }));
}
