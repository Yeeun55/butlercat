import type { Range } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import { Decoration, EditorView, ViewPlugin, WidgetType, type DecorationSet, type ViewUpdate } from '@codemirror/view';
import styles from './day-note.module.css';

class TaskBox extends WidgetType {
  constructor(readonly marker: number, readonly checked: boolean, readonly disabled: boolean) { super(); }
  eq(other: TaskBox) { return this.marker === other.marker && this.checked === other.checked && this.disabled === other.disabled; }
  private showState(box: HTMLInputElement) {
    box.checked = this.checked; box.disabled = this.disabled;
    box.setAttribute('aria-label', this.checked ? '할 일 완료 취소' : '할 일 완료');
  }
  updateDOM(dom: HTMLElement, _view: EditorView, previous: TaskBox) {
    if (!(dom instanceof HTMLInputElement) || previous.marker !== this.marker) return false;
    this.showState(dom);
    return true;
  }
  toDOM(view: EditorView) {
    const box = document.createElement('input');
    box.type = 'checkbox'; box.className = styles.taskBox;
    this.showState(box);
    box.addEventListener('change', () => {
      if (view.state.readOnly || !/^\[[ xX]\]$/.test(view.state.sliceDoc(this.marker, this.marker + 3))) return;
      view.dispatch({ changes: { from: this.marker + 1, to: this.marker + 2, insert: box.checked ? 'x' : ' ' }, userEvent: 'input' });
    });
    return box;
  }
}

class Bullet extends WidgetType {
  toDOM() {
    const bullet = document.createElement('span');
    bullet.textContent = '•'; bullet.className = styles.bullet;
    return bullet;
  }
}
class Divider extends WidgetType {
  toDOM() {
    const line = document.createElement('span');
    line.setAttribute('role', 'separator'); line.className = styles.divider;
    return line;
  }
}

const bullet = new Bullet(), divider = new Divider();
const inlineTags: Record<string, string> = { StrongEmphasis: 'strong', Emphasis: 'em', Strikethrough: 's', InlineCode: 'code' };
const syntax = Decoration.mark({ class: styles.syntax });

function format(view: EditorView) {
  const { state, viewport } = view;
  const { doc } = state;
  const selection = state.selection.main;
  const caret = view.hasFocus && selection.empty && !state.readOnly ? selection.head : -1;
  const marks: Range<Decoration>[] = [];
  const atoms: Range<Decoration>[] = [];

  // Leave the source accessible at the caret. Only hidden syntax participates in atomic cursor movement.
  function token(from: number, to: number, widget?: WidgetType, reveal = false) {
    if (to <= from) return;
    if (reveal || (from <= caret && caret < to)) { marks.push(syntax.range(from, to)); return; }
    const replacement = Decoration.replace({ widget }).range(from, to);
    marks.push(replacement); atoms.push(replacement);
  }
  function lines(from: number, to: number, decoration: Decoration) {
    const first = doc.lineAt(Math.max(from, viewport.from)).number;
    const last = doc.lineAt(Math.min(to, viewport.to)).number;
    for (let n = first; n <= last; n++) marks.push(decoration.range(doc.line(n).from));
  }
  function afterSpace(pos: number) { return /[ \t]/.test(state.sliceDoc(pos, pos + 1)) ? pos + 1 : pos; }

  syntaxTree(state).iterate({ from: viewport.from, to: viewport.to, enter(ref) {
    const { name, from, to, node } = ref;
    const heading = /^(ATX|Setext)Heading([1-6])$/.exec(name);
    if (heading) {
      const markers = node.getChildren('HeaderMark');
      const first = markers[0];
      const end = heading[1] === 'Setext' && first ? Math.max(from, first.from - 1) : to;
      lines(from, end, Decoration.line({ class: styles.heading, attributes: { role: 'heading', 'aria-level': heading[2] } }));
      for (const mark of markers) {
        const prefix = mark.from === from;
        const until = prefix ? afterSpace(mark.to) : mark.to;
        if (!prefix || until > mark.to) token(mark.from, until);
      }
      return;
    }
    const tagName = inlineTags[name];
    if (tagName) {
      const open = node.firstChild, close = node.lastChild;
      if (open && close && open.to < close.from) {
        marks.push(Decoration.mark({ tagName }).range(open.to, close.from));
        const editing = from < caret && caret < to;
        token(open.from, open.to, undefined, editing); token(close.from, close.to, undefined, editing);
      }
      return;
    }
    if (name === 'TaskMarker') {
      const task = node.parent!;
      const listMark = task.parent?.getChild('ListMark');
      // A Markdown list item can start on the line before its task. Keep that newline editable.
      const start = listMark && listMark.from >= doc.lineAt(from).from ? listMark.from : from;
      const checked = state.sliceDoc(from + 1, from + 2).toLowerCase() === 'x';
      token(start, to, new TaskBox(from, checked, state.readOnly));
      if (checked && to < task.to) marks.push(Decoration.mark({ class: styles.done }).range(to, task.to));
      return;
    }
    if (name === 'ListMark' && node.parent?.parent?.name === 'BulletList') {
      const task = node.parent.getChild('Task');
      if ((!task || task.from > doc.lineAt(from).to) && afterSpace(to) > to) token(from, to, bullet);
      return;
    }
    if (name === 'Blockquote') lines(from, to, Decoration.line({ class: styles.quote }));
    if (name === 'QuoteMark') token(from, afterSpace(to));
    if (name === 'HorizontalRule') token(from, to, divider);
    if (name === 'FencedCode' || name === 'CodeBlock') {
      lines(from, to, Decoration.line({ class: styles.codeBlock }));
      for (const fence of node.getChildren('CodeMark')) {
        const line = doc.lineAt(fence.from);
        token(fence.from, fence.to, undefined, caret >= line.from && caret <= line.to);
      }
      return false;
    }
    if (name === 'Link' || name === 'Autolink') {
      const url = node.getChild('URL'), brackets = node.getChildren('LinkMark');
      if (!url || brackets.length < 2 || doc.lineAt(from).to < to) return;
      const href = state.sliceDoc(url.from, url.to).replace(/^<|>$/g, '');
      if (!/^(?:https?:\/\/|mailto:)/i.test(href)) return;
      const start = brackets[0].to, end = brackets[1].from;
      if (end <= start) return;
      marks.push(Decoration.mark({ tagName: 'a', attributes: { href, target: '_blank', rel: 'noopener noreferrer' } }).range(start, end));
      const editing = from < caret && caret < to;
      token(from, start, undefined, editing); token(end, to, undefined, editing);
    }
  } });
  return { decorations: Decoration.set(marks, true), atoms: Decoration.set(atoms, true) };
}

const plugin = ViewPlugin.fromClass(class {
  preview: { decorations: DecorationSet; atoms: DecorationSet };
  constructor(view: EditorView) { this.preview = format(view); }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged || update.selectionSet || update.focusChanged ||
      update.state.readOnly !== update.startState.readOnly || syntaxTree(update.state) !== syntaxTree(update.startState)) {
      this.preview = format(update.view);
    }
  }
}, { decorations: value => value.preview.decorations });

export const markdownFormatting = [
  plugin, EditorView.atomicRanges.of(view => view.plugin(plugin)?.preview.atoms ?? Decoration.none),
  EditorView.domEventHandlers({ click(event, view) {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (link && !view.state.readOnly) {
      event.preventDefault();
      if (event.metaKey || event.ctrlKey) window.open(link.href, '_blank', 'noopener,noreferrer');
    }
  } }),
];
