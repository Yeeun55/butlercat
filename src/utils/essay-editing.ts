export interface TextEdit {
  from: number;
  to: number;
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

export type LineStyle = 'heading' | 'bullet' | 'number' | 'todo' | 'quote';

const PREFIX = /^([ \t]*)(#{1,3} |> |[-*] \[[ xX]\] |[-*] |\d+\. )?/;
const INDENT = '\t';
const OUTDENT = /^(\t| {1,4})/;

function replace(from: number, to: number, text: string, start = from + text.length, end = start): TextEdit {
  return { from, to, text, selectionStart: start, selectionEnd: end };
}

function linesAt(value: string, start: number, end: number) {
  const from = value.slice(0, start).lastIndexOf('\n') + 1;
  const last = end > start && value[end - 1] === '\n' ? end - 1 : end;
  const newline = value.indexOf('\n', last);
  const to = newline < 0 ? value.length : newline;
  return { from, to, lines: value.slice(from, to).split('\n') };
}

function lineEdit(from: number, to: number, text: string, start: number, end: number) {
  if (start !== end) return replace(from, to, text, from, from + text.length);
  const caret = Math.min(from + text.length, Math.max(from, start + text.length - (to - from)));
  return replace(from, to, text, caret);
}

function styleOf(marker: string): LineStyle | undefined {
  if (marker.startsWith('#')) return 'heading';
  if (marker.startsWith('>')) return 'quote';
  if (marker.includes('[')) return 'todo';
  if (/^\d/.test(marker)) return 'number';
  if (marker) return 'bullet';
}

export function toggleLineStyle(value: string, start: number, end: number, style: LineStyle) {
  const { from, to, lines } = linesAt(value, start, end);
  const targets = lines.map(line => {
    const [prefix, indent, marker = ''] = PREFIX.exec(line)!;
    return { line, indent, marker, body: line.slice(prefix.length), skip: lines.length > 1 && !line.trim() };
  });
  const remove = targets.every(target => target.skip || styleOf(target.marker) === style);
  let index = 0;
  const text = targets.map(({ line, indent, body, skip }) => {
    if (skip) return line;
    const markers = { heading: '## ', bullet: '- ', number: ++index + '. ', todo: '- [ ] ', quote: '> ' };
    return indent + (remove ? '' : markers[style]) + body;
  }).join('\n');
  return lineEdit(from, to, text, start, end);
}

export function insertDivider(value: string, start: number) {
  const { to } = linesAt(value, start, start);
  return replace(to, to, '\n---\n');
}

export function indentLines(value: string, start: number, end: number, outdent: boolean) {
  const { from, to, lines } = linesAt(value, start, end);
  const marker = PREFIX.exec(lines[0])![2] ?? '';
  if (!outdent && lines.length === 1 && !['bullet', 'todo', 'number'].includes(styleOf(marker) ?? '')) {
    return replace(start, end, INDENT);
  }
  const text = lines.map(line => outdent ? line.replace(OUTDENT, '') : INDENT + line).join('\n');
  return lineEdit(from, to, text, start, end);
}

export function continueList(value: string, start: number, end: number): TextEdit | null {
  if (start !== end) return null;
  const { from, to, lines: [line] } = linesAt(value, start, end);
  const [prefix, indent, marker] = PREFIX.exec(line)!;
  if (!marker || marker.startsWith('#') || start < from + prefix.length) return null;
  if (!line.slice(prefix.length).trim()) return replace(from, to, '');
  const next = /^\d/.test(marker) ? (parseInt(marker, 10) + 1) + '. ' : marker.replace(/\[[xX]\]/, '[ ]');
  return replace(start, end, '\n' + indent + next);
}
