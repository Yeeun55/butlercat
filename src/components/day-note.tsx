import { writeNote } from '../db/day-storage';
import { useSavedText } from '../hooks/use-saved-text';
import { MarkdownEditor } from './markdown-editor';
import styles from './day-note.module.css';

export function DayNote({ date, note = '', readOnly }: { date: string; note?: string; readOnly: boolean }) {
  const field = useSavedText(note, value => writeNote(date, value));
  return <div className={styles.dayPaper}>
    <div className={styles.paperHeading}><strong>하루 에세이</strong>
      {!readOnly && field.text && <small>{field.phase === 'saving' ? '저장 중…' : field.phase === 'saved' ? '이 기기에 저장됨' : ''}</small>}</div>
    <MarkdownEditor label="에세이" placeholder="오늘 기억하고 싶은 이야기를 써보세요." text={field.text}
      onChange={field.change} readOnly={readOnly} />
    {field.phase === 'error' && <p role="alert">에세이를 저장하지 못했어요. <button onClick={() => field.change(field.text)}>다시 저장</button></p>}
  </div>;
}
