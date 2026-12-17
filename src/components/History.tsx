import { createMemo, createResource, createSignal, For, onCleanup, Show } from 'solid-js';
import { CalendarDays, Download, Mic, Search, Trash2 } from 'lucide-solid';
import { toast } from 'solid-sonner';
import { allAnswers, deleteAnswer, fileName, type Answer } from '~/lib/answers';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card } from '~/components/ui/card';
import { TextField, TextFieldInput } from '~/components/ui/text-field';
import OptionSelect from './OptionSelect';

const fmtSeconds = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

export default function History() {
  const [answers, { mutate, refetch }] = createResource(() => allAnswers().catch(() => null));
  const [query, setQuery] = createSignal('');
  const [section, setSection] = createSignal('all');
  const [audio, setAudio] = createSignal('all');
  const [group, setGroup] = createSignal('day');

  const onVisible = () => { if (!document.hidden) refetch(); };
  document.addEventListener('visibilitychange', onVisible);
  onCleanup(() => document.removeEventListener('visibilitychange', onVisible));

  const all = () => answers() ?? [];
  const sectionOptions = createMemo(() => [
    { value: 'all', label: 'All sections' },
    ...[...new Set(all().map(a => a.section).filter(Boolean) as string[])].sort().map(s => ({ value: s, label: s })),
  ]);
  const stats = createMemo(() => {
    const list = all();
    return {
      answers: list.length,
      days: new Set(list.map(a => new Date(a.date).toDateString())).size,
      recorded: list.filter(a => a.blob).length,
    };
  });

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    return all().filter(a => a.question.toLowerCase().includes(q)
      && (section() === 'all' || section() === a.section)
      && (audio() === 'all' || (audio() === 'yes') === Boolean(a.blob)));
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
    try { await deleteAnswer(a.id); } catch { toast.error('That answer couldn’t be deleted.'); return; }
    mutate(list => list?.filter(x => x.id !== a.id) ?? null);
    toast('Answer deleted.');
  }

  const Stat = (p: { value: number; label: string }) => (
    <div class="rounded-lg border bg-card px-4 py-3">
      <div class="font-display text-2xl font-semibold lining-nums tabular-nums">{p.value}</div>
      <div class="text-xs text-muted-foreground">{p.label}</div>
    </div>
  );

  return (
    <main class="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <p class="text-xs font-medium uppercase tracking-[0.2em] text-gold">Your progress</p>
      <h1 class="mt-1.5 font-display text-3xl tracking-tight sm:text-4xl">Answer history</h1>

      <div class="mt-6 grid grid-cols-3 gap-3">
        <Stat value={stats().answers} label="Answers" />
        <Stat value={stats().days} label="Practice days" />
        <Stat value={stats().recorded} label="Recorded" />
      </div>

      <Card class="mt-6 grid gap-3 rounded-xl p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-center">
        <TextField class="relative" value={query()} onChange={setQuery}>
          <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <TextFieldInput type="search" placeholder="Search questions" aria-label="Search questions" class="h-9 bg-background pl-9" />
        </TextField>
        <div class="grid grid-cols-3 gap-2 sm:contents">
          <OptionSelect class="sm:w-40" label="Section" value={section()} onChange={setSection} options={sectionOptions()} />
          <OptionSelect class="sm:w-36" label="Recordings" value={audio()} onChange={setAudio}
            options={[{ value: 'all', label: 'All answers' }, { value: 'yes', label: 'Recorded' }, { value: 'no', label: 'Not recorded' }]} />
          <OptionSelect class="sm:w-32" label="Group by" value={group()} onChange={setGroup}
            options={[{ value: 'day', label: 'By date' }, { value: 'section', label: 'By section' }, { value: 'none', label: 'No groups' }]} />
        </div>
      </Card>

      <Show when={answers() !== null} fallback={<p class="mt-10 text-center text-sm text-muted-foreground">Browser storage is unavailable here.</p>}>
        <Show when={!answers.loading}>
          <Show when={all().length} fallback={
            <div class="mt-10 rounded-xl border border-dashed p-10 text-center">
              <p class="font-display text-lg">No answers yet</p>
              <p class="mt-1 text-sm text-muted-foreground">Finish your first answer on the Practice page and it will appear here.</p>
              <Button<'a'> as="a" href="#/" size="sm" class="mt-4 rounded-full">Start practising</Button>
            </div>
          }>
            <Show when={filtered().length} fallback={<p class="mt-10 text-center text-sm text-muted-foreground">No answers match these filters.</p>}>
              <For each={groups()}>{([key, items]) => (
                <section class="mt-8">
                  <Show when={key}>
                    <h2 class="mb-3 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                      <CalendarDays class="size-4" /> {key}
                    </h2>
                  </Show>
                  <div class="grid gap-3">
                    <For each={items}>{a => <Entry a={a} onDelete={() => remove(a)} />}</For>
                  </div>
                </section>
              )}</For>
            </Show>
          </Show>
        </Show>
      </Show>

      <p class="mt-10 text-center text-xs text-muted-foreground">History stays in this browser. Download recordings you want to keep elsewhere.</p>
    </main>
  );
}

function Entry(props: { a: Answer; onDelete: () => void }) {
  const [armed, setArmed] = createSignal(false);
  const url = props.a.blob ? URL.createObjectURL(props.a.blob) : '';
  onCleanup(() => url && URL.revokeObjectURL(url));
  const d = new Date(props.a.date);

  function del() {
    if (armed()) return props.onDelete();
    setArmed(true);
    setTimeout(() => setArmed(false), 3000);
  }

  return (
    <Card class="rounded-xl p-4 sm:p-5">
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>{d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
        <Show when={props.a.section}><span aria-hidden="true">·</span><span>{props.a.section}</span></Show>
        <Show when={props.a.seconds}><span aria-hidden="true">·</span><span>{fmtSeconds(props.a.seconds!)}</span></Show>
        <Show when={url}><Badge variant="secondary" class="ml-1 gap-1 rounded-full text-[10px]"><Mic class="size-3" /> Recorded</Badge></Show>
      </div>
      <h3 class="mt-1.5 font-question text-[1.35rem] font-medium leading-snug">{props.a.question}</h3>
      <Show when={url}><audio src={url} controls preload="metadata" class="mt-3 h-10 w-full" /></Show>
      <div class="mt-3 flex gap-1">
        <Show when={url}>
          <Button<'a'> as="a" href={url} download={fileName(props.a)} variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs text-muted-foreground">
            <Download class="!size-3.5" /> Download
          </Button>
        </Show>
        <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs text-muted-foreground hover:text-destructive" classList={{ '!text-destructive': armed() }} onClick={del}>
          <Trash2 class="!size-3.5" /> {armed() ? 'Tap again to delete' : 'Delete'}
        </Button>
      </div>
    </Card>
  );
}
