import { BookOpen, Dumbbell, House, ShoppingCart, Users, BriefcaseBusiness, CalendarDays, Coffee, Flag, Heart, MapPin, Star } from 'lucide-react';

export const EVENT_ICONS = [
  { id: 'calendar', name: '달력', Icon: CalendarDays },
  { id: 'work', name: '업무', Icon: BriefcaseBusiness },
  { id: 'flag', name: '목표', Icon: Flag },
  { id: 'coffee', name: '휴식', Icon: Coffee },
  { id: 'pin', name: '장소', Icon: MapPin },
  { id: 'star', name: '별', Icon: Star },
  { id: 'heart', name: '하트', Icon: Heart },
];

export const EVENT_COLORS = [
  { name: '파랑', value: '#ebf3fd' }, { name: '초록', value: '#eaf6ee' },
  { name: '주황', value: '#fdf1e5' }, { name: '분홍', value: '#fcf0f5' },
  { name: '보라', value: '#f3eefb' }, { name: '노랑', value: '#fcf6df' },
];

export const TAG_ICONS = [...EVENT_ICONS,
  { id: 'home', name: '집', Icon: House },
  { id: 'study', name: '공부', Icon: BookOpen },
  { id: 'exercise', name: '운동', Icon: Dumbbell },
  { id: 'shopping', name: '쇼핑', Icon: ShoppingCart },
  { id: 'people', name: '사람', Icon: Users },
];

const OLD_COLORS = new Map(['#e3eefa', '#e3f1e6', '#fbe9d7', '#f9e3ee', '#ece4f7', '#f8efc9']
  .map((color, i) => [color, EVENT_COLORS[i].value]));

export function eventColor(color?: string) {
  return color ? OLD_COLORS.get(color.toLowerCase()) ?? color : undefined;
}
