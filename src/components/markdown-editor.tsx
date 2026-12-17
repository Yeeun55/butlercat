import { useLayoutEffect, useRef } from 'react';
import { Compartment, EditorState, Transaction } from '@codemirror/state';
import { EditorView, keymap, placeholder as placeholderText } from '@codemirror/view';
import { indentUnit } from '@codemirror/language';
import { history, historyKeymap, indentLess, indentMore, insertNewlineAndIndent, insertTab, standardKeymap } from '@codemirror/commands';
import { deleteMarkupBackward, insertNewlineContinueMarkupCommand, markdownLanguage } from '@codemirror/lang-markdown';
import styles from './day-note.module.css';
import { markdownFormatting } from './markdown-formatting';

const continueMarkup = insertNewlineContinueMarkupCommand({ nonTightLists: false });
const bindings = keymap.of([
  { key: 'Enter', run: continueMarkup },
  { key: 'Backspace', run: deleteMarkupBackward },
  { key: 'Tab', shift: indentLess, run: view => {
    const range = view.state.selection.main;
    return !range.empty || /^\s*(?:[-+*]|\d+[.)])\s/.test(view.state.doc.lineAt(range.head).text) ? indentMore(view) : insertTab(view);
  } },
  { key: 'Escape', stopPropagation: true, run: view => { view.contentDOM.blur(); return true; } },
  ...historyKeymap,
  // The workspace handles Ctrl+K for search, including on Mac.
  ...standardKeymap.filter(binding => binding.key !== 'Ctrl-k' && binding.mac !== 'Ctrl-k'),
]);

const markdownInput = EditorView.domEventHandlers({ beforeinput(event, view) {
  if (!event.cancelable || event.isComposing || view.compositionStarted) return false;
  const { state } = view;
  const range = state.selection.main;
  // Replacing several rendered lines through the DOM can leave a trailing line break.
  if (event.inputType === 'insertText' && event.data !== null && !range.empty && state.doc.lineAt(range.from).to < range.to) {
    view.dispatch(state.replaceSelection(event.data), { userEvent: 'input.type', scrollIntoView: true });
    return true;
  }
  // An EditContext keyboard can send the next character before deferred Enter is replayed.
  if (!('editContext' in view.contentDOM) || !view.contentDOM.editContext) return false;
  if (event.inputType === 'insertParagraph') return continueMarkup(view) || insertNewlineAndIndent(view);
  if (event.inputType === 'insertLineBreak') return insertNewlineAndIndent(view);
  return false;
} });

function editingMode({ readOnly, label, placeholder }: MarkdownEditorProps) {
  return [
    EditorState.readOnly.of(Boolean(readOnly)), EditorView.editable.of(!readOnly),
    EditorView.contentAttributes.of(readOnly ? { 'aria-label': label, tabindex: '0' } : {
      'aria-label': label, spellcheck: 'true',
      'aria-description': '마크다운 입력, Tab으로 들여쓰기, Esc로 편집 영역에서 나가기',
    }),
    readOnly ? [] : [bindings, markdownInput, placeholderText(placeholder)],
  ];
}

// Patch the changed range so a cloud update outside the caret preserves selection and undo history.
function receiveText(view: EditorView, text: string) {
  const next = text.replace(/\r\n?/g, '\n');
  const old = view.state.doc.toString();
  if (old === next) return;
  let from = 0, oldEnd = old.length, newEnd = next.length;
  while (from < oldEnd && from < newEnd && old[from] === next[from]) from++;
  while (oldEnd > from && newEnd > from && old[oldEnd - 1] === next[newEnd - 1]) { oldEnd--; newEnd--; }
  view.dispatch({ changes: { from, to: oldEnd, insert: next.slice(from, newEnd) },
    annotations: [Transaction.remote.of(true), Transaction.addToHistory.of(false)] });
}

interface MarkdownEditorProps {
  label: string;
  placeholder: string;
  text: string;
  onChange: (text: string) => void;
  readOnly?: boolean;
  dayEssay?: boolean;
}

export function MarkdownEditor(props: MarkdownEditorProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const deferredText = useRef<string | null>(null);
  const latest = useRef(props);
  const mode = useRef<Compartment | null>(null);
  useLayoutEffect(() => { latest.current = props; });

  useLayoutEffect(() => {
    const parent = host.current!;
    const access = new Compartment();
    mode.current = access;
    let compositionFrame = 0;
    function finishComposition() {
      if (deferredText.current === null) return;
      cancelAnimationFrame(compositionFrame);
      compositionFrame = requestAnimationFrame(() => {
        if (!view.compositionStarted && deferredText.current !== null) {
          receiveText(view, deferredText.current);
          deferredText.current = null;
        }
      });
    }
    const view = new EditorView({
      parent,
      doc: latest.current.text,
      extensions: [
        markdownLanguage, markdownFormatting, history(), EditorView.lineWrapping,
        EditorState.tabSize.of(4), indentUnit.of('\t'), access.of(editingMode(latest.current)),
        EditorView.updateListener.of(update => {
          if (update.docChanged && update.transactions.some(tr => tr.docChanged && !tr.annotation(Transaction.remote))) {
            deferredText.current = null;
            latest.current.onChange(update.state.doc.toString());
          }
        }),
        EditorView.domEventObservers({ compositionend: finishComposition, blur: finishComposition }),
      ],
    });
    editor.current = view;
    return () => {
      cancelAnimationFrame(compositionFrame);
      editor.current = null; mode.current = null;
      view.destroy();
    };
  }, []);

  useLayoutEffect(() => {
    const view = editor.current;
    if (!view) return;
    if (view.compositionStarted) deferredText.current = props.text;
    else { deferredText.current = null; receiveText(view, props.text); }
  }, [props.text]);
  useLayoutEffect(() => {
    if (editor.current && mode.current) editor.current.dispatch({ effects: mode.current.reconfigure(editingMode(latest.current)) });
  }, [props.readOnly, props.label, props.placeholder]);

  useLayoutEffect(() => {
    const parent = host.current;
    const page = editor.current?.contentDOM;
    if (!props.dayEssay || !parent || !page) return;
    // 연속 일간 보기에서는 화면 대신 각 날짜의 시작점을 기준으로 높이를 맞춘다.
    const viewport = parent.closest<HTMLElement>('[data-period-scroll]');
    if (viewport) return;
    const measure = () => {
      const height = matchMedia('(max-width: 760px)').matches ? 180 :
        Math.max(160, innerHeight - page.getBoundingClientRect().top - 32);
      parent.style.setProperty('--note-min-height', height + 'px');
    };
    const observer = new ResizeObserver(measure);
    for (const sibling of parent.closest('section')?.children ?? []) {
      if (!sibling.contains(parent)) observer.observe(sibling);
    }
    measure();
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      parent.style.removeProperty('--note-min-height');
    };
  }, [props.dayEssay]);
  return <div ref={host} className={styles.note} data-markdown-editor="" />;
}
