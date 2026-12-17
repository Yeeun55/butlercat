import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { liveQuery } from 'dexie';
import { db, writeInOrder } from '../db/database';
import { WEEKDAYS } from '../utils/week';

const KEYS = WEEKDAYS.map((_, index) => 'column-width-' + index);
const MIN_WIDTH = 100;

export function useColumnWidths() {
  const [saved, setSaved] = useState<number[] | null>(null);
  const [preview, setPreview] = useState<number[] | null>(null);
  const drag = useRef<{ x: number; index: number; initial: number[]; current: number[] } | null>(null);

  useEffect(() => {
    const subscription = liveQuery(() => db.settings.bulkGet(KEYS)).subscribe(rows => {
      setSaved(rows.every(row => row && row.value >= MIN_WIDTH) ? rows.map(row => row!.value) : null);
    });
    return () => subscription.unsubscribe();
  }, []);

  function start(event: PointerEvent<HTMLElement>, index: number) {
    if (event.button !== 0) return;
    const section = event.currentTarget.parentElement!;
    const initial = Array.from(section.parentElement!.children).slice(0, WEEKDAYS.length).map(day => day.getBoundingClientRect().width);
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { x: event.clientX, index, initial, current: initial };
  }
  function move(event: PointerEvent<HTMLElement>) {
    const state = drag.current;
    if (!state) return;
    const delta = event.clientX - state.x;
    const count = state.index + 1;
    const leadingWidth = state.initial.slice(0, count).reduce((total, width) => total + width, 0);
    const proposed = event.shiftKey ? state.initial[state.index] + delta : (leadingWidth + delta) / count;
    const width = Math.max(MIN_WIDTH, Math.round(proposed));
    state.current = state.initial.map((old, i) => event.shiftKey && i !== state.index ? old : width);
    setPreview(state.current);
  }
  function end() {
    const state = drag.current;
    drag.current = null;
    if (state && state.current !== state.initial) {
      setSaved(state.current);
      void writeInOrder(() => db.settings.bulkPut(KEYS.map((key, i) => ({ key, value: state.current[i] }))));
    }
    setPreview(null);
  }
  function cancel() { drag.current = null; setPreview(null); }
  function reset() { return writeInOrder(() => db.settings.bulkDelete(KEYS)); }
  return { widths: preview ?? saved, start, move, end, cancel, reset };
}
