import type { Block, SectionType } from '../db/database';

export const SECTION_LABELS: Record<SectionType, string> = {
  event: '일정', checklist: '체크리스트', timeline: '타임라인', memo: '메모',
};

// 화면에서 글자만 복사하면 구분선(|)이 빠져 종료 시각과 내용이 붙을 수 있다.
const TIME_RANGE = /^\s*(\d{1,2}:\d{2}|\d{1,4})(?:시)?[ \t]*[-~][ \t]*(\d{1,2}:\d{2}(?!\d)|\d{1,4}(?=시?(?:\s|\||$)))(?:시)?[ \t]*(?:\|[ \t]*)?([\s\S]*)$/;
const FIELD_WIDTH = 2;
const HOURS_PER_DAY = 24;
const MINUTES_PER_HOUR = 60;

function clockTime(value: string, isEnd: boolean): string | null {
  const [hours, minutes = '00'] = value.includes(':') ? value.split(':')
    : value.length > FIELD_WIDTH ? [value.slice(0, -FIELD_WIDTH), value.slice(-FIELD_WIDTH)] : [value];
  if (isEnd && Number(hours) === HOURS_PER_DAY && Number(minutes) === 0) return '24:00';
  if (Number(hours) >= HOURS_PER_DAY || Number(minutes) >= MINUTES_PER_HOUR) return null;
  return hours.padStart(FIELD_WIDTH, '0') + ':' + minutes;
}

export function rangeProblem(start: string, end: string): string {
  if (!start && !end) return '';
  if (!/^\d{1,2}:\d{2}$/.test(start) || !/^\d{1,2}:\d{2}$/.test(end)) return '시작과 종료 시간을 HH:mm으로 입력해 주세요.';
  const from = clockTime(start, false);
  const to = clockTime(end, true);
  if (!from || !to) return '유효한 시와 분을 입력해 주세요.';
  return from < to ? '' : '종료 시간을 시작 시간보다 늦게 설정해 주세요.';
}

export function timelineProblem(input: string): string {
  const match = TIME_RANGE.exec(input);
  if (!match) return input.trim() ? '"09:00 ~ 10:00 할 일"처럼 시간 범위를 먼저 입력해 주세요.' : '';
  const start = clockTime(match[1], false);
  const end = clockTime(match[2], true);
  return start && end ? rangeProblem(start, end) : '유효한 시와 분을 입력해 주세요.';
}

export function savedContent<T extends Pick<Block, 'type' | 'text' | 'start' | 'end'>>(block: T, input: string): T {
  if (block.type !== 'timeline') return { ...block, text: input };
  const match = TIME_RANGE.exec(input);
  if (match) {
    const start = clockTime(match[1], false);
    const end = clockTime(match[2], true);
    if (start && end) return { ...block, start, end, text: match[3] };
  }
  const updated = { ...block, text: input };
  delete updated.start;
  delete updated.end;
  return updated;
}

export function displayText(block: Block): string {
  return block.type === 'timeline' && block.start && block.end
    ? `${block.start} ~ ${block.end} | ${block.text}` : block.text;
}

export function compareInSection(a: Block, b: Block): number {
  if (a.type === 'timeline' && a.start !== b.start) {
    if (!a.start) return 1;
    if (!b.start) return -1;
    return a.start.localeCompare(b.start);
  }
  return a.order - b.order;
}
