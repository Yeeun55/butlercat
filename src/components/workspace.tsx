import { useEffect, useLayoutEffect, useState } from 'react';
import { CalendarDays, Cloud, CloudCheck, CloudOff, LogOut, RefreshCw, NotebookText, Search } from 'lucide-react';
import type { SyncState } from 'dexie-cloud-addon';
import { afterWrites, db } from '../db/database';
import { noteHref, plannerHref, useWorkspaceRoute } from '../utils/routes';
import { useFont } from '../hooks/use-font';
import { useFontSize } from '../hooks/use-font-size';
import { WeekView } from './week-view';
import { Brand } from './brand';
import { Notebook } from './notebook';
import { SettingsDialog } from './settings-dialog';
import { RecordSearch } from './record-search';
import styles from './workspace.module.css';

function SyncIndicator() {
  const [state, setState] = useState<SyncState | undefined>(db.cloud?.syncState.value);
  useEffect(() => {
    const subscription = db.cloud?.syncState.subscribe(setState);
    return () => subscription?.unsubscribe();
  }, []);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const offline = state?.status === 'offline' || state?.phase === 'offline';
  const failed = state?.status === 'error' || state?.phase === 'error';
  const complete = state?.phase === 'in-sync';
  const label = !state ? '이 기기에 저장' : failed ? '동기화 오류' : offline ? '오프라인' : complete ? '동기화됨' : '동기화 중';
  const Icon = failed || offline ? CloudOff : complete ? CloudCheck : Cloud;
  if (!state) return <span className={styles.sync} role="status" aria-label={label} title={label}><Icon size={16} /><span>{label}</span></span>;
  async function run(action: 'sync' | 'logout') {
    setBusy(true); setError('');
    try {
      if (action === 'sync') await afterWrites(() => db.cloud.sync({ purpose: 'pull', wait: true }));
      else {
        await afterWrites(() => db.cloud.logout());
        location.replace(location.pathname);
      }
    } catch { setError(action === 'sync' ? '동기화하지 못했어요. 연결을 확인하고 다시 시도해 주세요.' : '로그아웃을 완료하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return <>
    <button className={styles.sync} data-error={failed || undefined} aria-label={'계정 및 동기화 · ' + label} title={label}
      onClick={event => setAnchor(event.currentTarget.getBoundingClientRect())}><Icon size={16} /><span>{label}</span></button>
    {anchor && <SettingsDialog label="계정 및 동기화" x={anchor.right} y={anchor.bottom + 5} alignRight onClose={() => setAnchor(null)}>
      <strong className={styles.account}>{db.cloud.currentUser.value.email}</strong>
      <div role="status">{offline ? '오프라인이에요. 이 기기의 변경 내용은 연결되면 동기화돼요.' : label}</div>
      <button className="secondary-button" disabled={busy} onClick={() => run('sync')}><RefreshCw size={14}/>지금 동기화</button>
      <button className="text-button" disabled={busy} onClick={() => run('logout')}><LogOut size={14}/>로그아웃</button>
      {error && <p role="alert">{error}</p>}
    </SettingsDialog>}
  </>;
}

export function Workspace() {
  const route = useWorkspaceRoute();
  const [search, setSearch] = useState(false);
  const [lastPlanner, setLastPlanner] = useState('#planner');
  const [font, setFont] = useFont();
  const [size, setSize] = useFontSize();
  const notesOpen = route.view === 'notes';
  const planner = route.view === 'notes' ? lastPlanner : plannerHref(route.view, route.date);
  useEffect(() => { setLastPlanner(planner); }, [planner]);
  const routeKey = route.view === 'notes' ? noteHref(route.id) : plannerHref(route.view, route.date, route.target);
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [routeKey]);
  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
        && !event.isComposing && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        setSearch(true);
      }
    }
    window.addEventListener('keydown', keyDown);
    return () => window.removeEventListener('keydown', keyDown);
  }, []);
  return <>
    <header className={styles.top}>
      <div className={styles.bar}>
        <a className={styles.home} href="#planner" aria-label="버틀러캣 홈"><Brand /></a>
        <nav className={styles.nav} aria-label="작업 공간">
          <a href={planner} aria-current={!notesOpen ? 'page' : undefined}><CalendarDays size={16} />플래너</a>
          <a href={noteHref()} aria-current={notesOpen ? 'page' : undefined}><NotebookText size={16} />메모장</a>
        </nav>
        <div className={styles.tools}>
          <button type="button" className={styles.search} onClick={() => setSearch(true)} aria-label="전체 기록 검색">
            <Search size={16} /><span>검색</span><kbd>{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'}</kbd>
          </button>
          <SyncIndicator />
        </div>
      </div>
    </header>
    {route.view === 'notes' ? <Notebook id={route.id} /> :
      <WeekView route={route} font={font} size={size} onFont={setFont} onSize={setSize} />}
    {search && <RecordSearch onClose={() => setSearch(false)} />}
  </>;
}
