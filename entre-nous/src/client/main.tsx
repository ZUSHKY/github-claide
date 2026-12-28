import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-800.css';
import '@fontsource-variable/dm-sans/index.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './style.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);
