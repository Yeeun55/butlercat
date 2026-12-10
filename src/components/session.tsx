import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowRight, LoaderCircle } from 'lucide-react';
import { resolveText, type DXCAlert, type DXCInputField, type DXCUserInteraction } from 'dexie-cloud-addon';
import { databaseUrl, db } from '../db/database';
import illustration from '../assets/reading-cat.webp';
import { Brand } from './brand';
import styles from './session.module.css';

const Workspace = lazy(() => import('./workspace').then(module => ({ default: module.Workspace })));

function message(alert: DXCAlert) {
  switch (alert.messageCode) {
    case 'OTP_SENT': return alert.messageParams.email + ' 주소로 보낸 코드를 입력해 주세요.';
    case 'LOGOUT_CONFIRMATION': return '아직 동기화되지 않은 변경 사항이 ' + alert.messageParams.numUnsyncedChanges + '개 있어요. 지금 로그아웃하면 사라져요.';
    case 'GENERIC_ERROR': return '인증을 완료하지 못했어요. 연결을 확인하고 다시 시도해 주세요.';
    case 'INVALID_EMAIL': return '이메일 주소를 확인해 주세요.';
    case 'INVALID_OTP': return '인증 코드가 맞지 않아요. 최근에 받은 코드를 확인해 주세요.';
    case 'USER_NOT_ACCEPTED':
    case 'USER_NOT_REGISTERED': return '이 이메일은 워크스페이스에 등록되어 있지 않아요.';
    case 'USER_DEACTIVATED': return '사용이 중지된 계정이에요.';
    case 'LICENSE_LIMIT_REACHED':
    case 'NO_SEATS_AVAILABLE': return '이 워크스페이스의 사용자 한도에 도달했어요.';
    default: return resolveText(alert);
  }
}

function LoginForm({ prompt }: { prompt: DXCUserInteraction }) {
  const email = prompt.type === 'email';
  const otp = prompt.type === 'otp';
  const fields = Object.entries(prompt.fields) as [string, DXCInputField][];
  return <form className={styles.form} onSubmit={event => {
    event.preventDefault();
    const params: Record<string, string> = {};
    const data = new FormData(event.currentTarget);
    for (const [name] of fields) params[name] = String(data.get(name) ?? '').trim();
    prompt.onSubmit(params);
  }}>
    <h1>{email ? '내 기록 열기' : otp ? '메일함을 확인해 주세요' : prompt.type === 'logout-confirmation' ? '로그아웃할까요?' : '계정 확인'}</h1>
    {email && <p>폰과 PC에서 같은 이메일로 로그인하면 기록이 동기화돼요.</p>}
    {prompt.alerts.map((alert, index) => <p key={index} role={alert.type === 'error' ? 'alert' : 'status'}>{message(alert)}</p>)}
    {fields.map(([name, field]) => <label key={name}>{email ? '이메일 주소' : otp ? '인증 코드' : field.label ?? name}
      <input autoFocus={otp} autoComplete={email ? 'email' : otp ? 'one-time-code' : 'off'} autoCapitalize="none"
        name={name} type={field.type === 'otp' ? 'text' : field.type} required spellCheck={false}
        placeholder={email ? 'name@example.com' : otp ? '메일에 적힌 코드' : field.placeholder} />
    </label>)}
    <button type="submit" className="primary-button">{email ? '인증 코드 받기' : otp ? '로그인' : prompt.type === 'logout-confirmation' ? '로그아웃' : '확인'}<ArrowRight size={16} /></button>
    {'options' in prompt && prompt.options?.map(option => <button type="button" key={option.name + option.value} className="text-button"
      onClick={() => prompt.onSubmit({ [option.name]: option.value })}>{option.displayName}</button>)}
    {otp && <button className="text-button" type="button" onClick={() => location.reload()}>이메일 다시 입력</button>}
    {prompt.type === 'logout-confirmation' && <button type="button" className="text-button" onClick={prompt.onCancel}>취소</button>}
  </form>;
}

export function Session() {
  const [ready, setReady] = useState(false);
  const [showCover, setShowCover] = useState(false);
  const [error, setError] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [prompt, setPrompt] = useState<DXCUserInteraction>();
  useEffect(() => {
    if (import.meta.env.PROD && !databaseUrl) {
      setError('서버 데이터베이스 연결 설정이 필요합니다.');
      return;
    }
    let active = true;
    const subscription = db.cloud?.userInteraction.subscribe(next => {
      setPrompt(next);
      if (next) setShowCover(true);
    });
    const user = db.cloud?.currentUser.subscribe(value => setSignedIn(Boolean(value.isLoggedIn)));
    void db.open().then(() => { if (active) setReady(true); }, () => {
      if (active) setError('기록을 열 수 없어요. 네트워크와 브라우저 저장 공간을 확인해 주세요.');
    });
    return () => { active = false; subscription?.unsubscribe(); user?.unsubscribe(); };
  }, []);
  const loggedOut = ready && databaseUrl && !signedIn;
  if (ready && !loggedOut && !prompt) return <Suspense fallback={<p className={styles.opening} role="status">기록을 여는 중…</p>}><Workspace /></Suspense>;
  if (!showCover && !error && !loggedOut) return <p className={styles.opening} role="status">기록을 여는 중…</p>;
  return <main className={styles.page}>
    <header><Brand /></header>
    <div className={styles.spread}>
      <div className={styles.art}><img src={illustration} alt="펼친 노트 위에서 낮잠 자는 고양이" /></div>
      <div className={styles.sheet}>
        {prompt ? <LoginForm key={prompt.type} prompt={prompt} /> : loggedOut ? <div className={styles.form}><h1>로그아웃했어요</h1>
          <button className="primary-button" onClick={() => location.reload()}>다시 로그인</button></div> : error
          ? <div className={styles.form}><h1>연결을 확인해 주세요</h1><p role="alert">{error}</p>
            <button className="primary-button" onClick={() => location.reload()}>다시 시도</button></div>
          : <p className={styles.loading} role="status"><LoaderCircle size={18} />기록을 여는 중…</p>}
      </div>
    </div>
  </main>;
}
