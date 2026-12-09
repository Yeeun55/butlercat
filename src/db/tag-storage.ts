import { db, type Block, type Tag } from './database';
import { MAX_TAGS, TAG_COLORS } from '../utils/tags';

const COUNTER_KEY = 'tag-color-index';

export function readTagCatalog() {
  return db.transaction('r', db.tags, db.settings, async () => {
    const [tags, counter] = await Promise.all([db.tags.toArray(), db.settings.get(COUNTER_KEY)]);
    return { tags, nextColor: counter?.value ?? tags.length };
  });
}

async function storeNewTags(created: Tag[]) {
  if (created.length) {
    let count = await db.tags.count();
    let next = (await db.settings.get(COUNTER_KEY))?.value ?? count;
    for (const tag of created) {
      if (count >= MAX_TAGS) break;
      if (await db.tags.get(tag.id)) continue;
      await db.tags.add({ ...tag, color: TAG_COLORS[next % TAG_COLORS.length] });
      next++;
      count++;
    }
    await db.settings.put({ key: COUNTER_KEY, value: next });
  }
}

export function writeNewTags(tags: Tag[]) {
  return db.transaction('rw', db.tags, db.settings, () => storeNewTags(tags));
}

export function writeTaggedBlock(block: Block, created: Tag[]) {
  return db.transaction('rw', db.blocks, db.tags, db.settings, async () => {
    await storeNewTags(created);
    // 다른 탭에서 먼저 지운 태그가 뒤늦은 블록 저장으로 되살아나지 않게 한다.
    const existing = await db.tags.bulkGet(block.tags);
    await db.blocks.put({ ...block, tags: block.tags.filter((_, index) => existing[index]) });
  });
}

export function writeTag(tag: Tag) {
  return db.tags.put(tag);
}

export function deleteTag(id: string) {
  return db.transaction('rw', db.tags, db.blocks, async () => {
    await db.blocks.filter(block => block.tags.includes(id)).modify(block => {
      block.tags = block.tags.filter(tagId => tagId !== id);
    });
    await db.tags.delete(id);
  });
}
