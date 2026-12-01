import type { Block, SectionType } from '../db/database';

export type Caret = number | 'end' | 'native';

export interface BlockFocus {
  date: string;
  section: SectionType;
  blockId: string | null;
  mode: 'select' | 'edit';
  caret: Caret;
}

export type Finish = 'blur' | 'cancel' | 'enter' | 'previous' | 'next';

export function selectBlock(date: string, section: SectionType, block?: Block): BlockFocus {
  return { date, section, blockId: block?.id ?? null, mode: 'select', caret: 'end' };
}

export function editBlock(block: Block, caret: Caret): BlockFocus {
  return { ...selectBlock(block.date, block.type, block), mode: 'edit', caret };
}

const IME_PROCESS_KEY = 229;

export function isCompositionKey(event: KeyboardEvent): boolean {
  return event.isComposing || event.keyCode === IME_PROCESS_KEY;
}

export function usesNativeKeys(event: KeyboardEvent): boolean {
  return isCompositionKey(event) || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey;
}

// 마지막 빈 줄을 그릴 여분의 개행은 저장할 글과 구분한다.
export function editorText(text: string): string {
  return text.endsWith('\n') ? text + '\n' : text;
}

export function readEditorText(editor: HTMLElement): string {
  return editor.innerText.replace(/\n\n$/, '\n');
}

export function setCaret(editor: HTMLElement, caret: Exclude<Caret, 'native'>) {
  const range = document.createRange();
  range.selectNodeContents(editor);
  if (editor.firstChild instanceof Text) {
    const node = editor.firstChild;
    const end = node.data.endsWith('\n\n') ? node.length - 1 : node.length;
    range.setStart(node, caret === 'end' ? end : Math.min(caret, end));
    range.collapse(true);
  } else {
    range.collapse(false);
  }
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export function flattenKeepingCaret(editor: HTMLElement) {
  if (!editor.firstElementChild) return;
  const selection = window.getSelection();
  let caret: number | 'end' = 'end';
  if (selection?.focusNode && editor.contains(selection.focusNode)) {
    const before = document.createRange();
    before.selectNodeContents(editor);
    before.setEnd(selection.focusNode, selection.focusOffset);
    caret = before.toString().length;
  }
  const text = editor.textContent;
  editor.textContent = editorText(text ?? '');
  if (document.activeElement === editor) setCaret(editor, caret);
}

export function clickedOffset(editor: HTMLElement, x: number, y: number): number | null {
  const bounds = document.createRange();
  bounds.selectNodeContents(editor);
  const hitsText = [...bounds.getClientRects()].some(rect =>
    x >= rect.left && x < rect.right && y >= rect.top && y < rect.bottom);
  if (!hitsText) return null;

  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const position = doc.caretPositionFromPoint?.(x, y);
  const range = position ? null : doc.caretRangeFromPoint?.(x, y);
  const node = position?.offsetNode ?? range?.startContainer;
  const offset = position?.offset ?? range?.startOffset;
  if (!node || !editor.contains(node) || offset === undefined) return null;
  bounds.setEnd(node, offset);
  return bounds.toString().length;
}

export function leavesEditor(editor: HTMLElement, key: string): boolean {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.rangeCount) return false;
  const caret = selection.getRangeAt(0);
  if (!editor.contains(caret.startContainer)) return false;
  const content = document.createRange();
  content.selectNodeContents(editor);
  const backward = key === 'ArrowLeft' || key === 'ArrowUp';
  if (backward) content.setEnd(caret.startContainer, caret.startOffset);
  else content.setStart(caret.startContainer, caret.startOffset);
  const fragment = content.cloneContents();
  const remaining = fragment.textContent;
  const atEnd = !remaining || (!backward && remaining === '\n' && editor.innerText.endsWith('\n\n'));
  if (atEnd && !fragment.querySelector('br')) return true;
  if (key === 'ArrowLeft' || key === 'ArrowRight') return false;

  const style = getComputedStyle(editor);
  const rect = editor.getBoundingClientRect();
  const line = parseFloat(style.lineHeight);
  const top = rect.top + parseFloat(style.paddingTop);
  const bottom = rect.bottom - parseFloat(style.paddingBottom);
  if (bottom - top < line * 1.5) return true;
  const position = caret.getBoundingClientRect();
  if (!position.height) {
    // 빈 마지막 줄에서는 브라우저가 커서 사각형을 생략할 수 있다.
    return key === 'ArrowDown' && selection.focusOffset === editor.childNodes.length
      && selection.focusNode === editor;
  }
  const center = position.top + position.height / 2;
  return key === 'ArrowUp' ? center < top + line : center > bottom - line;
}
