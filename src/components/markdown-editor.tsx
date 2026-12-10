import { useLayoutEffect, useRef, useState } from 'react';
import { Heading, List, ListOrdered, ListTodo, Quote, Minus, Eye, PencilLine } from 'lucide-react';
import { toggleLineStyle, indentLines, insertDivider, continueList, type TextEdit } from '../utils/essay-editing';
import { EssayView } from './essay-view';
import styles from './day-note.module.css';

const TOOLS = [
  ['heading', '제목', Heading], ['bullet', '글머리 목록', List], ['number', '번호 목록', ListOrdered],
  ['todo', '할 일 목록', ListTodo], ['quote', '인용', Quote], ['divider', '구분선', Minus],
] as const;

interface Props {
  label: string;
  placeholder: string;
  text: string;
  onChange: (text: string) => void;
  readOnly?: boolean;
}

export function MarkdownEditor({ label, text, onChange, readOnly, placeholder }: Props) {
  const [preview, setPreview] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const showPreview = readOnly || preview;
  useLayoutEffect(() => {
    const node = field.current;
    if (!node) return;
    function size() {
      if (!node) return;
      node.style.height = '0';
      node.style.height = node.scrollHeight + 'px';
    }
    size();
    let width = node.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== node.clientWidth) { width = node.clientWidth; size(); }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [text, showPreview]);

  function apply(edit: TextEdit) {
    const node = field.current;
    if (!node) return;
    node.focus();
    if (node.value.slice(edit.from, edit.to) !== edit.text) {
      node.setSelectionRange(edit.from, edit.to);
      if (!document.execCommand(edit.text ? 'insertText' : 'delete', false, edit.text)) {
        node.setRangeText(edit.text, edit.from, edit.to);
        onChange(node.value);
      }
    }
    node.setSelectionRange(edit.selectionStart, edit.selectionEnd);
  }

  return <div className={styles.note}>
    {!readOnly && <div className={styles.toolbar} role="toolbar" aria-label={label + ' 서식'}>
      {!preview && TOOLS.map(([style, title, Icon]) => <button type="button" key={style} aria-label={title} title={title}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          const node = field.current;
          if (node) apply(style === 'divider' ? insertDivider(node.value, node.selectionStart)
            : toggleLineStyle(node.value, node.selectionStart, node.selectionEnd, style));
        }}><Icon size={16} /></button>)}
      <button type="button" className={styles.preview} aria-pressed={preview} onClick={() => setPreview(!preview)}>
        {preview ? <PencilLine size={14} /> : <Eye size={15} />}{preview ? '편집' : '미리보기'}
      </button>
    </div>}
    {showPreview ? <EssayView text={text} label={label + ' 미리보기'} /> :
      <textarea ref={field} aria-label={label} aria-description="Tab으로 들여쓰기, Esc로 편집 영역에서 나가기" placeholder={placeholder} value={text}
        onChange={event => onChange(event.target.value)} onKeyDown={event => {
          if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
          const { value, selectionStart, selectionEnd } = event.currentTarget;
          if (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey) {
            event.preventDefault(); apply(indentLines(value, selectionStart, selectionEnd, event.shiftKey));
          } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
            const edit = continueList(value, selectionStart, selectionEnd);
            if (edit) { event.preventDefault(); apply(edit); }
          } else if (event.key === 'Escape') {
            event.preventDefault(); event.stopPropagation(); event.currentTarget.blur();
          }
        }} />}
  </div>;
}
