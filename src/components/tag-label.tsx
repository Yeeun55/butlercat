import type { Tag } from '../db/database';
import { TAG_ICONS } from '../utils/event-options';

export function TagLabel({ tag }: { tag: Pick<Tag, 'name' | 'icon'> }) {
  const Icon = TAG_ICONS.find(option => option.id === tag.icon)?.Icon;
  return <>{Icon && <Icon className="planner-icon" aria-hidden="true" />}<span>{tag.name}</span></>;
}
