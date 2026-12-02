import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StickyNote } from 'lucide-react';
import { writeNote } from '../db/day-storage';
import { renderMarkdown } from '../utils/markdown';
import styles from './day-note.module.css';

const SAVE_DELAY = 600;

interface Props {
  date: string;
  note?: string;
  readOnly: boolean;
}

export function DayNote({ date, note = '', readOnly }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [echo, setEcho] = useState<{ previous: string; text: string } | null>(null);
  const changed = useRef(false);
  const visible = echo?.previous === note ? echo.text : note;
  useEffect(() => {
    if (echo && echo.previous !== note) setEcho(null);
  }, [note, echo]);
  const [error, setError] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const editing = draft !== null;

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const text = pending.current;
    if (text === null) return;
    pending.current = null;
    void writeNote(date, text).catch(() => {
      setError('메모를 저장하지 못했습니다.');
      if (pending.current === null) pending.current = text;
    });
  }, [date]);

  useEffect(() => flush, [flush]);
  useLayoutEffect(() => {
    if (readOnly && editing) finish();
  }, [readOnly, editing]);
  useLayoutEffect(() => {
    const node = field.current;
    if (editing && node) {
      node.focus();
      node.setSelectionRange(node.value.length, node.value.length);
    }
  }, [editing]);
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = node.scrollHeight + 'px';
  }, [draft]);

  function edit() {
    if (readOnly) return;
    changed.current = false;
    setDraft(pending.current ?? visible);
  }
  function finish() {
    if (draft !== null && changed.current) {
      // liveQuery가 쓰기를 확인하기 전에도 방금 닫은 메모를 다시 열 수 있어야 한다.
      const text = draft.trim() ? draft : '';
      setEcho(text === note ? null : { previous: note, text });
    }
    flush();
    setDraft(null);
  }

  return <div className={styles.note}>
    {draft !== null ? <textarea ref={field} aria-label="하루 메모" value={draft}
      onChange={e => {
        const text = e.target.value;
        changed.current = true;
        setError('');
        setDraft(text);
        pending.current = text;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(flush, SAVE_DELAY);
      }} onBlur={finish} onKeyDown={e => {
        if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
          e.preventDefault(); e.stopPropagation(); finish();
        }
      }} /> : visible.trim() ? <div className={styles.preview} tabIndex={readOnly ? undefined : 0}
        onClick={e => { if (!(e.target instanceof Element && e.target.closest('a'))) edit(); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); edit(); }
        }}>{renderMarkdown(visible)}</div> :
      <button className={styles.empty} type="button" disabled={readOnly} aria-label="하루 메모 작성"
        title="하루 메모 작성" onClick={edit}><StickyNote className="planner-icon" /></button>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
