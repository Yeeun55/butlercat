import { addDays, dateFromKey, type PlannerView } from '../utils/week';

interface Stop {
  top: number;
  bottom: number;
}

// 한 달의 첫 주와 지난달의 마지막 주가 같은 행일 수 있다.
function stopsFor(node: HTMLElement, view: PlannerView): Stop[] {
  const rows = [...node.querySelectorAll<HTMLElement>('[data-calendar-row]')];
  const header = node.querySelector<HTMLElement>('[data-weekday]')?.offsetHeight ?? 0;
  const starts = rows.filter((row, index) => {
    if (view === 'two-weeks') return index % 2 === 0;
    if (view !== 'month') return true;
    return addDays(dateFromKey(row.dataset.calendarRow!), 6).getDate() <= 7;
  });
  return starts.map((row, index) => {
    const next = starts[index + 1];
    const top = row.offsetTop - header;
    let end = next?.offsetTop ?? node.scrollHeight;
    if (next && view === 'month' && !next.dataset.calendarRow!.endsWith('-01')) end += next.offsetHeight;
    // 긴 목록 안에서는 자유롭게 이동하고, 두 기간 사이에서만 경계에 맞춘다.
    return { top, bottom: Math.max(top, end - node.clientHeight) };
  });
}

function nearest(stops: Stop[], y: number) {
  const index = stops.findIndex((stop, i) => !stops[i + 1] || y < (stop.bottom + stops[i + 1].top) / 2);
  return Math.max(0, index);
}

function clamp(stop: Stop, y: number) {
  return Math.max(stop.top, Math.min(stop.bottom, y));
}

export function connectPeriodMotion(node: HTMLElement, view: PlannerView, onRest: () => void) {
  const toolbar = node.previousElementSibling as HTMLElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame = 0;
  let timer = 0;
  let lastWheel = -Infinity;
  let wheelDistance = 0;
  let locked = false;
  let touchTop: number | null = null;
  let editedSection: HTMLElement | null = null;

  function cancel() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    frame = 0;
    touchTop = null;
    editedSection = null;
  }

  function settle(target: number) {
    cancel();
    const start = node.scrollTop;
    const distance = target - start;
    if (Math.abs(distance) <= 1 || reduced.matches) {
      node.scrollTop = target;
      onRest();
      return;
    }
    const duration = Math.min(325, 155 + Math.abs(distance) * .23);
    const began = performance.now();
    function tick(now: number) {
      const progress = Math.min(1, Math.max(0, (now - began) / duration));
      node.scrollTop = target - distance * (1 - progress) ** 3;
      if (progress < 1) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        onRest();
      }
    }
    frame = requestAnimationFrame(tick);
  }

  // 스크롤바나 키보드로 이동할 때도 가장 가까운 기간에 맞춘다.
  function scroll() {
    if (frame || touchTop !== null) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const stops = stopsFor(node, view);
      if (!stops.length) return;
      const at = node.scrollTop;
      // 편집을 마친 긴 메모가 줄어들면 커서를 따라간 스크롤을 같은 날짜 안으로 되돌린다.
      const position = editedSection?.isConnected ? editedSection.offsetTop : at;
      editedSection = null;
      const target = clamp(stops[nearest(stops, position)], at);
      if (Math.abs(target - at) > 1 && !node.querySelector('[data-mode="edit"], .cm-focused')) settle(target);
      else onRest();
    }, 105);
  }

  function wheel(event: WheelEvent) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.buttons
      || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || !(event.target instanceof Element)
      || event.target.closest('select, [data-native-scroll], dialog') || document.querySelector('dialog[open]')) return;
    editedSection = null;
    const nested = event.target.closest('[data-scroll], [data-limited]');
    // 시간표의 마지막 시각 라벨은 기본 높이보다 약간 아래까지 그려진다.
    const overflow = nested ? nested.scrollHeight - nested.clientHeight : 0;
    if (nested && overflow > 8 && (event.deltaY > 0 ? nested.scrollTop < overflow - 1 : nested.scrollTop > 1)) return;

    const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? node.clientHeight : 1;
    const delta = event.deltaY * unit;
    if (event.timeStamp - lastWheel > 160 || Math.sign(delta) !== Math.sign(wheelDistance)) {
      wheelDistance = 0;
      locked = false;
    }
    lastWheel = event.timeStamp;
    event.preventDefault();
    if (locked || frame) return;
    wheelDistance += delta;
    const stops = stopsFor(node, view);
    if (!stops.length) return;
    const y = node.scrollTop;
    const index = nearest(stops, y);
    const current = stops[index];
    const direction = Math.sign(delta);
    if (direction > 0 ? y < current.bottom - 1 : y > current.top + 1) {
      node.scrollTop = clamp(current, y + delta);
      return;
    }
    if (Math.abs(wheelDistance) < 14) return;
    const next = stops[index + direction];
    if (!next) return;
    locked = true;
    settle(direction > 0 ? next.top : next.bottom);
  }

  function touchStart(event: TouchEvent) {
    cancel();
    if (event.touches.length === 1) touchTop = node.scrollTop;
  }

  function touchEnd() {
    const start = touchTop;
    touchTop = null;
    if (start === null) return;
    if (node.scrollTop === start) return scroll();
    const stops = stopsFor(node, view);
    if (!stops.length) return;
    const index = nearest(stops, start);
    const at = node.scrollTop;
    const distance = at - clamp(stops[index], at);
    const threshold = Math.min(42, node.clientHeight * .07);
    const step = Math.abs(distance) >= threshold ? Math.sign(distance) : 0;
    const next = stops[index + step] ?? stops[index];
    settle(clamp(next, at));
  }

  const controller = new AbortController();
  const { signal } = controller;
  node.addEventListener('input', event => {
    editedSection = event.target instanceof Element ? event.target.closest('section') : null;
    scroll();
  }, { signal });
  node.addEventListener('scroll', scroll, { passive: true, signal });
  node.addEventListener('touchstart', touchStart, { passive: true, signal });
  node.addEventListener('touchend', touchEnd, { passive: true, signal });
  node.addEventListener('touchcancel', touchEnd, { passive: true, signal });
  node.addEventListener('wheel', wheel, { passive: false, signal });
  toolbar.addEventListener('wheel', wheel, { passive: false, signal });
  return { cancel, disconnect() { cancel(); controller.abort(); } };
}

// 선택한 날짜의 위치에서 확대하고 축소한다. 상단 도구는 확대하지 않는다.
export function zoomPlanner(node: HTMLElement, href: string, date: string, zoomIn: boolean) {
  if (location.hash === href) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    location.hash = href;
    return;
  }
  const bounds = node.getBoundingClientRect();
  const cell = node.querySelector(`time[datetime="${date}"]`)?.closest('button, section')?.getBoundingClientRect();
  const x = cell ? (cell.left + cell.width / 2 - bounds.left) / bounds.width : .5;
  const y = cell ? (cell.top + cell.height / 2 - bounds.top) / bounds.height : .5;
  const origin = [x, y].map(value => Math.max(5, Math.min(95, value * 100)) + '%').join(' ');

  function navigate() {
    if (location.hash === href) return Promise.resolve();
    return new Promise<void>(resolve => {
      window.addEventListener('hashchange', () => resolve(), { once: true });
      location.hash = href;
    });
  }

  if (!document.startViewTransition) {
    void navigate().then(() => node.animate([
      { transform: `scale(${zoomIn ? .9 : 1.1})`, transformOrigin: origin, opacity: .45 },
      { transform: 'scale(1)', transformOrigin: origin, opacity: 1 },
    ], { duration: 260, easing: 'cubic-bezier(.2,.75,.25,1)' }));
    return;
  }

  const style = document.documentElement.style;
  style.setProperty('--planner-origin', origin);
  style.setProperty('--planner-from', zoomIn ? '.85' : '1.16');
  style.setProperty('--planner-to', zoomIn ? '1.2' : '.84');
  document.startViewTransition(navigate);
}
