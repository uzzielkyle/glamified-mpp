import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import * as store from '../lib/store';
import * as voice from '../lib/speech';
import { bowlSVG, playDraw, unfoldCard } from '../lib/bowl';
import { isRecording, saveAnswer, startRecording, stopRecording } from '../lib/answers';
import { chime } from '../lib/chime';
import type { Question } from '../lib/questions';
import Settings from './Settings';

export type Phase = 'ready' | 'drawing' | 'narrating' | 'prep' | 'mic' | 'answer' | 'finishing';

const RING = 2 * Math.PI * 44;
const S = store.settings;

export default function Practice(props: { openBank: (section?: string) => void; bankOpen: () => boolean }) {
  const [phase, setPhase] = createSignal<Phase>('ready');
  const [current, setCurrent] = createSignal<Question | null>(null);
  const [notice, setNotice] = createSignal('');
  const [spokenAt, setSpokenAt] = createSignal(-1);
  const [deadline, setDeadline] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [now, setNow] = createSignal(Date.now());
  const [recording, setRecording] = createSignal(false);
  const [voiceObj, setVoiceObj] = createSignal<SpeechSynthesisVoice | null>(null);

  let bowlEl!: HTMLButtonElement, slipEl!: HTMLDivElement, cardEl!: HTMLElement;
  let ticker = 0, round = 0, answerStarted = 0, prepDone = false;

  // ---- Pool ----------------------------------------------------------------
  const pool = createMemo(() => store.questions().filter(q => S.section === 'all' || q.section === S.section));
  const remaining = createMemo(() => { const used = new Set(store.data.used); return pool().filter(q => !used.has(q.id)); });

  // ---- Timer ---------------------------------------------------------------
  const msLeft = () => deadline() - now();
  const secsLeft = () => Math.max(0, Math.ceil(msLeft() / 1000));
  const clockText = () => {
    if (phase() === 'narrating') return '';
    if (!duration()) return '—';
    const s = secsLeft();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const ringOffset = () => {
    if (phase() === 'narrating') return RING;
    if (!duration()) return 0;
    const f = Math.max(0, Math.min(1, msLeft() / (duration() * 1000)));
    return RING * (1 - f);
  };
  const urgent = () => phase() === 'answer' && duration() > 0 && secsLeft() <= 10;

  function tick() {
    setNow(Date.now());
    if (msLeft() > 0) return;
    clearInterval(ticker);
    if (phase() === 'prep') { prepDone = true; chime(660); setNow(Date.now()); }
    else if (phase() === 'answer') { chime(880); leave('finish'); }
  }

  function startPhase(next: 'prep' | 'answer') {
    clearInterval(ticker);
    voice.cancel();
    prepDone = false;
    setPhase(next);
    if (next === 'answer') answerStarted = Date.now();
    const secs = next === 'prep' ? S.research : S.answer;
    setDuration(secs);
    if (!secs) return;
    setDeadline(Date.now() + secs * 1000);
    tick();
    ticker = window.setInterval(tick, 200);
  }

  // ---- Reading aloud -------------------------------------------------------
  async function readQuestion() {
    const q = current();
    if (!q) return;
    const result = await voice.speak(q.text, { voice: voiceObj(), rate: S.rate, repeat: S.repeat, onWord: setSpokenAt });
    if (result !== 'done' && result !== 'cancelled') setNotice(result);
  }

  const words = createMemo(() => [...(current()?.text ?? '').matchAll(/\S+/g)].map(m => ({ w: m[0], at: m.index! })));
  const nowWord = createMemo(() => {
    const at = spokenAt();
    if (at < 0) return -1;
    let found = -1;
    for (const w of words()) { if (w.at <= at) found = w.at; else break; }
    return found;
  });

  // ---- Round flow ----------------------------------------------------------
  async function draw() {
    if (phase() !== 'ready' || props.bankOpen()) return;
    const all = pool();
    if (!all.length) { props.openBank(S.section); return; }
    let options = remaining();
    if (!options.length) { store.refill(all.map(q => q.id)); options = all; }
    const q = options[Math.floor(Math.random() * options.length)];
    store.markUsed(q.id);
    setCurrent(q);
    setNotice('');
    setPhase('drawing');
    const id = ++round;

    await playDraw(bowlEl, slipEl);
    if (id !== round) return;

    if (S.mode === 'listen') {
      setPhase('narrating');
      queueMicrotask(() => unfoldCard(cardEl));
      await readQuestion();
      if (id === round && phase() === 'narrating') startPhase('prep');
    } else {
      startPhase('prep');
      queueMicrotask(() => unfoldCard(cardEl));
    }
  }

  async function beginAnswer() {
    if (phase() !== 'prep') return;
    if (!S.record) { startPhase('answer'); return; }
    voice.cancel();
    clearInterval(ticker);
    const id = round;
    setPhase('mic');
    const q = current()!;
    try {
      const ok = await startRecording({ qid: q.id, question: q.text, section: q.section }, () => id === round && phase() === 'mic');
      if (ok) { setRecording(true); startPhase('answer'); }
    } catch {
      if (id !== round) return;
      setNotice('The microphone didn’t start. Allow it in the browser, or turn off “Record my answers”.');
      setPhase('prep');
      if (duration() && deadline() > Date.now()) { tick(); ticker = window.setInterval(tick, 200); }
    }
  }

  async function leave(action: 'finish' | 'stop' | 'skip' | 'refill') {
    if (phase() === 'finishing') return;
    const answering = phase() === 'answer';
    clearInterval(ticker);
    voice.cancel();
    round++;
    setPhase('finishing');
    const q = current();
    let message = '';
    if (isRecording()) message = await stopRecording();
    else if (answering && q) {
      message = await saveAnswer({
        id: crypto.randomUUID(), qid: q.id, question: q.text, section: q.section,
        date: answerStarted, seconds: Math.round((Date.now() - answerStarted) / 1000),
      });
    }
    setRecording(false);
    if (action === 'refill') store.refill(pool().map(x => x.id));
    setPhase('ready');
    setCurrent(null);
    setSpokenAt(-1);
    setNotice(message || (action === 'refill' ? 'Every slip is back in the bowl.' : ''));
    if (action === 'skip') draw();
  }

  /** Called when settings that change the pool are edited. */
  function reset() {
    round++;
    clearInterval(ticker);
    voice.cancel();
    if (isRecording()) stopRecording();
    setRecording(false);
    setPhase('ready');
    setCurrent(null);
  }

  function primary() {
    switch (phase()) {
      case 'ready': return draw();
      case 'narrating': return voice.cancel();
      case 'prep': return beginAnswer();
      case 'answer': return leave('finish');
    }
  }

  function refill() {
    if (phase() === 'ready') { store.refill(pool().map(q => q.id)); setNotice('Every slip is back in the bowl.'); }
    else leave('refill');
  }

  // ---- Labels --------------------------------------------------------------
  const label = () => ({
    ready: remaining().length ? 'Shake the bowl' : pool().length ? 'Refill & shake' : 'Add questions',
    drawing: 'Drawing a slip…',
    narrating: 'Skip the reading',
    prep: 'Start my answer',
    mic: 'Waiting for the microphone…',
    answer: recording() ? 'Finish & save' : 'Finish answer',
    finishing: 'Saving…',
  })[phase()];

  const caption = () => {
    now();   // re-evaluate when the clock ticks
    return ({
      ready: 'Tap the bowl or the button to draw a question.',
      drawing: 'Picking one slip…',
      narrating: 'Listen closely, just like on stage.',
      prep: prepDone ? 'Research time is up. Start your answer when ready.' : 'Think it through. Start when you’re ready.',
      mic: 'Allow the microphone to record your answer.',
      answer: recording() ? 'Recording · the floor is yours, Jaja.' : 'The floor is yours, Jaja.',
      finishing: 'Saving your answer on this device.',
    })[phase()];
  };

  const badge = () => {
    now();
    return ({ narrating: 'Your question', prep: prepDone ? 'Time to answer' : 'Research', mic: 'Microphone', answer: recording() ? '● Recording' : 'Answer' } as Record<string, string>)[phase()] ?? '';
  };

  const inRound = () => ['narrating', 'prep', 'mic', 'answer'].includes(phase());
  const showCard = () => !['ready', 'drawing'].includes(phase());

  // ---- Keyboard + shake ----------------------------------------------------
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (props.bankOpen() || (e.target as HTMLElement).closest('input, textarea, select, button, a, summary')) return;
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); primary(); }
    };
    let last: { x: number; y: number; z: number } | null = null, lastShake = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      if (!S.shake || document.hidden) return;
      const a = e.accelerationIncludingGravity;
      if (!a || a.x == null || a.y == null || a.z == null) return;
      if (last && Math.hypot(a.x - last.x, a.y - last.y, a.z - last.z) > 18 && Date.now() - lastShake > 1800) {
        lastShake = Date.now();
        draw();
      }
      last = { x: a.x, y: a.y, z: a.z };
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('devicemotion', onMotion);
    onCleanup(() => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('devicemotion', onMotion);
      clearInterval(ticker);
      voice.cancel();
      if (isRecording()) stopRecording();
    });
  });

  return (
    <main class="practice">
      <section class="stage" data-state={phase()} classList={{ spotlight: phase() === 'answer' }} aria-label="Question stage">
        <div class="curtain left" aria-hidden="true" />
        <div class="curtain right" aria-hidden="true" />
        <div class="valance" aria-hidden="true" />
        <div class="beam one" aria-hidden="true" />
        <div class="beam two" aria-hidden="true" />
        <div class="sparkles" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>

        <div class="stage-top">
          <span class="pill">{remaining().length} of {pool().length} slips left</span>
          <div class="iconbar" role="group" aria-label="Round controls">
            <button type="button" title="Skip to a new question" aria-label="Skip to a new question" disabled={!inRound()} onClick={() => leave('skip')}>
              <svg viewBox="0 0 24 24"><path d="M5 5l9 7-9 7zM18 5v14" /></svg>
            </button>
            <button type="button" title="End this round" aria-label="End this round" disabled={!inRound()} onClick={() => leave('stop')}>
              <svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" /></svg>
            </button>
            <button type="button" title="Put every slip back in the bowl" aria-label="Put every slip back in the bowl"
              disabled={['finishing', 'drawing'].includes(phase()) || remaining().length === pool().length} onClick={refill}>
              <svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5" /></svg>
            </button>
          </div>
        </div>

        <div class="scene" hidden={showCard()}>
          <button type="button" class="bowl" ref={bowlEl} aria-label="Draw a question from the bowl"
            disabled={phase() !== 'ready'} onClick={draw} innerHTML={bowlSVG()} />
          <div class="flyslip" ref={slipEl} hidden aria-hidden="true" />
          <div class="floor" aria-hidden="true" />
        </div>

        <article class="card" ref={cardEl} hidden={!showCard()}>
          <div class="card-head">
            <span class="eyebrow">{current()?.section}</span>
            <span class="badge" classList={{ rec: recording() }} role="status">{badge()}</span>
          </div>
          <h2 class="question">
            <For each={words()}>{w => (
              <><span classList={{ now: w.at === nowWord(), spoken: nowWord() >= 0 && w.at < nowWord() }}>{w.w}</span>{' '}</>
            )}</For>
          </h2>
          <Show when={S.keywords && current()}>
            <ul class="cues" aria-label="Keyword cues">
              <For each={store.cuesFor(current()!)}>{c => <li>{c}</li>}</For>
            </ul>
          </Show>
          <div class="card-foot">
            <div class="clock" classList={{ urgent: urgent(), idle: !duration() && phase() !== 'narrating' }}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <defs><linearGradient id="ringGold" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff0bf" /><stop offset=".5" stop-color="#d9ab4f" /><stop offset="1" stop-color="#a8782c" /></linearGradient></defs>
                <circle class="track" cx="50" cy="50" r="44" />
                <circle class="arc" cx="50" cy="50" r="44" style={{ 'stroke-dasharray': `${RING}`, 'stroke-dashoffset': `${ringOffset()}` }} />
              </svg>
              <output>{clockText()}</output>
            </div>
            <div class="card-tools">
              <Show when={['prep', 'narrating'].includes(phase())}>
                <button type="button" class="ghost" classList={{ active: phase() === 'narrating' }}
                  onClick={() => (phase() === 'narrating' ? voice.cancel() : readQuestion())}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9zM16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" /></svg>
                  {phase() === 'narrating' ? 'Stop reading' : 'Read aloud'}
                </button>
              </Show>
              <Show when={phase() === 'answer' || phase() === 'mic'}>
                <ol class="flow" aria-label="Answer flow">
                  <li>Answer it</li><li>Why</li><li>Example</li><li>Close strong</li>
                </ol>
              </Show>
              <Show when={phase() === 'prep'}>
                <a class="ghost" target="_blank" rel="noopener noreferrer" href={'https://www.google.com/search?q=' + encodeURIComponent(current()?.text ?? '')}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></svg>
                  Research
                </a>
              </Show>
            </div>
          </div>
        </article>

        <div class="stage-foot">
          <button type="button" class="cta" disabled={['drawing', 'mic', 'finishing'].includes(phase())} onClick={primary}>{label()}</button>
          <p class="caption">{caption()}</p>
        </div>
      </section>

      <Settings phase={phase()} notice={notice()} setNotice={setNotice} onPoolChange={reset} onVoice={setVoiceObj} />
    </main>
  );
}
