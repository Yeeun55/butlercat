import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { WeekView } from './components/week-view';
import { db } from './db/database';
import './styles/global.css';

const root = createRoot(document.getElementById('root')!);
root.render(<StrictMode><WeekView /></StrictMode>);

void db.open().catch((error: unknown) => {
  console.error('로컬 데이터베이스를 열 수 없습니다.', error);
  root.render(<p role="alert">브라우저의 로컬 저장소를 열 수 없습니다. 저장소 설정을 확인해 주세요.</p>);
});
