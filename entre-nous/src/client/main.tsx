import '@fontsource/poppins/latin-700.css';
import '@fontsource/poppins/latin-800.css';
import '@fontsource-variable/nunito/index.css';
import '@fontsource/space-grotesk/latin-700.css';
import './style.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);
