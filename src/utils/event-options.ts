import { BriefcaseBusiness, CalendarDays, Coffee, Flag, Heart, MapPin, Star } from 'lucide-react';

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
  { name: '파랑', value: '#e3eefa' }, { name: '초록', value: '#e3f1e6' },
  { name: '주황', value: '#fbe9d7' }, { name: '분홍', value: '#f9e3ee' },
  { name: '보라', value: '#ece4f7' }, { name: '노랑', value: '#f8efc9' },
];
