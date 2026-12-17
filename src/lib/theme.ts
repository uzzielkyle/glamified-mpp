// Light / dark / follow-the-device theme. index.html applies the saved
// choice before first paint; this keeps it in sync afterwards.
import { createRoot, createSignal } from 'solid-js';

export type Theme = 'light' | 'dark' | 'system';
const KEY = 'jqa-theme';
const media = matchMedia('(prefers-color-scheme: dark)');

function read(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch { return 'system'; }
}

function apply(t: Theme) {
  const dark = t === 'dark' || (t === 'system' && media.matches);
  document.documentElement.classList.toggle('dark', dark);
}

const [theme, setThemeSignal] = createRoot(() => createSignal<Theme>(read()));
export { theme };

export function setTheme(t: Theme) {
  setThemeSignal(t);
  try { t === 'system' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t); } catch {}
  apply(t);
}

media.addEventListener('change', () => apply(theme()));
apply(theme());
