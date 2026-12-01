import { useEffect, useState } from 'react';
import { CalendarCheck, ChevronLeft, ChevronRight, Eye, PencilLine, RotateCcw, Settings } from 'lucide-react';
import { WeekBoard } from './week-board';
import { AppSettings } from './app-settings';
import { addDays, DAYS_PER_WEEK, localDateKey, startOfWeek } from '../utils/week';
import { useTags } from '../hooks/use-tags';
import { useFont } from '../hooks/use-font';
import { useFontSize } from '../hooks/use-font-size';
import { useTimelineView } from '../hooks/use-timeline-view';
import { useTagDots } from '../hooks/use-tag-dots';
import { useReadOnly } from '../hooks/use-read-only';
import { useColumnWidths } from '../hooks/use-column-widths';
import styles from './week-view.module.css';

export function WeekView() {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const catalog = useTags();
  const [font, setFont] = useFont();
  const [size, setSize] = useFontSize();
  const [view, setView] = useTimelineView();
  const [dots, setDots] = useTagDots();
  const [readOnly, setReadOnly] = useReadOnly();
  const columns = useColumnWidths();
  const ModeIcon = readOnly ? Eye : PencilLine;
  useEffect(() => { if (readOnly) setAnchor(null); }, [readOnly]);

  return (
    <main className={styles.page} aria-label="주간 할 일">
      <WeekBoard key={localDateKey(monday)} monday={monday} catalog={catalog} columns={columns}
        calendar={view === 1} readOnly={readOnly} selected={selected} setSelected={setSelected} navigation={<>
        <button type="button" aria-label="이전 주" title="이전 주" onClick={() => setMonday(current => addDays(current, -DAYS_PER_WEEK))}>
          <ChevronLeft className="planner-icon" />
        </button>
        <button type="button" aria-label="오늘" title="오늘" onClick={() => setMonday(startOfWeek(new Date()))}>
          <CalendarCheck className="planner-icon" />
        </button>
        <button type="button" aria-label="다음 주" title="다음 주" onClick={() => setMonday(current => addDays(current, DAYS_PER_WEEK))}>
          <ChevronRight className="planner-icon" />
        </button>
      </>} actions={<>
        {columns.widths && <button className={styles.resetButton} title="요일 너비 되돌리기" aria-label="요일 너비 되돌리기"
          onClick={columns.reset}><RotateCcw className="planner-icon" /></button>}
        <button className={styles.modeButton} aria-pressed={readOnly} title={readOnly ? '수정 모드로 전환' : '조회 모드로 전환'}
          onClick={() => setReadOnly(!readOnly)}><ModeIcon className="planner-icon" /></button>
        <button className={styles.settingsButton} title="설정" aria-label="설정"
          onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><Settings className="planner-icon" /></button>
      </>} />
      {anchor && <AppSettings anchor={anchor} font={font} size={size} view={view} dots={dots}
        onFont={setFont} onSize={setSize} onView={setView} onDots={setDots} onClose={() => setAnchor(null)} />}
    </main>
  );
}
