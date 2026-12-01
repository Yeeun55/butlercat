import { useNumberSetting } from './use-number-setting';

export function useReadOnly() {
  const [value, save] = useNumberSetting('read-only', 0);
  return [value === 1, (readOnly: boolean) => save(Number(readOnly))] as const;
}
