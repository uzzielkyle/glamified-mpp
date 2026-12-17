// Shared, reactive list of English voices on this device, so every screen
// agrees on whether reading aloud is possible.
import { createRoot, createSignal } from 'solid-js';
import * as speech from './speech';
import { settings } from './store';

const [voices, setVoices] = createRoot(() => createSignal<SpeechSynthesisVoice[]>([]));
const [loaded, setLoaded] = createRoot(() => createSignal(!speech.supported));

if (speech.supported) {
  const refresh = () => setVoices(speech.englishVoices());
  speech.voicesReady().then(() => { refresh(); setLoaded(true); });
  window.speechSynthesis.addEventListener('voiceschanged', refresh);
}

export { voices, loaded as voicesLoaded };

/** The saved voice if it still exists, otherwise the best one. */
export const chosenVoice = () => voices().find(v => v.voiceURI === settings.voice) ?? voices()[0] ?? null;

/** False once we know the device can't read aloud. True while still checking. */
export const canSpeak = () => speech.supported && (!loaded() || voices().length > 0);
