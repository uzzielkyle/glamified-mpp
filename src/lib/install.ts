// Captures the browser's "install app" prompt so the About page can offer it.
import { createRoot, createSignal } from 'solid-js';

interface InstallPromptEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

const [promptEvent, setPromptEvent] = createRoot(() => createSignal<InstallPromptEvent | null>(null));
const [installed, setInstalled] = createRoot(() => createSignal(standalone()));

addEventListener('beforeinstallprompt', e => { e.preventDefault(); setPromptEvent(e as InstallPromptEvent); });
addEventListener('appinstalled', () => { setInstalled(true); setPromptEvent(null); });

export const canInstall = () => Boolean(promptEvent());
export const isInstalled = installed;

export async function install() {
  const e = promptEvent();
  if (!e) return false;
  await e.prompt();
  const { outcome } = await e.userChoice;
  setPromptEvent(null);
  return outcome === 'accepted';
}
