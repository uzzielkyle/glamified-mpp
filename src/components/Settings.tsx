import { createEffect, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import * as store from '../lib/store';
import * as voice from '../lib/speech';
import { SECTIONS } from '../lib/questions';
import type { Phase } from './Practice';

const S = store.settings;
const motionOK = typeof window !== 'undefined' && 'DeviceMotionEvent' in window && matchMedia('(pointer: coarse)').matches;

export default function Settings(props: {
  phase: Phase;
  notice: string;
  setNotice: (s: string) => void;
  onPoolChange: () => void;
  onVoice: (v: SpeechSynthesisVoice | null) => void;
}) {
  const [voices, setVoices] = createSignal<SpeechSynthesisVoice[]>([]);
  const [voiceHint, setVoiceHint] = createSignal('');
  const [loaded, setLoaded] = createSignal(false);
  const locked = () => props.phase !== 'ready';
  const chosen = () => voices().find(v => v.voiceURI === S.voice) ?? voices()[0] ?? null;

  onMount(() => {
    const refresh = () => setVoices(voice.englishVoices());
    voice.voicesReady().then(() => { refresh(); setLoaded(true); });
    window.speechSynthesis?.addEventListener('voiceschanged', refresh);
    onCleanup(() => window.speechSynthesis?.removeEventListener('voiceschanged', refresh));
  });
  createEffect(() => props.onVoice(chosen()));

  const hint = () => voiceHint() || (!voice.supported
    ? 'This browser can’t read aloud. Use Chrome, Edge or Safari.'
    : !voices().length ? (loaded() ? 'This device has no English voice installed, so questions can’t be read aloud.' : '')
    : voice.isGoodVoice(chosen()) ? ''
    : 'This voice may sound robotic. In Chrome, natural “Google” voices appear when you’re online; offline, the device’s own voices are used.');

  const rateLabel = () => Math.abs(S.rate - 1) < 0.01 ? 'Normal' : `${S.rate < 1 ? 'Slower' : 'Faster'} · ${S.rate.toFixed(2)}×`;

  async function testVoice() {
    setVoiceHint('');
    const r = await voice.speak('Good evening, Jaja. Here is your question. What makes a person memorable after she leaves the stage?', { voice: chosen(), rate: S.rate });
    if (r !== 'done' && r !== 'cancelled') setVoiceHint(r);
  }

  async function toggleShake(e: Event & { currentTarget: HTMLInputElement }) {
    const box = e.currentTarget;
    if (!box.checked) { store.setSetting('shake', false); return; }
    try {
      const DME = DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> };
      if (typeof DME.requestPermission === 'function' && await DME.requestPermission() !== 'granted') throw new Error();
      store.setSetting('shake', true);
      props.setNotice('Give your phone a little shake to draw.');
    } catch {
      box.checked = false;
      props.setNotice('Motion access isn’t available. Tap the bowl instead.');
    }
  }

  return (
    <aside class="panel" aria-label="Practice settings">
      <p class="kicker">Session setup</p>
      <h2>Practice settings</h2>

      <label class="field">Question section
        <select value={S.section} disabled={locked()}
          onChange={e => { store.setSetting('section', e.currentTarget.value); props.onPoolChange(); }}>
          <option value="all">All sections</option>
          <For each={SECTIONS}>{s => <option value={s}>{s}</option>}</For>
        </select>
      </label>

      <fieldset class="field">
        <legend>How the question arrives</legend>
        <div class="segments">
          <button type="button" aria-pressed={S.mode === 'read'} onClick={() => store.setSetting('mode', 'read')}>Read it</button>
          <button type="button" aria-pressed={S.mode === 'listen'} onClick={() => store.setSetting('mode', 'listen')}>Hear it</button>
        </div>
      </fieldset>

      <div class="timing">
        <label class="field">Research time
          <select value={String(S.research)} disabled={locked()} onChange={e => store.setSetting('research', Number(e.currentTarget.value))}>
            <option value="0">None</option><option value="60">1 min</option><option value="120">2 min</option>
            <option value="180">3 min</option><option value="300">5 min</option>
          </select>
        </label>
        <label class="field">Answer time
          <select value={String(S.answer)} disabled={locked()} onChange={e => store.setSetting('answer', Number(e.currentTarget.value))}>
            <option value="30">30 sec</option><option value="45">45 sec</option><option value="60">1 min</option><option value="90">1½ min</option>
          </select>
        </label>
      </div>

      <details class="voicebox">
        <summary>
          <span>Voice</span>
          <span class="voicename">{!voice.supported ? 'Not supported' : voices().length ? voice.voiceLabel(chosen()) : loaded() ? 'None installed' : 'Loading voices…'}</span>
        </summary>
        <label class="field">Reader voice
          <select value={voices().some(v => v.voiceURI === S.voice) ? S.voice : ''} onChange={e => store.setSetting('voice', e.currentTarget.value)}>
            <option value="">Best available{voices()[0] ? ` (${voice.voiceLabel(voices()[0])})` : ''}</option>
            <For each={voices()}>{v => <option value={v.voiceURI}>{voice.voiceLabel(v)} — {v.lang}</option>}</For>
          </select>
        </label>
        <label class="field">Speed <span class="hint">{rateLabel()}</span>
          <input type="range" min="0.8" max="1.15" step="0.05" value={S.rate} onInput={e => store.setSetting('rate', Number(e.currentTarget.value))} />
        </label>
        <label class="switch">Read it twice, like a host
          <input type="checkbox" checked={S.repeat} onChange={e => store.setSetting('repeat', e.currentTarget.checked)} />
        </label>
        <button type="button" class="ghost small" onClick={testVoice} disabled={!voice.supported}>Test voice</button>
        <Show when={hint()}><p class="hint">{hint()}</p></Show>
      </details>

      <div class="switches">
        <label class="switch">Show keyword cues
          <input type="checkbox" checked={S.keywords} onChange={e => store.setSetting('keywords', e.currentTarget.checked)} />
        </label>
        <label class="switch">Record my answers
          <input type="checkbox" checked={S.record} disabled={!['ready', 'prep'].includes(props.phase)} onChange={e => store.setSetting('record', e.currentTarget.checked)} />
        </label>
        <Show when={motionOK}>
          <label class="switch">Shake phone to draw
            <input type="checkbox" checked={S.shake} onChange={toggleShake} />
          </label>
        </Show>
      </div>

      <p class="notice" role="status">{props.notice || (store.storageOK ? '' : 'This browser isn’t saving changes, so they’ll last for this visit only.')}</p>
    </aside>
  );
}
