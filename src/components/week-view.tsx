import { useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { WeekBoard } from './week-board';
import { addDays, DAYS_PER_WEEK, localDateKey, startOfWeek } from '../utils/week';
import { useTags } from '../hooks/use-tags';
import styles from './week-view.module.css';


export function WeekView() {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));

  const catalog = useTags();
  return (
    <main className={styles.page} aria-label="주간 할 일">
      <WeekBoard key={localDateKey(monday)} monday={monday} catalog={catalog} navigation={<>
        <button type="button" aria-label="이전 주" title="이전 주"
          onClick={() => setMonday(current => addDays(current, -DAYS_PER_WEEK))}>
          <ChevronLeft className="planner-icon" aria-hidden="true" />
        </button>
        <button type="button" aria-label="오늘" title="오늘"
          onClick={() => setMonday(startOfWeek(new Date()))}>
          <CalendarCheck className="planner-icon" aria-hidden="true" />
        </button>
        <button type="button" aria-label="다음 주" title="다음 주"
          onClick={() => setMonday(current => addDays(current, DAYS_PER_WEEK))}>
          <ChevronRight className="planner-icon" aria-hidden="true" />
        </button>
      </>} />
    </main>
  );
}
