import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db, writeInOrder } from '../db/database';

export const DEFAULT_HOUR_HEIGHT = 32;
export const MIN_HOUR_HEIGHT = 6;
export const MAX_HOUR_HEIGHT = 240;

const SETTING_KEY = 'calendar-hour-height';

export function clampHourHeight(value: number) {
  if (!Number.isFinite(value)) return DEFAULT_HOUR_HEIGHT;
  return Math.max(MIN_HOUR_HEIGHT, Math.min(MAX_HOUR_HEIGHT, Math.round(value)));
}

export function useCalendarHourHeight() {
  const [saved, setSaved] = useState(DEFAULT_HOUR_HEIGHT);
  const [draft, setDraft] = useState<number | null>(null);

  useEffect(() => {
    const subscription = liveQuery(() => db.settings.get(SETTING_KEY)).subscribe(row => {
      setSaved(clampHourHeight(row?.value ?? DEFAULT_HOUR_HEIGHT));
    });
    return () => subscription.unsubscribe();
  }, []);

  function preview(next: number) {
    const value = clampHourHeight(next);
    setDraft(value === saved ? null : value);
  }

  function save(next: number) {
    const value = clampHourHeight(next);
    setSaved(value);
    setDraft(null);
    return writeInOrder(() => db.settings.put({ key: SETTING_KEY, value }));
  }

  return { hourHeight: draft ?? saved, preview, save };
}
