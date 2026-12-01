import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { db, writeInOrder } from '../db/database';

export function useNumberSetting(key: string, fallback: number) {
  const [value, setValue] = useState(fallback);
  useEffect(() => {
    const subscription = liveQuery(() => db.settings.get(key)).subscribe(row => setValue(row?.value ?? fallback));
    return () => subscription.unsubscribe();
  }, [key, fallback]);

  function save(next: number) {
    return writeInOrder(() => db.settings.put({ key, value: next }));
  }
  return [value, save] as const;
}
