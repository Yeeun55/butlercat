import { useEffect, useEffectEvent, useRef } from 'react';

const GESTURE_GAP = 180;
const WHEEL_THRESHOLD = 48;
const SWIPE_THRESHOLD = 60;

function surface(target: EventTarget | null) {
  if (!(target instanceof Element) || target.closest('aside, dialog, [data-native-scroll], input, textarea')
    || document.querySelector('dialog[open], [data-dragging], [data-mode="edit"], .cm-focused')) return null;

  const panel = target.closest('[data-limited], [data-scroll]');
  const timeline = target.closest('[data-surface]')?.parentElement;
  if (panel && panel.scrollHeight > panel.clientHeight + 1) return null;
  if (timeline && timeline.scrollWidth > timeline.clientWidth + 1) return null;
  return target.closest('[data-period-scroll]');
}

function canScroll(area: Element, horizontal: boolean, delta: number) {
  // 상단에서는 본문의 스크롤 위치와 관계없이 날짜를 바로 넘긴다.
  if (!horizontal && area.matches('nav')) return false;
  const element = horizontal ? area : document.documentElement;
  const position = horizontal ? element.scrollLeft : element.scrollTop;
  const limit = horizontal ? element.scrollWidth - element.clientWidth : element.scrollHeight - element.clientHeight;
  return delta < 0 ? position > 1 : position < limit - 1;
}

export function usePeriodScroll(move: (direction: number) => void) {
  const page = useRef<HTMLElement>(null);
  const navigate = useEffectEvent(move);

  useEffect(() => {
    const root = page.current!;
    let lastTime = -Infinity;
    let distance = 0;
    let gesture: 'scroll' | 'navigate' | null = null;
    let touch: { x: number; y: number; left: number; top: number } | null = null;

    function wheel(event: WheelEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.buttons) return;
      const horizontal = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = horizontal ? event.deltaX || event.deltaY : event.deltaY;
      if (!delta) return;
      if (event.timeStamp - lastTime > GESTURE_GAP) {
        distance = 0;
        gesture = null;
      }
      lastTime = event.timeStamp;
      // 한 번의 스크롤이 끝에 닿거나 관성이 남아도 다음 기간까지 넘어가지 않는다.
      if (gesture === 'scroll') return;
      if (gesture === 'navigate') {
        event.preventDefault();
        return;
      }
      const area = surface(event.target);
      if (!area || canScroll(area, horizontal, delta)) {
        gesture = 'scroll';
        return;
      }
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? innerHeight : 1;
      if (Math.sign(delta) !== Math.sign(distance)) distance = 0;
      distance += delta * unit;
      if (Math.abs(distance) >= WHEEL_THRESHOLD) {
        gesture = 'navigate';
        navigate(Math.sign(distance));
      }
    }

    function start(event: TouchEvent) {
      const area = surface(event.target);
      const point = event.touches[0];
      touch = area && event.touches.length === 1
        ? { x: point.clientX, y: point.clientY, left: area.scrollLeft, top: window.scrollY } : null;
    }

    function end(event: TouchEvent) {
      const origin = touch;
      touch = null;
      const area = surface(event.target);
      if (!origin || !area || event.touches.length) return;
      const dx = origin.x - event.changedTouches[0].clientX;
      const dy = origin.y - event.changedTouches[0].clientY;
      const horizontal = Math.abs(dx) > Math.abs(dy);
      const delta = horizontal ? dx : dy;
      if (Math.abs(delta) < SWIPE_THRESHOLD || Math.abs(origin.left - area.scrollLeft) > 1
        || Math.abs(origin.top - window.scrollY) > 1 || canScroll(area, horizontal, delta)) return;
      navigate(Math.sign(delta));
    }

    root.addEventListener('wheel', wheel, { passive: false });
    root.addEventListener('touchstart', start, { passive: true });
    root.addEventListener('touchend', end);
    return () => {
      root.removeEventListener('wheel', wheel);
      root.removeEventListener('touchstart', start);
      root.removeEventListener('touchend', end);
    };
  }, []);

  return page;
}
