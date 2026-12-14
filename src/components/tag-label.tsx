import type { Tag } from '../db/database';
import { iconOption } from '../utils/event-options';

export function TagLabel({ tag }: { tag: Pick<Tag, 'name' | 'icon'> }) {
  const Icon = iconOption(tag.icon)?.Icon;
  return <>{Icon && <Icon className="planner-icon" aria-hidden="true" />}<span>{tag.name}</span></>;
}
