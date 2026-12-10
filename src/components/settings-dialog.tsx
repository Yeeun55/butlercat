import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import styles from './block-settings.module.css';

const GAP = 8;

interface Props {
  label: string;
  x: number;
  y: number;
  alignRight?: boolean;
  onClose: () => void;
  children: ReactNode;
}

export function SettingsDialog({ label, x, y, alignRight, onClose, children }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    function place() {
      const bounds = dialog.getBoundingClientRect();
      const left = alignRight ? x - bounds.width : x;
      dialog.style.left = Math.max(GAP, Math.min(left, innerWidth - bounds.width - GAP)) + 'px';
      dialog.style.top = Math.max(GAP, Math.min(y, innerHeight - bounds.height - GAP)) + 'px';
    }
    place();
    const observer = new ResizeObserver(place);
    observer.observe(dialog);
    window.addEventListener('resize', place);
    return () => { observer.disconnect(); window.removeEventListener('resize', place); dialog.close(); };
  }, [x, y, alignRight]);
  return (
    <dialog ref={panel} className={styles.panel} aria-label={label}
      onCancel={event => { if (event.target === event.currentTarget) { event.preventDefault(); onClose(); } }}
      onPointerDown={event => {
        const r = event.currentTarget.getBoundingClientRect();
        if (event.target === event.currentTarget && (event.clientX < r.left || event.clientX > r.right
          || event.clientY < r.top || event.clientY > r.bottom)) onClose();
      }}>
      <div className={styles.dialogHead}><strong>{label}</strong><button className="icon-button" title="닫기" aria-label="닫기" onClick={onClose}><X size={15}/></button></div>
      <div className={styles.fields}>{children}</div>
    </dialog>
  );
}
