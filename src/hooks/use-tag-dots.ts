import { useLayoutEffect } from 'react';
import { useNumberSetting } from './use-number-setting';

export function useTagDots() {
  const [value, save] = useNumberSetting('show-tag-dots', 1);
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute('data-hide-tag-dots', value === 0);
  }, [value]);
  return [value !== 0, (show: boolean) => save(Number(show))] as const;
}
