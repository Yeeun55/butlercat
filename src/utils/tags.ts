import type { CSSProperties } from 'react';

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
