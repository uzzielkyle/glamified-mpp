import { createMemo, createResource, createSignal, For, onCleanup, Show } from 'solid-js';
import { CalendarDays, Check, Download, NotebookPen, Search, Star, ThumbsUp, Trash2, TrendingUp } from 'lucide-solid';
import { toast } from 'solid-sonner';
import { deleteAnswer, fileName, recordedAnswers, updateReview, type Answer, type Review } from '~/lib/answers';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { TextField, TextFieldInput, TextFieldTextArea } from '~/components/ui/text-field';
import { cn } from '~/lib/utils';
import OptionSelect from './OptionSelect';

const fmtSeconds = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const hasReview = (a: Answer) => Boolean(a.review && (a.review.rating || a.review.well?.trim() || a.review.improve?.trim()));

export default function History() {
  const [answers, { mutate, refetch }] = createResource(() => recordedAnswers().catch(() => null));
  const [query, setQuery] = createSignal('');
  const [section, setSection] = createSignal('all');
  const [reviewed, setReviewed] = createSignal('all');
  const [group, setGroup] = createSignal('day');

  const onVisible = () => { if (!document.hidden) refetch(); };
  document.addEventListener('visibilitychange', onVisible);
  onCleanup(() => document.removeEventListener('visibilitychange', onVisible));

  const all = () => answers() ?? [];
  const sectionOptions = createMemo(() => [
    { value: 'all', label: 'All categories' },
    ...[...new Set(all().map(a => a.section).filter(Boolean) as string[])].sort().map(s => ({ value: s, label: s })),
  ]);
  const stats = createMemo(() => {
    const list = all();
    const rated = list.filter(a => a.review?.rating);
    return {
      recordings: list.length,
      days: new Set(list.map(a => new Date(a.date).toDateString())).size,
      reviewed: list.filter(hasReview).length,
      average: rated.length ? rated.reduce((n, a) => n + a.review!.rating!, 0) / rated.length : null,
    };
  });

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    return all().filter(a =>
      (a.question + ' ' + (a.review?.well ?? '') + ' ' + (a.review?.improve ?? '')).toLowerCase().includes(q)
      && (section() === 'all' || section() === a.section)
      && (reviewed() === 'all' || (reviewed() === 'yes') === hasReview(a)));
  });

  const groups = createMemo(() => {
    const map = new Map<string, Answer[]>();
    for (const a of filtered()) {
      const d = new Date(a.date);
      const key = group() === 'day' ? d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
        : group() === 'section' ? a.section || 'Other' : '';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }
    return [...map];
  });

  async function remove(a: Answer) {
    try { await deleteAnswer(a.id); } catch { toast.error('That recording couldn’t be deleted.'); return; }
    mutate(list => list?.filter(x => x.id !== a.id) ?? null);
    toast('Recording deleted.');
  }

  function replace(next: Answer) {
    mutate(list => list?.map(x => (x.id === next.id ? next : x)) ?? null);
  }

  const Stat = (p: { value: string | number; label: string }) => (
    <div class="rounded-lg border bg-card px-4 py-3">
      <div class="font-sans text-2xl font-medium tabular-nums">{p.value}</div>
      <div class="text-xs text-muted-foreground">{p.label}</div>
    </div>
  );

  return (
    <main class="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <p class="text-xs font-medium uppercase tracking-[0.2em] text-gold">Your progress</p>
      <h1 class="mt-1.5 font-display text-3xl tracking-tight sm:text-4xl">Answer history</h1>
      <p class="mt-2 text-sm text-muted-foreground">Listen back, rate yourself, and note what to improve.</p>

      <div class="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat value={stats().recordings} label="Recordings" />
        <Stat value={stats().days} label="Practice days" />
        <Stat value={stats().reviewed} label="Reviewed" />
        <Stat value={stats().average === null ? '—' : stats().average!.toFixed(1)} label="Average rating" />
      </div>

      <Card class="mt-6 grid gap-3 rounded-xl p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
        <TextField class="relative" value={query()} onChange={setQuery}>
          <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <TextFieldInput type="search" placeholder="Search questions and notes" aria-label="Search questions and notes" class="h-9 bg-background pl-9" />
        </TextField>
        <div class="grid grid-cols-3 gap-2 sm:contents">
          <OptionSelect class="sm:w-40" label="Category" value={section()} onChange={setSection} options={sectionOptions()} />
          <OptionSelect class="sm:w-36" label="Review" value={reviewed()} onChange={setReviewed}
            options={[{ value: 'all', label: 'All' }, { value: 'no', label: 'Not reviewed' }, { value: 'yes', label: 'Reviewed' }]} />
          <OptionSelect class="sm:w-32" label="Group by" value={group()} onChange={setGroup}
            options={[{ value: 'day', label: 'By date' }, { value: 'section', label: 'By category' }, { value: 'none', label: 'No groups' }]} />
        </div>
      </Card>

      <Show when={answers() !== null} fallback={<p class="mt-10 text-center text-sm text-muted-foreground">Browser storage is unavailable here.</p>}>
        <Show when={!answers.loading}>
          <Show when={all().length} fallback={
            <div class="mt-10 rounded-xl border border-dashed p-10 text-center">
              <p class="font-display text-lg">No recordings yet</p>
              <p class="mt-1 text-sm text-muted-foreground">Turn on <span class="font-medium text-foreground">Record my answers</span> in Practice settings. Each recorded answer appears here.</p>
              <Button<'a'> as="a" href="#/" size="sm" class="mt-4 rounded-full">Start practising</Button>
            </div>
          }>
            <Show when={filtered().length} fallback={<p class="mt-10 text-center text-sm text-muted-foreground">No recordings match these filters.</p>}>
              <For each={groups()}>{([key, items]) => (
                <section class="mt-8">
                  <Show when={key}>
                    <h2 class="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <CalendarDays class="size-4" /> {key}
                    </h2>
                  </Show>
                  <div class="grid gap-3">
                    <For each={items}>{a => <Entry a={a} onDelete={() => remove(a)} onSaved={replace} />}</For>
                  </div>
                </section>
              )}</For>
            </Show>
          </Show>
        </Show>
      </Show>

      <p class="mt-10 text-center text-xs text-muted-foreground">Recordings and notes stay in this browser. Download recordings you want to keep elsewhere.</p>
    </main>
  );
}

function Stars(props: { value: number; onChange: (n: number) => void }) {
  return (
    <div class="flex items-center gap-0.5" role="radiogroup" aria-label="Rate this answer">
      <For each={[1, 2, 3, 4, 5]}>{n => (
        <button type="button" role="radio" aria-checked={props.value === n} aria-label={`${n} star${n === 1 ? '' : 's'}`}
          class="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => props.onChange(props.value === n ? 0 : n)}>
          <Star class={cn('size-[18px]', n <= props.value ? 'fill-gold text-gold' : 'text-muted-foreground/50')} stroke-width={1.5} />
        </button>
      )}</For>
    </div>
  );
}

function Entry(props: { a: Answer; onDelete: () => void; onSaved: (a: Answer) => void }) {
  const [armed, setArmed] = createSignal(false);
  const [editing, setEditing] = createSignal(false);
  const [well, setWell] = createSignal('');
  const [improve, setImprove] = createSignal('');
  const url = props.a.blob ? URL.createObjectURL(props.a.blob) : '';
  onCleanup(() => url && URL.revokeObjectURL(url));
  const d = new Date(props.a.date);
  const review = () => props.a.review ?? {};

  function del() {
    if (armed()) return props.onDelete();
    setArmed(true);
    setTimeout(() => setArmed(false), 3000);
  }

  async function save(next: Review, message = 'Notes saved.') {
    try {
      props.onSaved(await updateReview(props.a.id, next));
      if (message) toast.success(message);
      return true;
    } catch {
      toast.error('Couldn’t save your notes.');
      return false;
    }
  }

  const rate = (n: number) => save({ ...review(), rating: n || undefined }, '');
  function startEdit() { setWell(review().well ?? ''); setImprove(review().improve ?? ''); setEditing(true); }
  async function saveNotes() {
    if (await save({ ...review(), well: well().trim(), improve: improve().trim() })) setEditing(false);
  }

  const hasNotes = () => Boolean(review().well?.trim() || review().improve?.trim());

  return (
    <Card class="rounded-xl p-4 sm:p-5">
      <div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>{d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
          <Show when={props.a.section}><span aria-hidden="true">·</span><span>{props.a.section}</span></Show>
          <Show when={props.a.seconds}><span aria-hidden="true">·</span><span>{fmtSeconds(props.a.seconds!)}</span></Show>
        </div>
        <Stars value={review().rating ?? 0} onChange={rate} />
      </div>
      <h3 class="mt-1.5 font-question text-[1.35rem] font-medium leading-snug">{props.a.question}</h3>
      <audio src={url} controls preload="metadata" class="mt-3 h-10 w-full" />

      <Show when={editing()} fallback={
        <Show when={hasNotes()}>
          <div class="mt-4 grid gap-3 rounded-lg bg-muted/50 p-3.5 text-sm sm:grid-cols-2">
            <Show when={review().well?.trim()}>
              <div>
                <div class="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground"><ThumbsUp class="size-3.5" /> Went well</div>
                <p class="whitespace-pre-line leading-relaxed">{review().well}</p>
              </div>
            </Show>
            <Show when={review().improve?.trim()}>
              <div>
                <div class="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground"><TrendingUp class="size-3.5" /> To improve</div>
                <p class="whitespace-pre-line leading-relaxed">{review().improve}</p>
              </div>
            </Show>
          </div>
        </Show>
      }>
        <div class="mt-4 grid gap-3 sm:grid-cols-2">
          <TextField value={well()} onChange={setWell} class="grid gap-1.5">
            <label class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><ThumbsUp class="size-3.5" /> What went well</label>
            <TextFieldTextArea rows={3} placeholder="Clear opening, good example…" class="resize-none bg-background"
              ref={(el: HTMLTextAreaElement) => queueMicrotask(() => el.focus())} />
          </TextField>
          <TextField value={improve()} onChange={setImprove} class="grid gap-1.5">
            <label class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><TrendingUp class="size-3.5" /> What to improve</label>
            <TextFieldTextArea rows={3} placeholder="Slow down, fewer “ahh”, stronger closing…" class="resize-none bg-background" />
          </TextField>
        </div>
      </Show>

      <div class="mt-3 flex flex-wrap gap-1">
        <Show when={editing()} fallback={
          <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs text-muted-foreground" onClick={startEdit}>
            <NotebookPen class="!size-3.5" /> {hasNotes() ? 'Edit notes' : 'Add notes'}
          </Button>
        }>
          <Button size="sm" class="h-8 rounded-full px-3 text-xs" onClick={saveNotes}><Check class="!size-3.5" /> Save notes</Button>
          <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs" onClick={() => setEditing(false)}>Cancel</Button>
        </Show>
        <Button<'a'> as="a" href={url} download={fileName(props.a)} variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs text-muted-foreground">
          <Download class="!size-3.5" /> Download
        </Button>
        <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-destructive" classList={{ '!text-destructive': armed() }} onClick={del}>
          <Trash2 class="!size-3.5" /> {armed() ? 'Tap again to delete' : 'Delete'}
        </Button>
      </div>
    </Card>
  );
}
