import { SECTION_TYPES, type Block, type SectionType } from '../db/database';
import { displayText, savedContent } from './block-content';
import { isChild } from './checklist';

export type CopiedBlock = Pick<Block, 'type' | 'text' | 'tags' | 'checked' | 'start' | 'end' | 'color' | 'icon' | 'depth' | 'collapsed'>;
export const CLIPBOARD_TYPE = 'application/x-butlercat-blocks';
const HTML_ATTRIBUTE = 'data-butlercat-blocks';

function copyFields(block: CopiedBlock): CopiedBlock {
  const item: CopiedBlock = { type: block.type, text: block.text, tags: [...block.tags] };
  if (typeof block.checked === 'boolean') item.checked = block.checked;
  if (isChild(block)) item.depth = block.depth;
  else if (block.type === 'checklist' && block.collapsed) item.collapsed = true;
  for (const field of ['start', 'end', 'color', 'icon'] as const) {
    if (typeof block[field] === 'string') item[field] = block[field];
  }
  return item;
}

export function writeBlocks(data: DataTransfer, blocks: Block[]) {
  const json = JSON.stringify(blocks.map(copyFields));
  const lines = blocks.map(block => block.type === 'checklist'
    ? `${isChild(block) ? '  ' : ''}- [${block.checked ? 'x' : ' '}] ${block.text}` : displayText(block));
  const html = lines.map(line => '<p>' + line.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') + '</p>').join('');
  data.setData('text/plain', lines.join('\n'));
  data.setData('text/html', `<div ${HTML_ATTRIBUTE}="${encodeURIComponent(json)}">${html}</div>`);
  try { data.setData(CLIPBOARD_TYPE, json); } catch { /* 사용자 지정 형식을 제한하는 브라우저에서도 HTML로 복원한다. */ }
}

export function readBlocks(data: DataTransfer): CopiedBlock[] | null {
  try {
    let raw = data.getData(CLIPBOARD_TYPE);
    if (!raw) {
      const encoded = /data-butlercat-blocks="([^"]*)"/.exec(data.getData('text/html'))?.[1];
      if (!encoded) return null;
      raw = decodeURIComponent(encoded);
    }
    const values: unknown = JSON.parse(raw);
    if (!Array.isArray(values)) return null;
    return values.filter(item => item && SECTION_TYPES.includes(item.type as SectionType)
      && typeof item.text === 'string' && Array.isArray(item.tags) && item.tags.every((id: unknown) => typeof id === 'string')).map(copyFields);
  } catch { return null; }
}

export function readTextLines(data: DataTransfer, section: SectionType): CopiedBlock[] | null {
  if (section !== 'timeline' && section !== 'checklist') return null;
  const lines = data.getData('text/plain').split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  return lines.map(line => {
    const item: CopiedBlock = { type: section, text: line, tags: [] };
    if (section === 'timeline') return savedContent(item, line);
    const match = /^[-*] \[([ xX])\] ?([\s\S]*)$/.exec(line);
    if (match) {
      item.text = match[2];
      if (match[1] !== ' ') item.checked = true;
    }
    return item;
  });
}
