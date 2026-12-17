import { createMemo, createSignal, For, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { Mic, RotateCcw, Search, SkipForward, Square, Volume2, VolumeX } from 'lucide-solid';
import { toast } from 'solid-sonner';
import * as store from '~/lib/store';
import * as voice from '~/lib/speech';
import { bowlSVG, playDraw, unfoldCard } from '~/lib/bowl';
import { isRecording, saveAnswer, startRecording, stopRecording } from '~/lib/answers';
import { chime } from '~/lib/chime';
import type { Question } from '~/lib/questions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { Tooltip, TooltipContent, TooltipTrigger } from '~/components/ui/tooltip';
import { cn } from '~/lib/utils';
import Settings from './Settings';
import CategoryPicker from './CategoryPicker';

export type Phase = 'ready' | 'drawing' | 'narrating' | 'prep' | 'mic' | 'answer' | 'finishing';

const RING = 2 * Math.PI * 44;
const S = store.settings;

/** Show a status message as a toast. Errors stay a little longer. */
function notify(message: string, kind: 'info' | 'error' = 'info') {
  if (!message) return;
  if (kind === 'error') toast.error(message, { duration: 7000 });
  else toast(message);
}

export default function Practice(props: { openBank: (section?: string) => void; bankOpen: () => boolean }) {
  const [phase, setPhase] = createSignal<Phase>('ready');
  const [current, setCurrent] = createSignal<Question | null>(null);
  const [spokenAt, setSpokenAt] = createSignal(-1);
  const [deadline, setDeadline] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [now, setNow] = createSignal(Date.now());
  const [recording, setRecording] = createSignal(false);
  const [prepDone, setPrepDone] = createSignal(false);
  const [voiceObj, setVoiceObj] = createSignal<SpeechSynthesisVoice | null>(null);

  let bowlEl!: HTMLButtonElement, slipEl!: HTMLDivElement, cardEl!: HTMLDivElement;
  let ticker = 0, round = 0, answerStarted = 0;

  // ---- Pool ----------------------------------------------------------------
  const pool = createMemo(() => store.questions().filter(q => store.isPicked(q.section)));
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
    return RING * (1 - Math.max(0, Math.min(1, msLeft() / (duration() * 1000))));
  };
  const urgent = () => phase() === 'answer' && duration() > 0 && secsLeft() <= 10;

  function tick() {
    setNow(Date.now());
    if (msLeft() > 0) return;
    clearInterval(ticker);
    if (phase() === 'prep') { setPrepDone(true); chime(660); }
    else if (phase() === 'answer') { chime(880); leave('finish'); }
  }

  function startPhase(next: 'prep' | 'answer') {
    clearInterval(ticker);
    voice.cancel();
    setPrepDone(false);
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
    if (result !== 'done' && result !== 'cancelled') notify(result, 'error');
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
    if (!all.length) {
      if (store.pickedCount() === 0) notify('Pick at least one category first.', 'error');
      else props.openBank(store.data.settings.picked?.[0]);
      return;
    }
    let options = remaining();
    if (!options.length) { store.refill(all.map(q => q.id)); options = all; }
    const q = options[Math.floor(Math.random() * options.length)];
    store.markUsed(q.id);
    setCurrent(q);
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
      const ok = await startRecording({ qid: q.id, question: q.text, section: store.categoryName(q.section) }, () => id === round && phase() === 'mic');
      if (ok) { setRecording(true); startPhase('answer'); }
    } catch {
      if (id !== round) return;
      notify('The microphone didn’t start. Allow it in the browser, or turn off “Record my answers”.', 'error');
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
        id: crypto.randomUUID(), qid: q.id, question: q.text, section: store.categoryName(q.section),
        date: answerStarted, seconds: Math.round((Date.now() - answerStarted) / 1000),
      });
    }
    setRecording(false);
    if (action === 'refill') store.refill(pool().map(x => x.id));
    setPhase('ready');
    setCurrent(null);
    setSpokenAt(-1);
    notify(message || (action === 'refill' ? 'Every slip is back in the bowl.' : ''), /unavailable|No audio/.test(message) ? 'error' : 'info');
    if (action === 'skip') draw();
  }

  /** Settings that change the pool end the current round. */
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
    if (phase() === 'ready') { store.refill(pool().map(q => q.id)); notify('Every slip is back in the bowl.'); }
    else leave('refill');
  }

  // ---- Labels --------------------------------------------------------------
  const label = () => ({
    ready: remaining().length ? 'Draw a question' : pool().length ? 'Refill & draw' : store.pickedCount() ? 'Add questions' : 'Pick a category',
    drawing: 'Drawing…',
    narrating: 'Skip the reading',
    prep: 'Start my answer',
    mic: 'Waiting for microphone…',
    answer: recording() ? 'Finish & save' : 'Finish answer',
    finishing: 'Saving…',
  })[phase()];

  const caption = () => ({
    ready: 'Tap the bowl or press Space.',
    drawing: 'Picking one slip…',
    narrating: 'Listen closely, just like on stage.',
    prep: prepDone() ? 'Research time is up. Begin when you’re ready.' : 'Gather your thoughts, then take the floor.',
    mic: 'Allow the microphone to record your answer.',
    answer: recording() ? 'Recording. The floor is yours, candidate.' : 'The floor is yours, candidate.',
    finishing: 'Saving on this device…',
  })[phase()];

  const phaseLabel = () => ({
    narrating: 'Your question',
    prep: prepDone() ? 'Time to answer' : 'Research',
    mic: 'Microphone',
    answer: recording() ? 'Recording' : 'Answer',
  } as Record<string, string>)[phase()] ?? '';

  const inRound = () => ['narrating', 'prep', 'mic', 'answer'].includes(phase());
  const showCard = () => !['ready', 'drawing'].includes(phase());

  // ---- Keyboard + shake ----------------------------------------------------
  onMount(() => {
    const onKey = (e: KeyboardEvent) => {
      if (props.bankOpen() || (e.target as HTMLElement).closest('input, textarea, select, button, a, [role=menu], [role=listbox]')) return;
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

  const IconAction = (p: { label: string; disabled: boolean; onClick: () => void; children: JSX.Element }) => (
    <Tooltip openDelay={300}>
      <TooltipTrigger as={Button<'button'>} variant="ghost" size="icon" class="size-9 rounded-full text-muted-foreground hover:text-foreground"
        aria-label={p.label} disabled={p.disabled} onClick={p.onClick}>
        {p.children}
      </TooltipTrigger>
      <TooltipContent>{p.label}</TooltipContent>
    </Tooltip>
  );

  return (
    <main class="mx-auto grid max-w-6xl items-start gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section class="min-w-0">
        <div class="mb-5 sm:mb-6">
          <p class="text-xs font-medium uppercase tracking-[0.2em] text-gold">Pageant Q&amp;A practice</p>
          <h1 class="mt-1.5 font-display text-3xl tracking-tight sm:text-4xl">Draw a question. <em class="text-muted-foreground">Take the floor.</em></h1>
        </div>

        <CategoryPicker disabled={phase() !== 'ready'} onChange={reset} onManage={() => props.openBank(store.data.settings.picked?.[0])} />

        <Card class="relative overflow-hidden rounded-xl shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_40px_-12px_rgb(60_40_20/0.18)]">
          {/* soft champagne light behind the bowl */}
          <div aria-hidden="true" class="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_55%_at_50%_45%,var(--accent),transparent_70%)] opacity-80" />

          <div class="relative flex items-center justify-between border-b px-4 py-2.5 sm:px-5">
            <span class="text-sm text-muted-foreground">
              <span class="font-medium text-foreground tabular-nums">{remaining().length}</span> of {pool().length} slips left
            </span>
            <div class="flex items-center gap-0.5" role="group" aria-label="Round controls">
              <IconAction label="Skip to a new question" disabled={!inRound()} onClick={() => leave('skip')}><SkipForward class="size-4" /></IconAction>
              <IconAction label="End this round" disabled={!inRound()} onClick={() => leave('stop')}><Square class="size-4" /></IconAction>
              <IconAction label="Put every slip back" disabled={['finishing', 'drawing'].includes(phase()) || remaining().length === pool().length} onClick={refill}><RotateCcw class="size-4" /></IconAction>
            </div>
          </div>

          <div class="relative grid min-h-[400px] place-items-center px-4 py-8 sm:min-h-[440px] sm:px-10">
            <Show when={!showCard()}>
              <div class="relative w-full max-w-[400px]">
                <button type="button" ref={bowlEl} class="bowl w-full rounded-xl transition-transform duration-300 enabled:hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Draw a question from the bowl" disabled={phase() !== 'ready'} onClick={draw} innerHTML={bowlSVG()} />
                <div class="flyslip" ref={slipEl} hidden aria-hidden="true" />
              </div>
            </Show>

            <Show when={showCard()}>
              <div ref={cardEl} class="w-full max-w-2xl origin-top">
                <div class="flex items-center justify-between gap-3">
                  <span class="text-xs font-medium uppercase tracking-[0.18em] text-gold">{store.categoryName(current()?.section ?? '')}</span>
                  <Badge variant={phase() === 'answer' || phase() === 'mic' ? 'default' : 'secondary'}
                    class={cn('gap-1.5 rounded-full font-medium', recording() && 'bg-destructive text-destructive-foreground')}>
                    <Show when={recording()}><span class="size-1.5 animate-pulse rounded-full bg-current" /></Show>
                    {phaseLabel()}
                  </Badge>
                </div>

                <h2 class="mt-4 text-balance font-question text-[1.95rem] font-medium leading-[1.18] sm:text-[2.6rem]">
                  <For each={words()}>{w => (
                    <><span class={cn('question-word', w.at === nowWord() && 'now', nowWord() >= 0 && w.at < nowWord() && 'spoken')}>{w.w}</span>{' '}</>
                  )}</For>
                </h2>

                <Show when={S.keywords && current()}>
                  <ul class="mt-4 flex flex-wrap gap-1.5" aria-label="Keyword cues">
                    <For each={store.cuesFor(current()!)}>{c => (
                      <li class="rounded-full border bg-background/60 px-2.5 py-0.5 text-xs text-muted-foreground">{c}</li>
                    )}</For>
                  </ul>
                </Show>

                <div class="mt-7 flex items-center gap-4 border-t pt-6 sm:gap-6">
                  <div class={cn('relative size-16 shrink-0 sm:size-[76px]', urgent() && 'ring-urgent')}>
                    <svg viewBox="0 0 100 100" class="size-full -rotate-90" aria-hidden="true">
                      <circle class="ring-track" cx="50" cy="50" r="44" fill="none" stroke-width="5" />
                      <circle class="ring-arc" cx="50" cy="50" r="44" fill="none" stroke-width="5" stroke-linecap="round"
                        style={{ 'stroke-dasharray': `${RING}`, 'stroke-dashoffset': `${ringOffset()}`, opacity: !duration() && phase() !== 'narrating' ? 0.35 : 1 }} />
                    </svg>
                    <output class={cn('absolute inset-0 grid place-items-center text-base sm:text-lg font-semibold tabular-nums', urgent() && 'animate-pulse text-destructive')}>{clockText()}</output>
                  </div>

                  <div class="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap">
                    <Show when={['prep', 'narrating'].includes(phase())}>
                      <Button variant="outline" size="sm" class="rounded-full" onClick={() => (phase() === 'narrating' ? voice.cancel() : readQuestion())}>
                        {phase() === 'narrating' ? <VolumeX /> : <Volume2 />}
                        {phase() === 'narrating' ? 'Stop reading' : 'Read aloud'}
                      </Button>
                    </Show>
                    <Show when={phase() === 'prep'}>
                      <Button<'a'> as="a" variant="outline" size="sm" class="rounded-full" target="_blank" rel="noopener noreferrer"
                        href={'https://www.google.com/search?q=' + encodeURIComponent(current()?.text ?? '')}>
                        <Search /> Research
                      </Button>
                    </Show>
                    <Show when={phase() === 'answer' || phase() === 'mic'}>
                      <ol class="grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-muted-foreground sm:flex sm:flex-wrap sm:items-center sm:gap-x-2" aria-label="Answer flow">
                        <For each={['Answer it', 'Why', 'Example', 'Close strong']}>{(step, i) => (
                          <li class="flex items-center gap-2">
                            <Show when={i() > 0}><span class="hidden text-border sm:inline" aria-hidden="true">—</span></Show>
                            <span class="grid size-5 place-items-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground">{i() + 1}</span>
                            {step}
                          </li>
                        )}</For>
                      </ol>
                    </Show>
                  </div>
                </div>
              </div>
            </Show>
          </div>

          <div class="relative flex flex-col items-center gap-2 border-t bg-muted/40 px-4 py-5">
            <Button size="lg" class="h-12 w-full max-w-xs rounded-full text-[15px] shadow-sm" disabled={['drawing', 'mic', 'finishing'].includes(phase())} onClick={primary}>
              <Show when={phase() === 'prep' && S.record}><Mic /></Show>
              {label()}
            </Button>
            <p class="text-sm text-muted-foreground">{caption()}</p>
          </div>
        </Card>
      </section>

      <Settings phase={phase()} notify={notify} onPoolChange={reset} onVoice={setVoiceObj} />
    </main>
  );
}
