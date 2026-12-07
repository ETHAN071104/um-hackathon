import { createRoot } from 'react-dom/client';
import { AuthProvider } from '../services/auth';
import { UmateApp } from './UmateApp';
import './umate.css';

createRoot(document.getElementById('root')!).render(<AuthProvider><UmateApp /></AuthProvider>);
