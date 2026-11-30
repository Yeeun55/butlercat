import { useEffect, useState } from 'react';
import { addDays, localDateKey } from '../utils/week';

export function useToday(): string {
  const [today, setToday] = useState(() => localDateKey(new Date()));

  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      const now = new Date();
      setToday(localDateKey(now));
      const midnight = addDays(now, 1);
      midnight.setHours(0, 0, 0, 0);
      timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  return today;
}
