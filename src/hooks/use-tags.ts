import { useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { writeInOrder, type Tag } from '../db/database';
import { deleteTag, readTagCatalog, writeTag } from '../db/tag-storage';
import { TAG_COLORS } from '../utils/tags';

export function useTags() {
  const [tags, setTags] = useState<Tag[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(new Map<string, Tag>());
  const catalog = useRef(new Map<string, Tag>());
  const nextColor = useRef(0);

  function publish() {
    setTags([...catalog.current.values()].sort((a, b) => a.name.localeCompare(b.name, 'ko')));
  }

  useEffect(() => {
    const subscription = liveQuery(readTagCatalog).subscribe({
      next(snapshot) {
        const stored = new Map(snapshot.tags.map(tag => [tag.id, tag]));
        let unseen = 0;
        for (const [id, tag] of pending.current) {
          if (stored.has(id)) pending.current.delete(id);
          else {
            stored.set(id, tag);
            unseen++;
          }
        }
        nextColor.current = snapshot.nextColor + unseen;
        catalog.current = stored;
        publish();
        setReady(true);
      },
      error() { setError('태그 목록을 불러올 수 없습니다.'); },
    });
    return () => subscription.unsubscribe();
  }, []);

  function resolve(names: string[]) {
    const ids: string[] = [];
    const created: Tag[] = [];
    for (const name of names) {
      let tag = [...catalog.current.values()].find(item => item.name === name);
      if (!tag) {
        // 동시에 같은 이름을 입력한 탭들도 하나의 태그를 참조하게 한다.
        tag = { id: 'tag-' + name, name, color: TAG_COLORS[nextColor.current++ % TAG_COLORS.length] };
        pending.current.set(tag.id, tag);
        catalog.current.set(tag.id, tag);
        created.push(tag);
      }
      ids.push(tag.id);
    }
    if (created.length) publish();
    return { ids, created };
  }

  async function update(tag: Tag) {
    const previous = catalog.current.get(tag.id);
    catalog.current.set(tag.id, tag);
    publish();
    try {
      await writeInOrder(() => writeTag(tag));
    } catch {
      if (previous) catalog.current.set(tag.id, previous);
      publish();
      setError('태그 설정을 저장할 수 없습니다.');
    }
  }

  async function remove(id: string) {
    try {
      await writeInOrder(() => deleteTag(id));
      catalog.current.delete(id);
      pending.current.delete(id);
      publish();
      return true;
    } catch {
      setError('태그를 삭제할 수 없습니다.');
      return false;
    }
  }

  return { tags, ready, error, resolve, update, remove };
}

export type TagCatalog = ReturnType<typeof useTags>;
