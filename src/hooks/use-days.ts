import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import type { DayRecord, Habit } from '../db/database';
import { readDays, readHabits } from '../db/day-storage';

export function useDays(dates: string[]) {
  const keys = dates.join('|');
  const [days, setDays] = useState(new Map<string, DayRecord>());
  useEffect(() => {
    const subscription = liveQuery(() => readDays(keys.split('|'))).subscribe(rows => {
      setDays(new Map(rows.flatMap(row => row ? [[row.date, row] as const] : [])));
    });
    return () => subscription.unsubscribe();
  }, [keys]);
  return days;
}

export function useHabits() {
  const [habits, setHabits] = useState<Habit[]>([]);
  useEffect(() => {
    const subscription = liveQuery(readHabits).subscribe(setHabits);
    return () => subscription.unsubscribe();
  }, []);
  return habits;
}
