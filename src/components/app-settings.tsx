import type { Habit } from '../db/database';
import { HabitSettings } from './habit-settings';
import { FONTS, FONT_SIZES } from '../utils/fonts';
import { noteHref, plannerHref, type PlannerRoute } from '../utils/routes';
import { AccountSettings } from './account-settings';
import { SettingsDialog } from './settings-dialog';
import styles from './block-settings.module.css';

interface Props {
  anchor: DOMRect;
  route: PlannerRoute;
  onSearch: () => void;
  readOnly: boolean;
  habits: Habit[];
  font: number;
  size: number;
  view: number;
  dots: boolean;
  between: boolean;
  onBetween: (enabled: boolean) => void;
  onFont: (index: number) => void;
  onSize: (px: number) => void;
  onView: (value: number) => void;
  onDots: (show: boolean) => void;
  onClose: () => void;
}

export function AppSettings(p: Props) {
  return <SettingsDialog label="앱 설정" x={p.anchor.right} y={p.anchor.bottom + 4} alignRight onClose={p.onClose}>
    <div className={styles.choices}>
      <button type="button" onClick={() => { p.onClose(); location.hash = noteHref(); }}>메모장</button>
      <button type="button" onClick={p.onSearch} data-tooltip="전체 기록 검색 (Ctrl/⌘+K)">전체 기록 검색</button>
    </div>
    <fieldset><legend>날짜로 이동</legend><input type="date" aria-label="날짜로 이동" value={p.route.date} onChange={e => {
      if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
        location.hash = plannerHref(p.route.view, e.target.value);
        p.onClose();
      }
    }} /></fieldset>
    <fieldset><legend>글꼴</legend><div className={styles.choices}>
      {FONTS.map((font, i) => <button key={font.name} style={{ fontFamily: font.family }} aria-pressed={p.font === i}
        onClick={() => p.onFont(i)}>{font.name}</button>)}
    </div></fieldset>
    <fieldset><legend>글자 크기</legend><div className={styles.sizes}>
      {FONT_SIZES.map(px => <button key={px} aria-pressed={p.size === px} onClick={() => p.onSize(px)}>{px}</button>)}
    </div></fieldset>
    <fieldset><legend>타임라인</legend><div className={styles.choices}>
      {['목록', '캘린더'].map((name, i) => <button key={name} aria-pressed={p.view === i} onClick={() => p.onView(i)}>{name}</button>)}
    </div></fieldset>
    <fieldset><legend>블록</legend><button className={styles.switchRow} role="switch" aria-checked={p.dots}
      onClick={() => p.onDots(!p.dots)}>태그 점 보기<span aria-hidden="true" /></button>
      <button className={styles.switchRow} role="switch" aria-checked={p.between} onClick={() => p.onBetween(!p.between)}>
        블록 사이 추가 버튼<span aria-hidden="true" /></button></fieldset>
    {!p.readOnly && <fieldset><legend>습관</legend><HabitSettings habits={p.habits} /></fieldset>}
    <AccountSettings />
  </SettingsDialog>;
}
