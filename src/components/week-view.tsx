import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Eye, RotateCcw, Settings } from 'lucide-react';
import { EssayPanel } from './essay-panel';
import { NewNoteButton } from './notebook';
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

const monthDay = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric' });
const fullDay = new Intl.DateTimeFormat('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' });
const shortWeekday = new Intl.DateTimeFormat('ko-KR', { weekday: 'short' });

interface Props {
  route: PlannerRoute;
  font: number;
  size: number;
  onFont: (value: number) => void;
  onSize: (value: number) => void;
}

export function WeekView({ route, font, size, onFont, onSize }: Props) {
  const day = route.view === 'day' ? route.date : null;
  const current = dateFromKey(route.date);
  const monday = startOfWeek(current);
  const sunday = addDays(monday, 6);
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
  useEffect(() => { setEssayDate(null); }, [route.date, route.view]);
  useEffect(() => { if (route.target) setSelected([]); }, [route.target, route.date]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.altKey && event.code === 'KeyR' && !event.ctrlKey && !event.metaKey && !event.shiftKey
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
  const endLabel = monday.getMonth() === sunday.getMonth() ? sunday.getDate() + '일' : monthDay.format(sunday);
  const title = day ? fullDay.format(current) : monthDay.format(monday) + ' – ' + endLabel;
  const dayChoice = day ?? (today >= weekKey && today <= localDateKey(sunday) ? today : weekKey);

  return (
    <main className={styles.page} aria-label="플래너">
      <div className={styles.pageHeading}>
        <div><div className="section-context"><CalendarDays size={15}/>{(day ? current : monday).getFullYear()}년 · {day ? '하루' : '주간'} 플래너</div>
          <h1>{title}</h1></div><NewNoteButton />
      </div>
      <WeekBoard key={weekKey} monday={monday} day={day} jumpTo={route.target} essayDate={essayDate}
        onEssay={date => setEssayDate(old => old === date ? null : date)} onDay={openDay} habits={habits} catalog={catalog} columns={columns}
        calendar={view === 1} readOnly={readOnly} selected={selected} setSelected={setSelected} navigation={<>
        <div className={styles.switcher} aria-label="플래너 보기" role="group">
          <button aria-pressed={!day} onClick={() => openDay(null)}>주간</button>
          <button aria-pressed={Boolean(day)} onClick={() => openDay(dayChoice)}>하루</button>
        </div>
        <div className={styles.dateNav}>
          <button type="button" aria-label={prev} title={prev} onClick={() => move(-1)}><ChevronLeft size={16}/></button>
          <button type="button" onClick={() => { location.hash = plannerHref(route.view, today); }}>오늘</button>
          <button type="button" aria-label={next} title={next} onClick={() => move(1)}><ChevronRight size={16}/></button>
        </div>
        <label className={styles.datePicker} title="날짜로 이동"><CalendarDays size={16} aria-hidden="true" />
          <input type="date" value={route.date} aria-label="날짜로 이동" onChange={e => {
            if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) location.hash = plannerHref(route.view, e.target.value);
          }} /></label>
      </>} actions={<>
        {!day && columns.widths && <button className={styles.resetButton} title="요일 너비 되돌리기" aria-label="요일 너비 되돌리기"
          onClick={columns.reset}><RotateCcw className="planner-icon" /></button>}
        <button className={styles.modeButton} aria-pressed={readOnly} aria-label="읽기 모드" title="읽기 모드 (Alt+R)"
          onClick={() => setReadOnly(!readOnly)}><Eye className="planner-icon"/><span>읽기 모드</span></button>
        <button className={styles.settingsButton} title="설정" aria-label="설정"
          onClick={e => setAnchor(e.currentTarget.getBoundingClientRect())}><Settings className="planner-icon" /></button>
      </>} dayNavigation={day && <nav className={styles.dayStrip} aria-label="이번 주 날짜">
        {Array.from({ length: 7 }, (_, i) => {
          const date = addDays(monday, i);
          const key = localDateKey(date);
          return <a href={plannerHref('day', key)} key={key} aria-current={key === day ? 'page' : undefined}
            title={fullDay.format(date)} data-today={key === today || undefined}>
            <span>{shortWeekday.format(date)}</span><b>{date.getDate()}</b></a>;
        })}
      </nav>} />
      {essayDate && !day && <EssayPanel date={essayDate} readOnly={readOnly} onDate={setEssayDate} onClose={closeEssay} />}
      {anchor && <AppSettings between={between} onBetween={onBetween} habits={habits} anchor={anchor} font={font} size={size} view={view} dots={dots}
        readOnly={readOnly} onFont={onFont} onSize={onSize} onView={setView} onDots={setDots} onClose={() => setAnchor(null)} />}
    </main>
  );
}
