import { CakeIcon, CircleCheckIcon, File02Icon, HeartIcon, PartyIcon, SmileDizzyIcon, SmileIcon, StarIcon, WorkIcon } from '../components/icons';

export const ICON_OPTIONS = [
  { id: 'heart', name: '하트', Icon: HeartIcon },
  { id: 'cake', name: '케이크', Icon: CakeIcon },
  { id: 'party', name: '파티', Icon: PartyIcon },
  { id: 'smile', name: '웃음', Icon: SmileIcon },
  { id: 'smile-dizzy', name: '어지러움', Icon: SmileDizzyIcon },
  { id: 'file', name: '파일', Icon: File02Icon },
  { id: 'work', name: '업무', Icon: WorkIcon },
  { id: 'star', name: '별', Icon: StarIcon },
  { id: 'check', name: '체크', Icon: CircleCheckIcon },
];

const legacyIcons = new Map([
  ['calendar', 'file'], ['flag', 'check'], ['coffee', 'cake'], ['pin', 'star'],
  ['study', 'file'], ['people', 'smile'], ['home', 'heart'],
]);

export function iconOption(value?: string) {
  if (!value) return undefined;
  const id = legacyIcons.get(value) ?? value;
  return ICON_OPTIONS.find(option => option.id === id) ?? ICON_OPTIONS.find(option => option.id === 'star');
}

export const EVENT_COLORS = [
  { name: '파랑', value: '#ebf3fd' }, { name: '초록', value: '#eaf6ee' },
  { name: '주황', value: '#fdf1e5' }, { name: '분홍', value: '#fcf0f5' },
  { name: '보라', value: '#f3eefb' }, { name: '노랑', value: '#fcf6df' },
];

const OLD_COLORS = new Map(['#e3eefa', '#e3f1e6', '#fbe9d7', '#f9e3ee', '#ece4f7', '#f8efc9']
  .map((color, i) => [color, EVENT_COLORS[i].value]));

export function eventColor(color?: string) {
  return color ? OLD_COLORS.get(color.toLowerCase()) ?? color : undefined;
}
