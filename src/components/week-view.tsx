import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CalendarRange, ChevronLeft, ChevronRight, Eye, PencilLine, RotateCcw, Settings } from 'lucide-react';
import { EssayPanel } from './essay-panel';
import { useBetweenInsert } from '../hooks/use-between-insert';
import { WeekBoard } from './week-board';
import { AppSettings } from './app-settings';
import { addDays, dateFromKey, localDateKey, startOfWeek } from '../utils/week';
import { plannerHref, type PlannerRoute } from '../utils/routes';
import { useHabits } from '../hooks/use-days';
import { useTags } from '../hooks/use-tags';
import { useTimelineView } from '../hooks/use-timeline-view';
import { useTagDots } from '../hooks/use-tag-dots';
import { useReadOnly } from '../hooks/use-read-only';
import { useColumnWidths } from '../hooks/use-column-widths';
import { useToday } from '../hooks/use-today';
import styles from './week-view.module.css';

interface Props {
  route: PlannerRoute;
  onSearch: () => void;
  font: number;
  size: number;
  onFont: (value: number) => void;
  onSize: (value: number) => void;
}

export function WeekView({ route, onSearch, font, size, onFont, onSize }: Props) {
  const day = route.view === 'day' ? route.date : null;
  const current = dateFromKey(route.date);
  const monday = startOfWeek(current);
  const weekKey = localDateKey(monday);
  const today = useToday();
  const [essayDate, setEssayDate] = useState<string | null>(null);
  const closeEssay = useCallback(() => setEssayDate(null), []);
  const [between, onBetween] = useBetweenInsert();
  const habits = useHabits();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const catalog = useTags();
  const [view, setView] = useTimelineView();
  const [dots, setDots] = useTagDots();
  const [readOnly, setReadOnly] = useReadOnly();
  const columns = useColumnWidths();
  const ModeIcon = readOnly ? Eye : PencilLine;
  useEffect(() => { setEssayDate(null); }, [route.date, route.view]);
  useEffect(() => { if (route.target) setSelected([]); }, [route.target, route.date]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.altKey && event.code === 'KeyQ' && !event.ctrlKey && !event.metaKey && !event.shiftKey
        && !event.isComposing && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        void setReadOnly(!readOnly);
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [readOnly, setReadOnly]);

  function openDay(date: string | null) {
    location.hash = plannerHref(date ? 'day' : 'week', date ?? weekKey);
  }
  function move(direction: number) {
    location.hash = plannerHref(route.view, localDateKey(addDays(day ? current : monday, direction * (day ? 1 : 7))));
  }

  const prev = day ? '이전 날' : '이전 주';
  const next = day ? '다음 날' : '다음 주';
  return (
    <main className={styles.page} aria-label="주간 할 일">
      <h1 className="sr-only">{day ? day + ' 하루 보기' : weekKey + ' 주간 플래너'}</h1>
      <WeekBoard key={weekKey} monday={monday} day={day} jumpTo={route.target} essayDate={essayDate}
        onEssay={date => setEssayDate(old => old === date ? null : date)} onDay={openDay} habits={habits} catalog={catalog} columns={columns}
        calendar={view === 1} readOnly={readOnly} selected={selected} setSelected={setSelected} navigation={<>
        <button type="button" aria-label={prev} data-tooltip={prev} onClick={() => move(-1)}><ChevronLeft className="planner-icon" /></button>
        <button type="button" aria-label="오늘" data-tooltip="오늘" onClick={() => { location.hash = plannerHref(route.view, today); }}>
          <CalendarCheck className="planner-icon" /></button>
        <button type="button" aria-label={next} data-tooltip={next} onClick={() => move(1)}><ChevronRight className="planner-icon" /></button>
        {day && <button type="button" aria-label="주 보기" data-tooltip="주 보기" onClick={() => openDay(null)}><CalendarRange className="planner-icon" /></button>}
      </>} actions={<>
        {!day && columns.widths && <button className={styles.resetButton} data-tooltip="요일 너비 되돌리기" aria-label="요일 너비 되돌리기"
          onClick={columns.reset}><RotateCcw className="planner-icon" /></button>}
        <button className={styles.modeButton} aria-pressed={readOnly} aria-label="읽기 모드" data-tooltip={(readOnly ? '수정 모드' : '조회 모드') + '로 전환 (Alt+Q)'}
          onClick={() => setReadOnly(!readOnly)}><ModeIcon className="planner-icon" /></button>
        <button className={styles.settingsButton} data-tooltip="설정" aria-label="설정"
          onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><Settings className="planner-icon" /></button>
      </>} />
      {essayDate && !day && <EssayPanel date={essayDate} readOnly={readOnly} onDate={setEssayDate} onClose={closeEssay} />}
      {anchor && <AppSettings between={between} onBetween={onBetween} habits={habits} anchor={anchor} font={font} size={size} view={view} dots={dots}
        route={route} onSearch={() => { setAnchor(null); onSearch(); }}
        readOnly={readOnly} onFont={onFont} onSize={onSize} onView={setView} onDots={setDots} onClose={() => setAnchor(null)} />}
    </main>
  );
}
