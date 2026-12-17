// Smart voice reader built on the browser's own speechSynthesis.
// It ranks the installed English voices so natural ones (Google, Microsoft
// "Natural", Apple enhanced) win over robotic defaults, reads at a
// presenter-like pace, and reports each word as it is spoken so the card
// can highlight along.

const synth = window.speechSynthesis;
export const supported = Boolean(synth && window.SpeechSynthesisUtterance);

// Joke and novelty voices that ship with macOS / some Linux builds.
const NOVELTY = /\b(albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley)\b/i;

function score(v: SpeechSynthesisVoice) {
  const n = v.name;
  let s = 0;
  if (/natural|neural/i.test(n)) s += 60;          // Microsoft Edge / Windows 11 natural voices
  if (/^google/i.test(n)) s += 45;                  // Chrome's network voices
  if (/premium|enhanced|siri/i.test(n)) s += 40;    // Apple high-quality voices
  if (/online/i.test(n)) s += 10;
  if (/\b(samantha|ava|zoe|allison|susan|evan|nathan)\b/i.test(n)) s += 15;
  if (/espeak|compact|festival/i.test(n)) s -= 40;
  if (/^microsoft (david|zira|mark|hazel|george|susan)\b/i.test(n) && !/natural|online/i.test(n)) s -= 8;
  if (/en[-_]US/i.test(v.lang)) s += 8;
  else if (/en[-_](GB|AU|CA|IE|NZ|PH)/i.test(v.lang)) s += 5;
  if (v.default) s += 2;
  return s;
}

/** English voices on this device, best first. */
export function englishVoices(): SpeechSynthesisVoice[] {
  if (!supported) return [];
  return synth.getVoices()
    .filter(v => /^en([-_]|$)/i.test(v.lang) && !NOVELTY.test(v.name))
    .map(v => [score(v), v] as const)
    .sort((a, b) => b[0] - a[0] || a[1].name.localeCompare(b[1].name))
    .map(([, v]) => v);
}

/** Resolves once the browser has listed its voices (they load lazily in Chrome). */
export function voicesReady(timeout = 2500): Promise<SpeechSynthesisVoice[]> {
  if (!supported) return Promise.resolve([]);
  if (synth.getVoices().length) return Promise.resolve(englishVoices());
  return new Promise(resolve => {
    const finish = () => { synth.removeEventListener('voiceschanged', check); clearTimeout(timer); resolve(englishVoices()); };
    const check = () => { if (synth.getVoices().length) finish(); };
    const timer = setTimeout(finish, timeout);
    synth.addEventListener('voiceschanged', check);
    synth.getVoices();
  });
}

/** The saved voice if it still exists, otherwise the best one available. */
export function chooseVoice(uri: string): SpeechSynthesisVoice | null {
  const list = englishVoices();
  return list.find(v => v.voiceURI === uri) || list[0] || null;
}

export function isGoodVoice(v: SpeechSynthesisVoice | null) { return v !== null && score(v) >= 40; }

export function voiceLabel(v: SpeechSynthesisVoice | null) {
  if (!v) return 'No English voice found';
  const name = v.name.replace(/^(Microsoft|Google)\s+/, '').replace(/\s*-\s*English.*$/, '').replace(/\s*\(Natural\)/, '');
  return name + (isGoodVoice(v) ? ' · natural' : '');
}

// Keep a reference to the live utterance: Chrome garbage-collects unreferenced
// utterances and then never fires their end event.
interface Job { cancelled: boolean; timers: number[]; cleanup(): void; finish(r: string): void; u?: SpeechSynthesisUtterance }
let live: Job | null = null;

export function cancel() {
  const job = live;
  live = null;
  if (job) { job.cancelled = true; job.finish('cancelled'); }
  if (supported) synth.cancel();
}

/**
 * Speak `text`. Returns a promise that resolves to 'done', 'cancelled' or an
 * error message. `onWord(charIndex)` fires per word; `onWord(-1)` clears.
 */
export interface SpeakOptions { voice?: SpeechSynthesisVoice | null; rate?: number; repeat?: boolean; onWord?: (charIndex: number) => void }

export function speak(text: string, { voice = null, rate = 0.95, repeat = false, onWord = () => {} }: SpeakOptions = {}): Promise<string> {
  cancel();
  if (!supported) return Promise.resolve('This browser cannot read aloud. Try Chrome or Edge.');
  const passes = repeat ? 2 : 1;

  return new Promise<string>(resolve => {
    const job: Job = { cancelled: false, timers: [], cleanup() { this.timers.forEach(clearTimeout); this.timers = []; onWord(-1); }, finish: () => {} };
    live = job;
    let settled = false;
    const end = (result: string) => {
      if (settled) return;
      settled = true;
      job.cleanup();
      if (live === job) live = null;
      resolve(result);
    };
    job.finish = end;
    const later = (fn: () => void, ms: number) => job.timers.push(window.setTimeout(fn, ms));

    // Word offsets, used when the voice gives no boundary events
    // (Chrome's Google voices don't), so highlighting is timed instead.
    const words = [...text.matchAll(/\S+/g)].map(m => ({ at: m.index!, len: m[0].length, pause: /[,;:]$/.test(m[0]) ? 1.8 : /[.?!]$/.test(m[0]) ? 2.5 : 0 }));

    function pass(n: number) {
      if (job.cancelled) return;
      const u = new SpeechSynthesisUtterance(text);
      job.u = u;
      if (voice) u.voice = voice;
      u.lang = voice?.lang || 'en-US';
      u.rate = rate;
      u.pitch = 1;
      let gotBoundary = false, started = false;

      u.onstart = () => {
        started = true;
        // Estimated timing: about 14 characters a second at normal rate.
        const cps = 14 * rate;
        let t = 120;
        for (const w of words) {
          const at = w.at;
          later(() => { if (!gotBoundary) onWord(at); }, t);
          t += ((w.len + 1) / cps) * 1000 + w.pause * 90;
        }
        // Watchdog in case the end event never arrives.
        later(() => end('done'), t * 2 + 6000);
      };
      u.onboundary = e => {
        if (e.name && e.name !== 'word') return;
        gotBoundary = true;
        onWord(e.charIndex);
      };
      u.onend = () => {
        if (job.cancelled) return;
        onWord(-1);
        if (n + 1 < passes) later(() => pass(n + 1), 1100);   // a host's pause before repeating
        else end('done');
      };
      u.onerror = e => {
        if (job.cancelled || e.error === 'interrupted' || e.error === 'canceled') return end('cancelled');
        end(e.error === 'not-allowed'
          ? 'Tap “Read aloud” to let the browser speak.'
          : 'The voice could not play. Tap “Read aloud” to try again.');
      };
      synth.resume();
      synth.speak(u);
      // If speech never starts (no voice, blocked autoplay), don't hang.
      later(() => { if (!started && !job.cancelled) { synth.cancel(); end('Tap “Read aloud” to hear the question.'); } }, 5000);
    }
    pass(0);
  });
}
