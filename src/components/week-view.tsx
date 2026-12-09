import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CalendarRange, ChevronLeft, ChevronRight, Eye, PencilLine, RotateCcw, Settings } from 'lucide-react';
import { EssayPanel } from './essay-panel';
import { useBetweenInsert } from '../hooks/use-between-insert';
import { WeekBoard } from './week-board';
import { AppSettings } from './app-settings';
import { addDays, dateFromKey, DAYS_PER_WEEK, localDateKey, startOfWeek } from '../utils/week';
import { usesNativeKeys } from '../utils/block-focus';
import { useHabits } from '../hooks/use-days';
import { useTags } from '../hooks/use-tags';
import { useFont } from '../hooks/use-font';
import { useFontSize } from '../hooks/use-font-size';
import { useTimelineView } from '../hooks/use-timeline-view';
import { useTagDots } from '../hooks/use-tag-dots';
import { useReadOnly } from '../hooks/use-read-only';
import { useColumnWidths } from '../hooks/use-column-widths';
import styles from './week-view.module.css';

const MODE_TOAST_DURATION = 900;

export function WeekView() {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()));
  const [day, setDay] = useState<string | null>(null);
  const [essayDate, setEssayDate] = useState<string | null>(null);
  const closeEssay = useCallback(() => setEssayDate(null), []);
  const [between, onBetween] = useBetweenInsert();
  const [modeToast, setModeToast] = useState<{ readOnly: boolean; count: number } | null>(null);
  const ToastIcon = modeToast?.readOnly ? Eye : PencilLine;
  useEffect(() => {
    if (!modeToast) return;
    const timer = window.setTimeout(() => setModeToast(null), MODE_TOAST_DURATION);
    return () => window.clearTimeout(timer);
  }, [modeToast]);
  const habits = useHabits();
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

  function changeMode(next: boolean) {
    void setReadOnly(next);
    setModeToast(old => ({ readOnly: next, count: (old?.count ?? 0) + 1 }));
  }
  function openDay(key: string | null) {
    if (key) { closeEssay(); setMonday(startOfWeek(dateFromKey(key))); }
    setDay(key);
  }

  function move(direction: number) {
    if (day) openDay(localDateKey(addDays(dateFromKey(day), direction)));
    else setMonday(current => addDays(current, direction * DAYS_PER_WEEK));
  }

  useEffect(() => {
    function handleTab(event: KeyboardEvent) {
      if (event.key !== 'Tab' || event.defaultPrevented || usesNativeKeys(event) || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      changeMode(!readOnly);
    }
    window.addEventListener('keydown', handleTab);
    return () => window.removeEventListener('keydown', handleTab);
  });

  const prev = day ? '이전 날' : '이전 주';
  const next = day ? '다음 날' : '다음 주';

  return (
    <main className={styles.page} aria-label="주간 할 일">
      <WeekBoard key={localDateKey(monday)} monday={monday} day={day} essayDate={essayDate} onEssay={date => setEssayDate(old => old === date ? null : date)} onDay={openDay} habits={habits} catalog={catalog} columns={columns}
        calendar={view === 1} readOnly={readOnly} selected={selected} setSelected={setSelected} navigation={<>
        <button type="button" aria-label={prev} title={prev} onClick={() => move(-1)}>
          <ChevronLeft className="planner-icon" />
        </button>
        <button type="button" aria-label="오늘" title="오늘" onClick={() => day ? openDay(localDateKey(new Date())) : setMonday(startOfWeek(new Date()))}>
          <CalendarCheck className="planner-icon" />
        </button>
        <button type="button" aria-label={next} title={next} onClick={() => move(1)}>
          <ChevronRight className="planner-icon" />
        </button>
        {day && <button type="button" aria-label="주 보기" title="주 보기" onClick={() => openDay(null)}><CalendarRange className="planner-icon" /></button>}
      </>} actions={<>
        {!day && columns.widths && <button className={styles.resetButton} title="요일 너비 되돌리기" aria-label="요일 너비 되돌리기"
          onClick={columns.reset}><RotateCcw className="planner-icon" /></button>}
        <button className={styles.modeButton} aria-pressed={readOnly} title={readOnly ? '수정 모드로 전환 (Tab)' : '조회 모드로 전환 (Tab)'}
          onClick={() => changeMode(!readOnly)}><ModeIcon className="planner-icon" /></button>
        <button className={styles.settingsButton} title="설정" aria-label="설정"
          onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><Settings className="planner-icon" /></button>
      </>} />
      {essayDate && !day && <EssayPanel date={essayDate} readOnly={readOnly} onDate={setEssayDate} onClose={closeEssay} />}
      {modeToast && <div key={modeToast.count} className={styles.modeToast} role="status"><ToastIcon className="planner-icon" />
        {modeToast.readOnly ? '보기 모드' : '수정 모드'}</div>}
      {anchor && <AppSettings between={between} onBetween={onBetween} habits={habits} anchor={anchor} font={font} size={size} view={view} dots={dots}
        onFont={setFont} onSize={setSize} onView={setView} onDots={setDots} onClose={() => setAnchor(null)} />}
    </main>
  );
}
