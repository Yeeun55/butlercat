import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, CalendarRange, ChevronLeft, ChevronRight, Eye, Inbox, PencilLine, RotateCcw, Search, Settings } from 'lucide-react';
import { EssayPanel } from './essay-panel';
import { useBetweenInsert } from '../hooks/use-between-insert';
import { WeekBoard } from './week-board';
import { AppSettings } from './app-settings';
import { addDays, dateFromKey, localDateKey, startOfWeek } from '../utils/week';
import { bucketTargetId, plannerHref, type PlannerRoute } from '../utils/routes';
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
  const [bucketOpen, setBucketOpen] = useState(false);
  const closeEssay = useCallback(() => setEssayDate(null), []);
  const [between, onBetween] = useBetweenInsert();
  const habits = useHabits();
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const catalog = useTags();
  const [view, setView] = useTimelineView();
  const [dots, setDots] = useTagDots();
  const [readOnly, setReadOnly] = useReadOnly();
  const [modeToast, setModeToast] = useState<boolean | null>(null);
  const columns = useColumnWidths();
  const ModeIcon = readOnly ? Eye : PencilLine;
  const ToastIcon = modeToast ? Eye : PencilLine;
  const toggleMode = useCallback(() => {
    const next = !(modeToast ?? readOnly);
    setModeToast(next);
    void setReadOnly(next);
  }, [modeToast, readOnly, setReadOnly]);
  useEffect(() => { setEssayDate(null); }, [route.date, route.view]);
  useEffect(() => { if (route.target) setSelected([]); }, [route.target, route.date]);
  useEffect(() => {
    if (!bucketTargetId(route.target)) return;
    setEssayDate(null);
    setBucketOpen(true);
  }, [route.target]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.altKey && event.code === 'KeyQ' && !event.ctrlKey && !event.metaKey && !event.shiftKey
        && !event.isComposing && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        if (!event.repeat) toggleMode();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [toggleMode]);

  // 에세이와 버킷은 같은 오른쪽 자리를 쓰므로 하나만 연다.
  function toggleBucket() {
    if (bucketOpen) return closeBucket();
    setEssayDate(null);
    setBucketOpen(true);
  }

  function closeBucket() {
    setBucketOpen(false);
    // 같은 검색 결과를 다시 선택해도 주소가 바뀌어 버킷이 열리도록 한다.
    if (bucketTargetId(route.target)) location.replace(plannerHref(route.view, route.date));
  }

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
        onEssay={date => { closeBucket(); setEssayDate(old => old === date ? null : date); }}
        bucketOpen={bucketOpen} onBucketOpen={() => setBucketOpen(true)} onBucketClose={closeBucket}
        onDay={openDay} habits={habits} catalog={catalog} columns={columns}
        calendar={view === 1} readOnly={readOnly} selected={selected} setSelected={setSelected} navigation={<>
        <button type="button" aria-label={prev} data-tooltip={prev} onClick={() => move(-1)}><ChevronLeft className="planner-icon" /></button>
        <button type="button" aria-label="오늘" data-tooltip="오늘" onClick={() => { location.hash = plannerHref(route.view, today); }}>
          <CalendarCheck className="planner-icon" /></button>
        <button type="button" aria-label={next} data-tooltip={next} onClick={() => move(1)}><ChevronRight className="planner-icon" /></button>
        {day && <button type="button" aria-label="주 보기" data-tooltip="주 보기" onClick={() => openDay(null)}><CalendarRange className="planner-icon" /></button>}
      </>} actions={<>
        {!day && columns.widths && <button className={styles.resetButton} data-tooltip="요일 너비 되돌리기" aria-label="요일 너비 되돌리기"
          onClick={columns.reset}><RotateCcw className="planner-icon" /></button>}
        <button className={styles.modeButton} aria-pressed={readOnly} aria-label="읽기 모드" data-tooltip={(readOnly ? '편집 모드' : '조회 모드') + '로 전환 (Alt+Q)'}
          onClick={toggleMode}><ModeIcon className="planner-icon" /></button>
        <button type="button" className={styles.searchButton} aria-label="전체 기록 검색" onClick={onSearch}>
          <Search className="planner-icon" /></button>
        <button className={styles.bucketButton} aria-pressed={bucketOpen} aria-label="버킷" data-tooltip="버킷"
          onClick={toggleBucket}><Inbox className="planner-icon" /></button>
        <button className={styles.settingsButton} data-tooltip="설정" aria-label="설정"
          onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><Settings className="planner-icon" /></button>
      </>} />
      {modeToast !== null && <div key={String(modeToast)} role="status" className={styles.modeToast}
        onAnimationEnd={() => setModeToast(null)}>
        <ToastIcon className="planner-icon" aria-hidden="true" />
        {modeToast ? '조회 모드' : '편집 모드'}
      </div>}
      {essayDate && !day && <EssayPanel date={essayDate} readOnly={readOnly} onDate={setEssayDate} onClose={closeEssay} />}
      {anchor && <AppSettings between={between} onBetween={onBetween} habits={habits} anchor={anchor} font={font} size={size} view={view} dots={dots}
        route={route} onSearch={() => { setAnchor(null); onSearch(); }}
        readOnly={readOnly} onFont={onFont} onSize={onSize} onView={setView} onDots={setDots} onClose={() => setAnchor(null)} />}
    </main>
  );
}
