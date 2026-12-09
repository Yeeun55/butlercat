import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Heading, List, ListOrdered, ListTodo, Quote, Minus } from 'lucide-react';
import { writeNote } from '../db/day-storage';
import { toggleLineStyle, indentLines, insertDivider, continueList, type TextEdit } from '../utils/essay-editing';
import { EssayView } from './essay-view';
import styles from './day-note.module.css';

const SAVE_DELAY = 600;
const BOTTOM_GAP = 32;
const MIN_HEIGHT = 160;
const TOOLS = [
  ['heading', '제목', Heading], ['bullet', '글머리 목록', List], ['number', '번호 목록', ListOrdered],
  ['todo', '할 일 목록', ListTodo], ['quote', '인용', Quote], ['divider', '구분선', Minus],
] as const;

export function DayNote({ date, note = '', readOnly }: { date: string; note?: string; readOnly: boolean }) {
  const [text, setText] = useState(note);
  const [minHeight, setMinHeight] = useState(MIN_HEIGHT);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const pending = useRef<string | null>(null);
  const writing = useRef(0);
  const timer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const value = pending.current;
    if (value === null) return;
    pending.current = null;
    writing.current++;
    void writeNote(date, value).catch(() => {
      setError('에세이를 저장하지 못했습니다.');
      if (pending.current === null) pending.current = value;
    }).finally(() => { writing.current--; });
  }, [date]);
  useEffect(() => flush, [flush]);
  useEffect(() => {
    if (document.activeElement !== field.current && pending.current === null && !writing.current) setText(note);
  }, [note]);
  useLayoutEffect(() => {
    if (readOnly) flush();
    const node = field.current ?? view.current;
    if (!node) return;
    function measure() {
      if (node) setMinHeight(Math.max(MIN_HEIGHT, innerHeight - node.getBoundingClientRect().top - BOTTOM_GAP));
    }
    measure();
    let lastWidth = node.clientWidth;
    const observer = new ResizeObserver(() => {
      measure();
      if (field.current && lastWidth !== node.clientWidth) {
        lastWidth = node.clientWidth;
        node.style.height = 'auto'; node.style.height = node.scrollHeight + 'px';
      }
    });
    observer.observe(node);
    for (const sibling of node.closest('section')?.children ?? []) {
      if (!sibling.contains(node)) observer.observe(sibling);
    }
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [readOnly, flush]);
  useLayoutEffect(() => {
    const node = field.current;
    if (node) { node.style.height = 'auto'; node.style.height = node.scrollHeight + 'px'; }
  }, [text, minHeight, readOnly]);

  function applyEdit(edit: TextEdit) {
    const node = field.current;
    if (!node) return;
    node.focus();
    if (node.value.slice(edit.from, edit.to) === edit.text) {
      node.setSelectionRange(edit.selectionStart, edit.selectionEnd);
      return;
    }
    node.setSelectionRange(edit.from, edit.to);
    if (!document.execCommand(edit.text ? 'insertText' : 'delete', false, edit.text)) {
      node.setRangeText(edit.text, edit.from, edit.to);
      node.dispatchEvent(new Event('input', { bubbles: true }));
    }
    node.setSelectionRange(edit.selectionStart, edit.selectionEnd);
  }

  return <div className={styles.note}>
    {readOnly ? <EssayView ref={view} text={text} minHeight={minHeight} /> : <>
      <div className={styles.toolbar} role="toolbar" aria-label="에세이 서식" onMouseDown={event => event.preventDefault()}>
        {TOOLS.map(([style, label, Icon]) => <button type="button" key={style} title={label} aria-label={label} onClick={() => {
          const node = field.current;
          if (node) applyEdit(style === 'divider' ? insertDivider(node.value, node.selectionStart)
            : toggleLineStyle(node.value, node.selectionStart, node.selectionEnd, style));
        }}><Icon className="planner-icon" /></button>)}
      </div>
      <textarea ref={field} aria-label="에세이" placeholder="에세이" style={{ minHeight }} value={text}
        onInput={e => {
          const value = e.currentTarget.value;
          setError(''); setText(value); pending.current = value;
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(flush, SAVE_DELAY);
        }} onBlur={() => {
          if (pending.current === null && !writing.current) setText(note);
          flush();
        }} onKeyDown={e => {
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode === 229) return;
          const { value, selectionStart, selectionEnd } = e.currentTarget;
          if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            e.preventDefault(); applyEdit(indentLines(value, selectionStart, selectionEnd, e.shiftKey));
          } else if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey) {
            const edit = continueList(value, selectionStart, selectionEnd);
            if (edit) { e.preventDefault(); applyEdit(edit); }
          } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); e.currentTarget.blur(); }
        }} />
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
