import { useLayoutEffect } from 'react';
import { useNumberSetting } from './use-number-setting';

export function useBetweenInsert() {
  const [value, save] = useNumberSetting('between-insert', 1);
  useLayoutEffect(() => { document.documentElement.toggleAttribute('data-no-between-insert', value === 0); }, [value]);
  return [value !== 0, (enabled: boolean) => save(Number(enabled))] as const;
}
