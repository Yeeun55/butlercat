import { Fragment, type ReactNode } from 'react';

const INLINE = /(`[^`\n]+`|\*\*[^\n]+?\*\*|__[^\n]+?__|~~[^\n]+?~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>()]+)/gi;

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (i % 2 === 0) return part;
    if (part.startsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    if (part.startsWith('**') || part.startsWith('__')) return <strong key={i}>{inline(part.slice(2, -2))}</strong>;
    if (part.startsWith('~~')) return <del key={i}>{inline(part.slice(2, -2))}</del>;
    if (/^https?:\/\//i.test(part)) {
      return <a key={i} href={part} target="_blank" rel="noopener noreferrer">{part}</a>;
    }
    if (part.startsWith('[')) {
      const split = part.indexOf('](');
      return <a key={i} href={part.slice(split + 2, -1)} target="_blank" rel="noopener noreferrer">{part.slice(1, split)}</a>;
    }
    return <em key={i}>{inline(part.slice(1, -1))}</em>;
  });
}

const HEADING = /^(#{1,3})\s+(.*)$/;
const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TASK = /^\s*(?:-\s+)?\[([ xX])\]\s+(.*)$/;
const BULLET = /^\s*-\s+(.*)$/;
const NUMBER = /^\s*(\d+)\.\s+(.*)$/;
const QUOTE = /^>\s?/;
const FENCE = /^\s*```/;

function kind(line: string) {
  if (!line.trim()) return 'empty';
  if (FENCE.test(line)) return 'code';
  if (HEADING.test(line)) return 'heading';
  if (RULE.test(line)) return 'rule';
  if (QUOTE.test(line)) return 'quote';
  if (TASK.test(line)) return 'task';
  if (BULLET.test(line)) return 'bullet';
  if (NUMBER.test(line)) return 'number';
  return 'paragraph';
}

function withBreaks(lines: string[]) {
  return lines.map((line, i) => <Fragment key={i}>{i > 0 && <br />}{inline(line)}</Fragment>);
}

export function renderMarkdown(markdown: string): ReactNode[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const result: ReactNode[] = [];
  for (let i = 0; i < lines.length;) {
    const key = i;
    const line = lines[i++];
    const type = kind(line);
    if (type === 'empty') continue;
    if (type === 'code') {
      const body: string[] = [];
      while (i < lines.length && !FENCE.test(lines[i])) body.push(lines[i++]);
      if (i < lines.length) i++;
      result.push(<pre key={key}><code>{body.join('\n')}</code></pre>);
    } else if (type === 'heading') {
      const [, marks, title] = HEADING.exec(line)!;
      const Heading = (['h3', 'h4', 'h5'] as const)[marks.length - 1];
      result.push(<Heading key={key}>{inline(title)}</Heading>);
    } else if (type === 'rule') result.push(<hr key={key} />);
    else {
      const group = [line];
      while (i < lines.length && kind(lines[i]) === type) group.push(lines[i++]);
      if (type === 'quote') result.push(<blockquote key={key}>{withBreaks(group.map(item => item.replace(QUOTE, '')))}</blockquote>);
      else if (type === 'task') result.push(<ul key={key} data-tasks>{group.map((item, n) => {
        const [, mark, title] = TASK.exec(item)!;
        const done = mark.toLowerCase() === 'x';
        return <li key={n}><input type="checkbox" disabled checked={done} /> {done ? <del>{inline(title)}</del> : inline(title)}</li>;
      })}</ul>);
      else if (type === 'number') result.push(<ol key={key} start={Number(NUMBER.exec(line)![1])}>{group.map((item, n) =>
        <li key={n}>{inline(NUMBER.exec(item)![2])}</li>)}</ol>);
      else if (type === 'bullet') result.push(<ul key={key}>{group.map((item, n) =>
        <li key={n}>{inline(BULLET.exec(item)![1])}</li>)}</ul>);
      else result.push(<p key={key}>{withBreaks(group)}</p>);
    }
  }
  return result;
}
