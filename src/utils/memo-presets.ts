import { BiscuitIcon, EggFriedIcon, Pizza01Icon, RiceBowl01Icon, WeightScaleIcon } from '../components/icons';

export const MEMO_PRESETS = [
  { name: '아침', Icon: EggFriedIcon },
  { name: '점심', Icon: Pizza01Icon },
  { name: '저녁', Icon: RiceBowl01Icon },
  { name: '간식', Icon: BiscuitIcon },
  { name: '몸무게', Icon: WeightScaleIcon },
];

export type MemoPreset = typeof MEMO_PRESETS[number];
