import { db, writeInOrder, type NotebookPage } from './database';

export function createNote() {
  const id = crypto.randomUUID();
  return writeInOrder(() => db.notes.add({ id, title: '', body: '', updatedAt: Date.now(), pinned: false, trashed: false }));
}

export function changeNote(id: string, fields: Partial<Pick<NotebookPage, 'title' | 'body' | 'pinned' | 'trashed'>>) {
  return writeInOrder(async () => {
    const count = await db.notes.update(id, { ...fields, updatedAt: Date.now() });
    if (!count) throw new Error('메모를 찾을 수 없습니다.');
  });
}

export function noteTitle(note: NotebookPage) {
  return note.title.trim() || '제목 없는 메모';
}

export function excerpt(text: string) {
  return text.replace(/^[ \t]*(?:#{1,6} |[-*] (?:\[[ xX]\] )?|> |\d+\. )/gm, '').trim();
}
