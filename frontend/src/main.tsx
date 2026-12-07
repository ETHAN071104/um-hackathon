import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AuthProvider } from './services/auth';
import './styles.css';

createRoot(document.getElementById('root')!).render(<AuthProvider><App /></AuthProvider>);
