import { useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import type { Tag } from '../db/database';
import { readTagCatalog } from '../db/tag-storage';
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

  return { tags, ready, error, resolve };
}

export type TagCatalog = ReturnType<typeof useTags>;
