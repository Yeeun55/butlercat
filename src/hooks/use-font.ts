import { useLayoutEffect } from 'react';
import { FONTS } from '../utils/fonts';
import { useNumberSetting } from './use-number-setting';

export function useFont() {
  const [stored, save] = useNumberSetting('font', 0);
  const index = FONTS[stored] ? stored : 0;
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--font-body', FONTS[index].family);
  }, [index]);
  return [index, save] as const;
}
