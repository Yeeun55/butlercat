import { useEffect, useState } from 'react';
import type { SyncState } from 'dexie-cloud-addon';
import { afterWrites, db } from '../db/database';
import styles from './block-settings.module.css';

export function AccountSettings() {
  const [state, setState] = useState<SyncState | undefined>(db.cloud?.syncState.value);
  useEffect(() => {
    const subscription = db.cloud?.syncState.subscribe(setState);
    return () => subscription?.unsubscribe();
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const offline = state?.status === 'offline' || state?.phase === 'offline';
  const failed = state?.status === 'error' || state?.phase === 'error';
  const complete = state?.phase === 'in-sync';
  const label = !state ? '이 기기에 저장' : failed ? '동기화 오류' : offline ? '오프라인' : complete ? '동기화됨' : '동기화 중';
  if (!state) return null;
  async function run(action: 'sync' | 'logout') {
    setBusy(true); setError('');
    try {
      if (action === 'sync') await afterWrites(() => db.cloud.sync({ purpose: 'pull', wait: true }));
      else {
        await afterWrites(() => db.cloud.logout());
        location.replace(location.pathname);
      }
    } catch { setError(action === 'sync' ? '동기화하지 못했어요. 연결을 확인하고 다시 시도해 주세요.' : '로그아웃을 완료하지 못했어요.'); }
    finally { setBusy(false); }
  }
  return <details className={styles.account}>
    <summary>계정 및 동기화 · {label}</summary>
    <p>{db.cloud.currentUser.value.email}</p>
    {offline && <p role="status">연결되면 이 기기의 변경 내용이 동기화돼요.</p>}
    <div className={styles.choices}>
      <button type="button" disabled={busy} onClick={() => run('sync')}>지금 동기화</button>
      <button type="button" disabled={busy} onClick={() => run('logout')}>로그아웃</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </details>;
}
