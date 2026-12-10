import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WeekView } from './components/week-view';
import { databaseUrl, db } from './db/database';
import './styles/global.css';

const root = createRoot(document.getElementById('root')!);
if (import.meta.env.PROD && !databaseUrl) {
  root.render(<p role="alert">서버 데이터베이스 연결 설정이 필요합니다.</p>);
} else {
  root.render(<p role="status">플래너를 여는 중…</p>);
  void db.open().then(() => {
    root.render(<StrictMode><WeekView /></StrictMode>);
  }).catch((error: unknown) => {
    console.error('플래너를 열 수 없습니다.', error);
    root.render(<p role="alert">플래너를 열 수 없습니다. <button onClick={() => location.reload()}>다시 시도</button></p>);
  });
}
