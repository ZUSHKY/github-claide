import { createRoot } from 'react-dom/client';
import '@fontsource/titan-one/latin-400.css';
import '@fontsource-variable/rubik/index.css';
import './style.css';
import { App } from './App.tsx';

// Pas de zoom involontaire quand on tapote vite sur iOS.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
// Clavier ouvert : la partie se resserre dans la zone encore visible (iOS ne le fait pas tout seul).
const vv = window.visualViewport;
if (vv) {
  const ajuster = () => {
    const r = document.documentElement, ouvert = innerHeight - vv.height > 140 || (vv.height < 430 && matchMedia('(pointer: coarse)').matches && /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? ''));
    r.classList.toggle('clavier', ouvert);
    r.style.setProperty('--vh', `${vv.height}px`); r.style.setProperty('--vt', `${vv.offsetTop}px`);
  };
  vv.addEventListener('resize', ajuster); vv.addEventListener('scroll', ajuster);
}
createRoot(document.getElementById('app')!).render(<App />);
