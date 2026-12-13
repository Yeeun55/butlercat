import { useEffect } from 'react';

const EDGE = 8;
const GAP = 6;

function trigger(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>('[data-tooltip]') : null;
}

export function useTooltips() {
  useEffect(() => {
    const tip = document.createElement('div');
    tip.className = 'tooltip';
    tip.id = 'workspace-tooltip';
    tip.setAttribute('role', 'tooltip');
    let anchor: HTMLElement | null = null;
    let timer = 0;

    function hide() {
      window.clearTimeout(timer);
      if (anchor?.getAttribute('aria-describedby') === tip.id) anchor.removeAttribute('aria-describedby');
      tip.remove();
      anchor = null;
    }

    function show(target: HTMLElement | null, point?: { x: number; y: number }) {
      if (target === anchor) return;
      hide();
      if (!target?.dataset.tooltip) return;
      anchor = target;
      timer = window.setTimeout(() => {
        if (!target.isConnected || !target.getClientRects().length) return hide();
        tip.textContent = target.dataset.tooltip ?? '';
        // Keep the hint in the same top layer as its control in a modal dialog.
        (target.closest('dialog[open]') ?? document.body).append(tip);
        if (!target.hasAttribute('aria-describedby') && target.getAttribute('aria-label') !== tip.textContent) {
          target.setAttribute('aria-describedby', tip.id);
        }
        const rect = target.getBoundingClientRect();
        const box = tip.getBoundingClientRect();
        const center = point?.x ?? (rect.left + rect.right) / 2;
        const below = (point?.y ?? rect.bottom) + GAP;
        const above = (point?.y ?? rect.top) - GAP - box.height;
        tip.style.left = Math.max(EDGE, Math.min(center - box.width / 2, innerWidth - box.width - EDGE)) + 'px';
        tip.style.top = Math.max(EDGE, below + box.height + EDGE <= innerHeight ? below : above) + 'px';
      }, point ? 480 : 380);
    }

    const controller = new AbortController();
    const { signal } = controller;
    function over(event: PointerEvent) {
      if (event.pointerType === 'touch' || event.buttons) return;
      const target = trigger(event.target);
      const point = target?.tagName === 'DIV' ? { x: event.clientX, y: event.clientY } : undefined;
      show(target, point);
    }
    function leave(event: FocusEvent | PointerEvent) {
      if (trigger(event.target) === anchor && trigger(event.relatedTarget) !== anchor) hide();
    }
    document.addEventListener('pointerover', over, { signal });
    document.addEventListener('pointerout', leave, { signal });
    document.addEventListener('focusin', e => {
      if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) show(trigger(e.target));
    }, { signal });
    document.addEventListener('focusout', leave, { signal });
    document.addEventListener('pointerdown', hide, { capture: true, signal });
    document.addEventListener('keydown', hide, { capture: true, signal });
    document.addEventListener('scroll', hide, { capture: true, signal });
    window.addEventListener('resize', hide, { signal });
    window.addEventListener('hashchange', hide, { signal });
    window.addEventListener('blur', hide, { signal });
    return () => { controller.abort(); hide(); };
  }, []);
}
