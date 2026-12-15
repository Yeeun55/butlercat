import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronRight, Ellipsis, X } from './icons';
import { MEMO_PRESETS, type MemoPreset } from '../utils/memo-presets';
import { displayText, SECTION_LABELS, timelineProblem } from '../utils/block-content';
import type { Block, Tag } from '../db/database';
import { clickedOffset, editBlock, editorText, flattenKeepingCaret, isCompositionKey, leavesEditor, readEditorText, selectBlock, usesNativeKeys, type Finish, type BlockFocus } from '../utils/block-focus';
import { eventColor, iconOption } from '../utils/event-options';
import { extractTags, tagStyle } from '../utils/tags';
import { TagSuggest } from './tag-suggest';
import tagStyles from './tags.module.css';
import styles from './week-view.module.css';

const TAG_TRIGGER = /(^|\s)#([\p{L}\p{M}\p{N}_-]*)$/u;
const MEMO_TRIGGER = /\[([\p{L}\p{M}\p{N}_-]*)$/u;
const SUGGEST_GAP = 4;
const SUGGEST_KEYS = ['ArrowUp', 'ArrowDown', 'Enter', 'Tab', 'Escape'];

interface Suggestion {
  options: (Tag | MemoPreset)[];
  query: string;
  index: number;
  x: number;
  y: number;
}

interface Props {
  block: Block;
  tags: Tag[];
  catalog: Tag[];
  onDetach: (id: string) => void;
  exiting: boolean;
  picked: boolean;
  /** Ctrl·Cmd+클릭은 선택을 토글하고 Shift+클릭은 범위를 고른다. */
  onPick: (block: Block, range: boolean) => void;
  readOnly: boolean;
  settingsOpen: boolean;
  onSettings: (block: Block, text: string, x: number, y: number) => void;
  focus: BlockFocus | null;
  onFocus: (focus: BlockFocus) => void;
  onToggle: (block: Block) => void;
  onDepth: (block: Block, indent: boolean) => void;
  onCollapse?: () => void;
  onFinish: (block: Block, text: string, action: Finish) => void;
}

export function BlockEditor({ block, exiting, readOnly, focus, onFocus, onFinish, onToggle, tags, catalog, onDetach,
  settingsOpen, onSettings, picked, onPick, onDepth, onCollapse }: Props) {
  const editor = useRef<HTMLDivElement>(null);
  const finished = useRef(false);
  const touch = useRef(false);
  const mode = focus?.mode;
  const text = displayText(block);
  const [issue, setIssue] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [suggest, setSuggest] = useState<Suggestion | null>(null);
  const [chips, setChips] = useState<{ element: HTMLSpanElement; preset: MemoPreset }[]>([]);
  const Icon = block.type === 'event' ? iconOption(block.icon)?.Icon : undefined;

  function suggestionQuery() {
    const selection = window.getSelection();
    const node = selection?.focusNode;
    if (!selection?.isCollapsed || !(node instanceof Text) || !editor.current?.contains(node)) return null;
    const offset = selection.focusOffset;
    const prefix = node.data.slice(0, offset);
    const memo = block.type === 'memo' && MEMO_TRIGGER.exec(prefix);
    const query = memo ? memo[1] : TAG_TRIGGER.exec(prefix)?.[2];
    if (query === undefined) return null;
    const range = document.createRange();
    range.setStart(node, offset - query.length - 1);
    range.setEnd(node, offset);
    return { query, range, memo, node, offset };
  }

  function refreshSuggest() {
    const node = editor.current;
    if (!node || readOnly) return setSuggest(null);
    const trigger = suggestionQuery();
    if (!trigger) return setSuggest(null);
    const query = trigger.query.normalize('NFC').toLowerCase();
    const source = trigger.memo ? MEMO_PRESETS : catalog;
    const matches = source.map(item => ({ item, name: item.name.normalize('NFC').toLowerCase() }))
      .filter(item => item.name.includes(query))
      .sort((a, b) => Number(b.name.startsWith(query)) - Number(a.name.startsWith(query)));
    if (!matches.length || (!trigger.memo && matches.length === 1 && matches[0].name === query)) return setSuggest(null);

    trigger.range.collapse(false);
    const caret = trigger.range.getBoundingClientRect();
    const rect = caret.height ? caret : node.getBoundingClientRect();
    const options = matches.map(match => match.item);
    setSuggest(previous => ({
      options, query, x: rect.left, y: rect.bottom + SUGGEST_GAP,
      index: previous?.query === query ? Math.min(previous.index, options.length - 1) : 0,
    }));
  }

  function acceptSuggest(item: Tag | MemoPreset) {
    const trigger = suggestionQuery();
    const selection = window.getSelection();
    if (!trigger || !selection || readOnly) return setSuggest(null);
    const { range, node, offset, memo } = trigger;
    if (memo) {
      // 토큰 중간에서 확정해도 뒤쪽 글자와 닫는 괄호가 중복되지 않게 한다.
      const suffix = /^[\p{L}\p{M}\p{N}_-]*\]?/u.exec(node.data.slice(offset))![0];
      range.setEnd(node, offset + suffix.length);
    }
    selection.removeAllRanges();
    selection.addRange(range);
    const replacement = memo ? '[' + item.name + ']' : '#' + item.name + ' ';
    // 브라우저의 실행 취소 기록에 자동완성 교체를 남긴다.
    if (!document.execCommand?.('insertText', false, replacement)) {
      range.deleteContents();
      const node = document.createTextNode(replacement);
      range.insertNode(node);
      selection.collapse(node, node.length);
    }
    setSuggest(null);
  }

  function validate() {
    if (block.type !== 'timeline' || mode !== 'edit' || !editor.current) return true;
    const problem = timelineProblem(extractTags(readEditorText(editor.current)).text);
    if (!problem) return true;
    setIssue(problem);
    setAttempt(value => value + 1);
    return false;
  }

  useEffect(() => {
    if (mode !== 'edit') return;
    function leavePage(event: BeforeUnloadEvent) {
      const node = editor.current;
      if (node && !finished.current && readEditorText(node) !== text) {
        event.preventDefault(); event.returnValue = '';
      }
    }
    function background() {
      if (document.visibilityState === 'hidden') editor.current?.blur();
    }
    window.addEventListener('beforeunload', leavePage);
    document.addEventListener('visibilitychange', background);
    return () => {
      window.removeEventListener('beforeunload', leavePage);
      document.removeEventListener('visibilitychange', background);
    };
  }, [mode, text]);

  useEffect(() => {
    if (mode !== 'edit' || block.type !== 'timeline' || settingsOpen) return;
    function guard(event: Event) {
      if (event.target instanceof Element && !event.target.closest('#tag-suggest') && !editor.current?.contains(event.target) && !validate()) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    const events = ['pointerdown', 'click', 'contextmenu'];
    events.forEach(name => document.addEventListener(name, guard, true));
    return () => events.forEach(name => document.removeEventListener(name, guard, true));
  }, [mode, block.type, settingsOpen]);

  useLayoutEffect(() => {
    const node = editor.current;
    if (!node || exiting) return;
    if (mode === 'edit') {
      finished.current = false;
      flattenKeepingCaret(node);
      if (chips.length) setChips([]);
      return;
    }
    if (block.type === 'timeline' && block.start && block.end) {
      const chip = document.createElement('span');
      chip.className = styles.timeChip;
      chip.textContent = block.start + ' ~ ' + block.end;
      const separator = document.createElement('span');
      separator.className = styles.timeSeparator;
      separator.textContent = ' | ';
      node.replaceChildren(chip, separator, document.createTextNode(block.text));
      return;
    }
    const display = editorText(text);
    if (block.type === 'memo' && display.includes('[')) {
      const parts = document.createDocumentFragment();
      const next: typeof chips = [];
      let cursor = 0;
      for (const match of display.matchAll(/\[([^\[\]\n]+)\]/g)) {
        const preset = MEMO_PRESETS.find(item => item.name === match[1]);
        if (!preset) continue;
        const element = document.createElement('span');
        element.className = styles.memoChip;
        element.dataset.tooltip = preset.name;
        element.setAttribute('aria-label', preset.name);
        element.setAttribute('role', 'img');
        // 편집 전환 시 textContent와 커서 위치가 원문과 일치해야 한다.
        const token = document.createElement('span');
        token.hidden = true;
        token.textContent = match[0];
        element.append(token);
        parts.append(display.slice(cursor, match.index), element);
        next.push({ element, preset });
        cursor = match.index + match[0].length;
      }
      parts.append(display.slice(cursor));
      node.replaceChildren(parts);
      setChips(next);
      return;
    }
    if (chips.length) setChips([]);
    if (node.textContent !== display || node.childNodes.length > 1 || node.firstElementChild) node.textContent = display;
  }, [text, mode, exiting, block.type, block.start, block.end, block.text]);

  useLayoutEffect(() => {
    const node = editor.current;
    if (mode !== 'select' || !node) return;
    function startEditing() {
      if (node) flattenKeepingCaret(node);
      onFocus(editBlock(block, 'native'));
    }
    function beforeInput(event: InputEvent) {
      if (event.inputType.startsWith('insert')) startEditing();
      else event.preventDefault();
    }
    node.addEventListener('beforeinput', beforeInput);
    node.addEventListener('compositionstart', startEditing);
    return () => {
      node.removeEventListener('beforeinput', beforeInput);
      node.removeEventListener('compositionstart', startEditing);
    };
  }, [block, mode, onFocus]);

  function finish(action: Finish) {
    if (!editor.current || finished.current) return;
    // 키 입력으로 끝난 편집은 뒤따르는 blur에서 중복 저장하지 않는다.
    if (action !== 'cancel' && !validate()) {
      if (action === 'blur') queueMicrotask(() => editor.current?.focus());
      return;
    }
    setIssue('');
    finished.current = true;
    onFinish(block, readEditorText(editor.current), action);
  }

  useLayoutEffect(() => {
    if (!readOnly || mode !== 'edit' || finished.current) return;
    if (!validate()) finish('cancel');
    else finish('blur');
    editor.current?.blur();
  }, [readOnly]);

  function keyDown(event: ReactKeyEvent<HTMLDivElement>) {
    if (suggest && !usesNativeKeys(event.nativeEvent) && SUGGEST_KEYS.includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') setSuggest(null);
      else if (event.key === 'Enter' || event.key === 'Tab') acceptSuggest(suggest.options[suggest.index]);
      else {
        const step = event.key === 'ArrowUp' ? -1 : 1;
        const count = suggest.options.length;
        setSuggest({ ...suggest, index: (suggest.index + step + count) % count });
      }
      return;
    }
    if (event.key === 'Tab' && !validate()) {
      event.preventDefault();
      return;
    }
    if (readOnly) return;
    if (mode === 'edit' && block.type === 'checklist' && event.key === 'Tab' && !isCompositionKey(event.nativeEvent)
      && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      event.stopPropagation();
      onDepth(block, !event.shiftKey);
      return;
    }
    if (mode && block.type === 'checklist' && event.key === 'Enter' && event.ctrlKey
      && !event.altKey && !event.shiftKey && !event.metaKey && !isCompositionKey(event.nativeEvent)) {
      event.preventDefault();
      event.stopPropagation();
      onToggle(block);
      return;
    }
    if (mode !== 'edit' || usesNativeKeys(event.nativeEvent)) return;
    let action: Finish;
    switch (event.key) {
      case 'Enter': action = 'enter'; break;
      case 'Escape': action = 'cancel'; break;
      case 'ArrowLeft':
      case 'ArrowRight':
      case 'ArrowUp':
      case 'ArrowDown':
        if (!leavesEditor(event.currentTarget, event.key)) return;
        action = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? 'previous' : 'next';
        break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    finish(action);
  }

  return (
    <>
    <div className={styles.block} data-type={block.type} data-mode-style={mode}
      data-many-tags={tags.length >= 3 || undefined} data-picked={picked || undefined} data-invalid={Boolean(issue) || undefined}
      style={block.type === 'event' ? { ...(tags[0] ? tagStyle(tags[0].color) : {}), backgroundColor: eventColor(block.color) } : undefined}
      onMouseDownCapture={e => { if (!readOnly && e.button === 2) e.preventDefault(); }}
      onContextMenu={e => {
        if (readOnly) return;
        e.preventDefault();
        if (validate()) onSettings(block, mode === 'edit' && editor.current ? readEditorText(editor.current) : text, e.clientX, e.clientY);
      }}>
      {Icon && <Icon className={`planner-icon ${styles.eventIcon}`} aria-hidden="true" />}
      {block.type === 'checklist' && (
        <button type="button" role="checkbox" className={styles.check} aria-checked={Boolean(block.checked)}
          disabled={readOnly} aria-label="완료 전환" data-tooltip="완료 전환"
          onMouseDown={event => event.preventDefault()} onClick={() => onToggle(block)}>
          {block.checked && <Check size={10} strokeWidth={3} aria-hidden="true" />}
        </button>
      )}
      <div ref={editor} aria-invalid={Boolean(issue) || undefined}
        onInput={() => { if (issue) setIssue(''); refreshSuggest(); }}
        className={styles.editor} role="textbox" aria-label={SECTION_LABELS[block.type]}
        aria-autocomplete="list" aria-controls={suggest ? 'tag-suggest' : undefined}
        aria-activedescendant={suggest ? 'tag-option-' + suggest.index : undefined}
        data-type={block.type} data-checked={block.checked || undefined}
        aria-multiline="true" aria-readonly={readOnly} tabIndex={readOnly ? -1 : 0}
        data-placeholder={block.type === 'timeline' ? '09:00 ~ 10:00 할 일' : SECTION_LABELS[block.type] + ' 입력…'}
        onPointerDown={event => { touch.current = event.pointerType === 'touch'; }}
        onFocus={event => {
          if (!readOnly && !focus && event.currentTarget.matches(':focus-visible')) onFocus(selectBlock(block.date, block.type, block));
        }} contentEditable={focus && !readOnly ? 'plaintext-only' : false}
        data-block-id={block.id} data-mode={mode} data-armed={mode === 'select' ? '' : undefined}
        onKeyDown={keyDown}
        onKeyUp={event => { if (!SUGGEST_KEYS.includes(event.key)) refreshSuggest(); }}
        onMouseUp={refreshSuggest}
        onBlur={() => {
          setSuggest(null);
          if (mode === 'edit' && !settingsOpen) finish('blur');
        }}
        onMouseDown={event => {
          if (readOnly || event.button !== 0) return;
          const picking = event.shiftKey || event.ctrlKey || event.metaKey;
          if (!picking && mode === 'edit') return;
          event.preventDefault();
          if (picking && mode === 'edit' && !validate()) return;
          if ((document.activeElement !== event.currentTarget || (picking && mode === 'edit')) && document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
          }
          if (picking) { onPick(block, event.shiftKey); return; }
          if (!touch.current && mode !== 'select') { onFocus(selectBlock(block.date, block.type, block)); return; }
          const offset = clickedOffset(event.currentTarget, event.clientX, event.clientY);
          onFocus(editBlock(block, offset ?? 'end'));
        }}
      />
      {onCollapse && <button type="button" className={styles.collapse} aria-expanded={!block.collapsed}
        aria-label={block.collapsed ? '하위 항목 펼치기' : '하위 항목 접기'} onClick={onCollapse}>
        <ChevronRight className="planner-icon" />
      </button>}
      {tags.length > 0 && (
        <div className={`${tagStyles.dots} ${styles.blockTags}`}>
          {tags.map(tag => (
            <button type="button" key={tag.id} className={tagStyles.dot} style={tagStyle(tag.color)}
              data-tooltip={tag.name} aria-label={tag.name + ' 태그 떼기'} tabIndex={-1}
              disabled={readOnly} onMouseDown={event => event.preventDefault()} onClick={() => onDetach(tag.id)}>
              <X size={10} strokeWidth={3} aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      {!readOnly && <button type="button" className={styles.blockMenu} aria-label={SECTION_LABELS[block.type] + ' 설정'} aria-haspopup="dialog" aria-expanded={settingsOpen} data-tooltip="블록 설정"
        onMouseDown={event => event.preventDefault()} onClick={event => {
          if (!validate()) return;
          const box = event.currentTarget.getBoundingClientRect();
          onSettings(block, mode === 'edit' && editor.current ? readEditorText(editor.current) : text, box.left, box.bottom + 4);
        }}><Ellipsis size={14} /></button>}
    </div>
    {issue && <div key={attempt} role="alert" className={styles.timeError}>{issue}</div>}
    {chips.map(({ element, preset }) => createPortal(<preset.Icon className="planner-icon" aria-hidden="true" />, element))}
    {suggest && <TagSuggest options={suggest.options} index={suggest.index} x={suggest.x} y={suggest.y} onPick={acceptSuggest} />}
    </>
  );
}
