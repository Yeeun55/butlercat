import type { CSSProperties } from 'react';

// 숫자키 1~5가 태그 필터와 하나씩 대응한다.
export const MAX_TAGS = 5;
export const TAG_LIMIT_MESSAGE = `태그는 ${MAX_TAGS}개까지 만들 수 있어요.`;
export const TAG_COLORS = ['blue', 'green', 'orange', 'pink', 'purple', 'yellow'] as const;

export function tagStyle(color: string): CSSProperties {
  return {
    '--tag-bg': `var(--tag-${color}-bg, var(--hover))`,
    '--tag-text': `var(--tag-${color}-text, var(--text))`,
    '--tag-dot': `var(--tag-${color}-dot, var(--muted))`,
  } as CSSProperties;
}

export function extractTags(input: string) {
  const names = new Set<string>();
  const text = input.split('\n').map(line => {
    const stripped = line.replace(/(^|\s)#([\p{L}\p{M}\p{N}_-]+)/gu, (_, _space, name: string) => {
      names.add(name.normalize('NFC'));
      return '';
    });
    return /^\s*#[\p{L}\p{M}\p{N}_-]/u.test(line) ? stripped.trimStart() : stripped;
  }).join('\n');
  return { text, names: [...names] };
}
