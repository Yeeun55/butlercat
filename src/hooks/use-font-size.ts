import { useLayoutEffect } from 'react';
import { FONT_SIZES } from '../utils/fonts';
import { useNumberSetting } from './use-number-setting';

export function useFontSize() {
  const [stored, save] = useNumberSetting('font-size', 13);
  const size = FONT_SIZES.includes(stored) ? stored : 13;
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--font-size', size + 'px');
  }, [size]);
  return [size, save] as const;
}
