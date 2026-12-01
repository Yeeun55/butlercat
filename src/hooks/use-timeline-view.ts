import { useNumberSetting } from './use-number-setting';

export function useTimelineView() {
  return useNumberSetting('timeline-view', 0);
}
