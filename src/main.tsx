import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Session } from './components/session';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(<StrictMode><Session /></StrictMode>);
