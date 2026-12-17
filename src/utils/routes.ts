import { useSyncExternalStore } from 'react';
import { dateFromKey, localDateKey, PLANNER_VIEWS, type PlannerView } from './week';

export type PlannerRoute = { view: PlannerView; date: string; target?: string };
export type WorkspaceRoute = PlannerRoute | { view: 'notes'; id?: string };

function subscribe(listener: () => void) {
  function change() {
    // Browser Back can unmount a contenteditable without firing blur.
    const editor = document.activeElement;
    if (editor instanceof HTMLElement && editor.dataset.mode === 'edit') editor.blur();
    listener();
  }
  window.addEventListener('hashchange', change);
  window.addEventListener('planner-scroll', listener);
  return () => {
    window.removeEventListener('hashchange', change);
    window.removeEventListener('planner-scroll', listener);
  };
}

// 스크롤 중에는 방문 기록을 쌓거나 편집기의 포커스를 옮기지 않는다.
export function replacePlannerDate(href: string) {
  history.replaceState(history.state, '', href);
  window.dispatchEvent(new Event('planner-scroll'));
}

export function useWorkspaceRoute(): WorkspaceRoute {
  const hash = useSyncExternalStore(subscribe, () => location.hash);
  const [view, key, target] = hash.slice(1).split('/');
  if (view === 'notes') return { view, id: key || undefined };
  const today = localDateKey(new Date());
  const date = /^\d{4}-\d{2}-\d{2}$/.test(key ?? '') && localDateKey(dateFromKey(key)) === key ? key : today;
  if (Object.hasOwn(PLANNER_VIEWS, view)) return { view: view as PlannerView, date, target };
  return { view: 'week', date: today };
}

export function plannerHref(view: PlannerView, date: string, target?: string) {
  return '#' + view + '/' + date + (target ? '/' + target : '');
}

const BUCKET_TARGET_PREFIX = 'bucket-';

/** 버킷 항목으로 가는 주소. 이번 주 화면에서 버킷을 열고 해당 항목을 표시한다. */
export function bucketHref(id: string) {
  return plannerHref('week', localDateKey(new Date()), BUCKET_TARGET_PREFIX + id);
}

export function bucketTargetId(target?: string) {
  return target?.startsWith(BUCKET_TARGET_PREFIX) ? target.slice(BUCKET_TARGET_PREFIX.length) : undefined;
}

export function noteHref(id?: string) {
  return id ? '#notes/' + id : '#notes';
}
