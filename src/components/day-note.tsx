import { writeNote } from '../db/day-storage';
import { useSavedText } from '../hooks/use-saved-text';
import { MarkdownEditor } from './markdown-editor';

export function DayNote({ date, note = '', readOnly }: { date: string; note?: string; readOnly: boolean }) {
  const field = useSavedText(note, value => writeNote(date, value));
  return <>
    <MarkdownEditor label="에세이" placeholder="에세이" text={field.text}
      onChange={field.change} readOnly={readOnly} dayEssay />
    {field.phase === 'error' && <p role="alert">에세이를 저장하지 못했어요. <button onClick={() => field.change(field.text)}>다시 저장</button></p>}
  </>;
}
