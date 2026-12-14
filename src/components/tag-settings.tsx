import { useState } from 'react';
import { Ban, Trash2 } from './icons';
import type { Tag } from '../db/database';
import { ICON_OPTIONS, iconOption } from '../utils/event-options';
import { TAG_COLORS, tagStyle } from '../utils/tags';
import { SettingsDialog } from './settings-dialog';
import styles from './block-settings.module.css';

interface Props {
  tag: Tag;
  x: number;
  y: number;
  onUpdate: (tag: Tag) => void;
  onDelete: () => Promise<void>;
  onClose: () => void;
}

export function TagSettings({ tag, x, y, onUpdate, onDelete, onClose }: Props) {
  const selectedIcon = iconOption(tag.icon);
  const [confirming, setConfirming] = useState(false);
  return <SettingsDialog label="태그 설정" x={x} y={y} onClose={onClose}>
    <div className={styles.tagHeading}><strong>#{tag.name}</strong><button className={styles.tool} aria-label="태그 삭제"
      data-tooltip="태그 삭제" onClick={() => setConfirming(true)}><Trash2 className="planner-icon" /></button></div>
    {confirming ? <div className={styles.confirm}>모든 블록에서 이 태그를 지울까요?
      <div><button onClick={() => setConfirming(false)}>취소</button><button className={styles.danger} onClick={onDelete}>삭제</button></div>
    </div> : <>
      <fieldset><legend>아이콘</legend><div className={styles.options}>
        <button className={styles.tool} aria-label="아이콘 없음" data-tooltip="아이콘 없음" aria-pressed={!tag.icon} onClick={() => onUpdate({ ...tag, icon: undefined })}><Ban className="planner-icon" /></button>
        {ICON_OPTIONS.map(({ Icon, id, name }) => <button key={id} className={styles.tool} aria-label={name} data-tooltip={name} aria-pressed={selectedIcon?.id === id}
          onClick={() => onUpdate({ ...tag, icon: id })}><Icon className="planner-icon" /></button>)}
      </div></fieldset>
      <fieldset><legend>색상</legend><div className={styles.options}>{TAG_COLORS.map(color => <button key={color}
        className={styles.tool} style={tagStyle(color)} aria-label={color} data-tooltip={color} aria-pressed={tag.color === color}
        onClick={() => onUpdate({ ...tag, color })}><span className={styles.swatch} style={{ background: 'var(--tag-dot)' }} /></button>)}</div></fieldset>
    </>}
  </SettingsDialog>;
}
