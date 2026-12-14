import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { ArrowUpRight, CalendarDays, FileText, Search, X } from 'lucide-react';
import { BUCKET_DATE, db } from '../db/database';
import { excerpt, noteTitle } from '../db/notes';
import { SECTION_LABELS } from '../utils/block-content';
import { bucketHref, noteHref, plannerHref } from '../utils/routes';
import styles from './record-search.module.css';

interface Entry {
  title: string;
  content: string;
  context: string;
  href: string;
  note?: boolean;
}

async function loadEntries(): Promise<Entry[]> {
  const [notes, days, blocks, tags] = await Promise.all([
    db.notes.orderBy('updatedAt').reverse().toArray(), db.days.orderBy('date').reverse().toArray(),
    db.blocks.orderBy('date').reverse().toArray(), db.tags.toArray(),
  ]);
  const tagNames = new Map(tags.map(tag => [tag.id, '#' + tag.name]));
  return [
    ...notes.filter(note => !note.trashed).map(note => ({
      title: noteTitle(note), content: excerpt(note.body), context: '메모장', href: noteHref(note.id), note: true,
    })),
    ...days.filter(day => day.note?.trim()).map(day => ({
      title: '하루 에세이', content: excerpt(day.note!), context: day.date, href: plannerHref('day', day.date, 'essay'),
    })),
    ...blocks.map(block => {
      const inBucket = block.date === BUCKET_DATE;
      return {
        title: block.text || SECTION_LABELS[block.type],
        content: [block.start, block.end, ...block.tags.map(id => tagNames.get(id))].filter(Boolean).join(' '),
        context: (inBucket ? '버킷' : block.date) + ' · ' + SECTION_LABELS[block.type],
        href: inBucket ? bucketHref(block.id) : plannerHref('day', block.date, block.id),
      };
    }),
  ];
}

function fold(text: string) { return text.normalize('NFC').toLocaleLowerCase(); }

function snippet(content: string, needle: string) {
  const start = Math.max(0, fold(content).indexOf(needle) - 24);
  return (start ? '…' : '') + content.slice(start, start + 110);
}

export function RecordSearch({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<Entry[]>();
  const [error, setError] = useState(false);
  const [query, setQuery] = useState('');
  const [index, select] = useState(0);
  const [limit, setLimit] = useState(40);
  const needle = fold(query.trim());
  const matches = (needle ? entries?.filter(entry =>
    fold(entry.title + '\n' + entry.content + '\n' + entry.context).includes(needle)) : entries?.filter(entry => entry.note)) ?? [];
  const results = matches.slice(0, needle ? limit : 6);
  const selected = Math.min(index, Math.max(0, results.length - 1));
  useLayoutEffect(() => {
    const node = dialog.current!;
    node.showModal(); field.current?.focus();
    return () => node.close();
  }, []);
  useEffect(() => {
    const sub = liveQuery(loadEntries).subscribe({ next: setEntries, error: () => setError(true) });
    return () => sub.unsubscribe();
  }, []);
  useEffect(() => { dialog.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [selected]);
  function open(entry: Entry) {
    onClose();
    location.hash = entry.href;
  }
  return <dialog className={styles.dialog} ref={dialog} aria-label="전체 기록 검색"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => {
      if (event.target === dialog.current) {
        const r = event.currentTarget.getBoundingClientRect();
        if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose();
      }
    }}>
    <div className={styles.input}><Search size={21} /><input ref={field} value={query} type="search" role="combobox" aria-label="검색어"
      aria-expanded="true" aria-autocomplete="list" aria-controls="record-results" aria-activedescendant={results.length ? 'result-' + selected : undefined}
      placeholder="메모, 일정, 에세이 검색" onChange={e => { setQuery(e.target.value); select(0); setLimit(40); }} onKeyDown={event => {
        if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); return; }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); select(Math.max(0, Math.min(results.length - 1, selected + (event.key === 'ArrowDown' ? 1 : -1))));
        } else if (event.key === 'Enter' && results[selected]) { event.preventDefault(); open(results[selected]); }
      }} /><button className="icon-button" aria-label="검색 닫기" data-tooltip="검색 닫기" onClick={onClose}><X size={17}/></button></div>
    <div className={styles.body}>
      <ul id="record-results" role="listbox" aria-label={needle ? '검색 결과' : '최근 메모'}>
        {results.map((entry, i) => <li key={entry.href} role="option" id={'result-' + i} aria-selected={selected === i}
          onMouseDown={event => event.preventDefault()} onClick={() => open(entry)}>
          {entry.note ? <FileText size={17}/> : <CalendarDays size={17}/>}
          <div><small>{entry.context}</small><strong>{entry.title}</strong>{entry.content && <span>{snippet(entry.content, needle)}</span>}</div>
          <ArrowUpRight size={15}/>
        </li>)}
      </ul>
      {needle && matches.length > limit && <button type="button" className="text-button" onClick={() => {
        setLimit(limit + 40); select(limit); field.current?.focus();
      }}>결과 더 보기 ({results.length}/{matches.length})</button>}
      {!results.length && <p className={styles.empty} role="status">{error ? '기록을 불러올 수 없어요.' : !entries ? '기록을 불러오는 중…' :
        needle ? '일치하는 기록이 없어요. 다른 단어로 찾아보세요.' : '검색어를 입력하면 플래너와 메모장을 함께 찾아요.'}</p>}
    </div>
  </dialog>;
}
