import { useSyncExternalStore } from 'react';
import { dateFromKey, localDateKey } from './week';

export type PlannerRoute = { view: 'day' | 'week'; date: string; target?: string };
export type WorkspaceRoute = PlannerRoute | { view: 'notes'; id?: string };

function subscribe(listener: () => void) {
  function change() {
    // Browser Back can unmount a contenteditable without firing blur.
    const editor = document.activeElement;
    if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
    listener();
  }
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
}

export function useWorkspaceRoute(): WorkspaceRoute {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const [view, key, target] = hash.slice(1).split('/');
  if (view === 'notes') return { view, id: key || undefined };
  const today = localDateKey(new Date());
  const date = /^\d{4}-\d{2}-\d{2}$/.test(key ?? '') && localDateKey(dateFromKey(key)) === key ? key : today;
  if (view === 'day' || view === 'week') return { view, date, target };
  return { view: matchMedia('(max-width: 760px)').matches ? 'day' : 'week', date: today };
}

export function plannerHref(view: 'day' | 'week', date: string, target?: string) {
  return '#' + view + '/' + date + (target ? '/' + target : '');
}

export function noteHref(id?: string) {
  return id ? '#notes/' + id : '#notes';
}
