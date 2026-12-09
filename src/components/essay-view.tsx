import { Square, SquareCheck } from 'lucide-react';
import type { CSSProperties, Ref } from 'react';
import styles from './day-note.module.css';

const LINE = /^([ \t]*)(?:(#{1,3}) |(>) |[-*] \[([ xX])\] |([-*]) |(\d+)\. )?(.*)$/;
const INDENT_WIDTH = 4;

export function EssayView({ ref, text, minHeight }: { ref: Ref<HTMLDivElement>; text: string; minHeight: number }) {
  return <div ref={ref} className={styles.view} aria-label="에세이" style={{ minHeight }}>
    {text.split(/\r?\n/).map((line, index) => {
      if (/^(?:-{3,}|\*{3,})$/.test(line.trim())) return <hr key={index} />;
      const [, indent, heading, quote, todo, bullet, number, body] = LINE.exec(line)!;
      const style = { '--indent': indent.replaceAll('\t', ' '.repeat(INDENT_WIDTH)).length / INDENT_WIDTH } as CSSProperties;
      if (heading) return <div key={index} className={styles.heading} data-level={heading.length} style={style}>{body}</div>;
      if (quote) return <div key={index} className={styles.quote} style={style}>{body}</div>;
      if (todo || bullet || number) {
        const done = todo?.toLowerCase() === 'x';
        const Icon = done ? SquareCheck : Square;
        return <div key={index} className={styles.item} data-done={done || undefined} style={style}>
          <span className={styles.marker}>{todo ? <Icon className="planner-icon" aria-label={done ? '완료' : '미완료'} /> : bullet ? '•' : number + '.'}</span>
          <span>{body}</span>
        </div>;
      }
      return <div key={index} className={styles.line} style={style}>{body || '\u00a0'}</div>;
    })}
  </div>;
}
