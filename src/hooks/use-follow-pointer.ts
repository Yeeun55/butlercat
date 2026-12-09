import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';

export function useFollowPointer() {
  const listeners = useRef<AbortController | null>(null);
  useEffect(() => () => listeners.current?.abort(), []);
  return function followPointer(event: ReactPointerEvent<HTMLElement>, move: (event: PointerEvent) => void,
    end?: (event: PointerEvent, cancelled: boolean) => void) {
    const handle = event.currentTarget;
    const id = event.pointerId;
    event.preventDefault();
    handle.setPointerCapture(id);
    listeners.current?.abort();
    const controller = new AbortController();
    listeners.current = controller;
    const options = { signal: controller.signal };
    handle.addEventListener('pointermove', (e: PointerEvent) => { if (e.pointerId === id) move(e); }, options);
    function finish(e: PointerEvent) {
      if (e.pointerId !== id) return;
      controller.abort();
      listeners.current = null;
      end?.(e, e.type !== 'pointerup');
    }
    handle.addEventListener('pointerup', finish, options);
    handle.addEventListener('pointercancel', finish, options);
    handle.addEventListener('lostpointercapture', finish, options);
  };
}
