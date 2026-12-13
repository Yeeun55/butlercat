import { useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import { ArrowLeft, Pin, PinOff, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { db, type NotebookPage } from '../db/database';
import { changeNote, createNote, excerpt, noteTitle } from '../db/notes';
import { noteHref } from '../utils/routes';
import { useSavedText } from '../hooks/use-saved-text';
import { MarkdownEditor } from './markdown-editor';
import styles from './notebook.module.css';
import board from './week-view.module.css';

const modified = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'short', day: 'numeric' });

function NewNoteButton({ label = '새 메모' }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function add() {
    setBusy(true);
    setError(false);
    try { location.hash = noteHref(await createNote()); }
    catch { setError(true); }
    finally { setBusy(false); }
  }
  return <span className={styles.create}><button type="button" className="primary-button" disabled={busy} onClick={add}>
    <Plus size={16} />{label}</button>{error && <small role="alert">메모를 만들지 못했어요.</small>}</span>;
}

function NoteIndex({ trash }: { trash: boolean }) {
  const [notes, setNotes] = useState<NotebookPage[]>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const subscription = liveQuery(() => db.notes.orderBy('updatedAt').reverse().toArray())
      .subscribe({ next: setNotes, error: () => setError(true) });
    return () => subscription.unsubscribe();
  }, []);
  const visible = notes?.filter(note => note.trashed === trash);
  const groups = trash ? [{ label: '삭제한 메모', notes: visible }] : [
    { label: '고정한 메모', notes: visible?.filter(note => note.pinned) },
    { label: '최근 수정한 메모', notes: visible?.filter(note => !note.pinned) },
  ];
  return <main className={styles.library}>
    <div className={styles.libraryHead}>
      <h1>{trash ? '휴지통' : '메모장'}</h1>
      <div className={styles.actions}><a href={noteHref(trash ? undefined : 'trash')} className="text-button">
        {trash ? <ArrowLeft size={15} /> : <Trash2 size={15} />}{trash ? '메모장으로' : '휴지통'}</a>
        {!trash && <NewNoteButton />}</div>
    </div>
    {error ? <p role="alert">메모 목록을 불러올 수 없어요.</p> : !visible ? <p role="status">메모를 여는 중…</p> :
      !visible.length ? <div className={styles.empty}>
        <p>{trash ? '휴지통이 비어 있어요.' : '아직 작성한 메모가 없어요.'}</p>
      </div> : groups.map(group => group.notes && group.notes.length > 0 && <section key={group.label} className={styles.group}>
        <h2>{group.label}<span>{group.notes.length}</span></h2>
        <div className={styles.list}>{group.notes.map(note => <a key={note.id} className={styles.row} href={noteHref(note.id)}>
          <h3>{noteTitle(note)}</h3>
          <p>{excerpt(note.body).slice(0, 250) || '빈 메모'}</p>
          <time dateTime={new Date(note.updatedAt).toISOString()}>{modified.format(note.updatedAt)}</time>
        </a>)}</div>
      </section>)}
  </main>;
}

function NoteDocument({ note }: { note: NotebookPage }) {
  const title = useSavedText(note.title, value => changeNote(note.id, { title: value }));
  const body = useSavedText(note.body, value => changeNote(note.id, { body: value }));
  const [error, setError] = useState('');
  const [updating, setUpdating] = useState(false);
  const failed = title.phase === 'error' || body.phase === 'error';
  const saving = updating || title.phase === 'saving' || body.phase === 'saving';
  async function toggle(field: 'pinned' | 'trashed') {
    try {
      setError('');
      setUpdating(true);
      await changeNote(note.id, { [field]: !note[field] });
      if (field === 'trashed' && !note.trashed) location.hash = noteHref('trash');
    } catch { setError('메모를 변경하지 못했어요. 다시 시도해 주세요.'); }
    finally { setUpdating(false); }
  }
  return <main className={styles.document}>
    <div className={styles.docBar}><a className="text-button" href={noteHref(note.trashed ? 'trash' : undefined)}>
      <ArrowLeft size={16} />{note.trashed ? '휴지통' : '메모 목록'}</a>
      <div className={styles.actions}>{note.trashed ? <button className="secondary-button" onClick={() => toggle('trashed')}>
        <RotateCcw size={15} />복원</button> : <>
        <button className="icon-button" aria-label={note.pinned ? '고정 해제' : '메모 고정'} data-tooltip={note.pinned ? '고정 해제' : '메모 고정'}
          aria-pressed={note.pinned} disabled={updating} onClick={() => toggle('pinned')}>{note.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
        <button className="icon-button" aria-label="휴지통으로 이동" data-tooltip="휴지통으로 이동" disabled={updating || failed} onClick={() => toggle('trashed')}><Trash2 size={17} /></button>
      </>}</div>
    </div>
    <article className={styles.sheet}>
      <h1 className="sr-only">{title.text.trim() || '제목 없는 메모'}</h1>
      <input className={styles.title} aria-label="메모 제목" placeholder="제목 없는 메모" readOnly={note.trashed}
        autoFocus={!note.title && !note.body && !note.trashed} value={title.text} onChange={event => title.change(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.nativeEvent.keyCode !== 229) {
            event.preventDefault(); event.currentTarget.closest('article')?.querySelector<HTMLElement>('[data-markdown-editor] [contenteditable]')?.focus();
          }
        }} />
      <MarkdownEditor label="메모 본문" placeholder="여기에서 생각을 이어가세요…" text={body.text}
        onChange={body.change} readOnly={note.trashed} />
      <footer><span>{body.text.length.toLocaleString('ko-KR')}자</span>
        <span role="status">{failed ? '저장 실패' : saving ? '저장 중…' : '이 기기에 저장됨'}</span></footer>
      {failed && <p role="alert">입력한 내용을 저장하지 못했어요. <button onClick={() => {
        if (title.phase === 'error') title.change(title.text);
        if (body.phase === 'error') body.change(body.text);
      }}>다시 저장</button></p>}
      {error && <p role="alert">{error}</p>}
    </article>
  </main>;
}

function OpenNote({ id }: { id: string }) {
  const [note, setNote] = useState<NotebookPage | null>();
  const [error, setError] = useState(false);
  useEffect(() => {
    const subscription = liveQuery(() => db.notes.get(id)).subscribe({
      next: value => setNote(value ?? null), error: () => setError(true),
    });
    return () => subscription.unsubscribe();
  }, [id]);
  if (!note) return <main className={styles.library}><a className="text-button" href={noteHref()}><ArrowLeft size={16} />메모 목록</a>
    <p role="status">{error ? '메모를 불러올 수 없어요.' : note === null ? '이 메모를 찾을 수 없어요.' : '메모를 여는 중…'}</p></main>;
  return <NoteDocument note={note} />;
}

export function Notebook({ id, planner, onSearch }: { id?: string; planner: string; onSearch: () => void }) {
  return <>
    <nav className={board.toolbar} aria-label="메모장 탐색">
      <button type="button" aria-label="플래너로 돌아가기" data-tooltip="플래너로 돌아가기" onClick={() => { location.hash = planner; }}>
        <ArrowLeft className="planner-icon" /></button>
      <button type="button" className={styles.search} aria-label="전체 기록 검색" data-tooltip="전체 기록 검색 (Ctrl/⌘+K)" onClick={onSearch}>
        <Search className="planner-icon" /></button>
    </nav>
    {id && id !== 'trash' ? <OpenNote id={id} key={id} /> : <NoteIndex trash={id === 'trash'} />}
  </>;
}
