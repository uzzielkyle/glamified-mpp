import { createMemo, createResource, createSignal, For, onCleanup, Show } from 'solid-js';
import { allAnswers, deleteAnswer, fileName, type Answer } from '../lib/answers';

const fmtSeconds = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);

export default function History() {
  const [answers, { mutate, refetch }] = createResource(() => allAnswers().catch(() => null));
  const [query, setQuery] = createSignal('');
  const [section, setSection] = createSignal('');
  const [audio, setAudio] = createSignal('');
  const [group, setGroup] = createSignal<'day' | 'section' | 'none'>('day');

  const onVisible = () => { if (!document.hidden) refetch(); };
  document.addEventListener('visibilitychange', onVisible);
  onCleanup(() => document.removeEventListener('visibilitychange', onVisible));

  const all = () => answers() ?? [];
  const sections = createMemo(() => [...new Set(all().map(a => a.section).filter(Boolean) as string[])].sort());
  const stats = () => {
    const list = all();
    if (!list.length) return 'Your history starts with your first answer.';
    const days = new Set(list.map(a => new Date(a.date).toDateString())).size;
    const rec = list.filter(a => a.blob).length;
    return `${list.length} answer${list.length === 1 ? '' : 's'} · ${days} practice day${days === 1 ? '' : 's'} · ${rec} recorded`;
  };

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    return all().filter(a => a.question.toLowerCase().includes(q)
      && (!section() || section() === a.section)
      && (!audio() || (audio() === 'yes') === Boolean(a.blob)));
  });

  const groups = createMemo(() => {
    const map = new Map<string, Answer[]>();
    for (const a of filtered()) {
      const d = new Date(a.date);
      const key = group() === 'day' ? d.toLocaleDateString(undefined, { dateStyle: 'full' }) : group() === 'section' ? a.section || 'Other' : '';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(a);
    }
    return [...map];
  });

  async function remove(a: Answer) {
    await deleteAnswer(a.id);
    mutate(list => list?.filter(x => x.id !== a.id) ?? null);
  }

  return (
    <main class="archive">
      <div class="intro">
        <p class="kicker">Your journey so far</p>
        <h1>Answer <em>history</em></h1>
        <p class="stats">{answers.loading ? '' : stats()}</p>
      </div>

      <section class="filters" aria-label="Filter answers">
        <label class="field">Find a question<input type="search" placeholder="Search questions" onInput={e => setQuery(e.currentTarget.value)} /></label>
        <label class="field">Section
          <select onChange={e => setSection(e.currentTarget.value)}>
            <option value="">All sections</option>
            <For each={sections()}>{s => <option value={s}>{s}</option>}</For>
          </select>
        </label>
        <label class="field">Recordings
          <select onChange={e => setAudio(e.currentTarget.value)}>
            <option value="">All answers</option><option value="yes">With recording</option><option value="no">Without recording</option>
          </select>
        </label>
        <label class="field">Group by
          <select onChange={e => setGroup(e.currentTarget.value as 'day')}>
            <option value="day">Date</option><option value="section">Section</option><option value="none">No grouping</option>
          </select>
        </label>
      </section>

      <p class="summary" role="status">
        {answers() === null ? 'Browser storage is unavailable here.'
          : answers.loading ? 'Loading answers…'
          : filtered().length ? `Showing ${filtered().length} answer${filtered().length === 1 ? '' : 's'}`
          : all().length ? 'No answers match these filters.' : ''}
      </p>

      <For each={groups()}>{([key, items]) => (
        <section class="group">
          <Show when={key}><h2>{key}</h2></Show>
          <For each={items}>{a => <Entry a={a} onDelete={() => remove(a)} />}</For>
        </section>
      )}</For>

      <p class="hint center">History lives in this browser. Download recordings you want to keep somewhere else.</p>
    </main>
  );
}

function Entry(props: { a: Answer; onDelete: () => void }) {
  const [armed, setArmed] = createSignal(false);
  const url = props.a.blob ? URL.createObjectURL(props.a.blob) : '';
  onCleanup(() => url && URL.revokeObjectURL(url));
  const d = new Date(props.a.date);
  const meta = [
    d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
    props.a.section,
    props.a.seconds ? fmtSeconds(props.a.seconds) : '',
    props.a.blob ? 'Recorded' : '',
  ].filter(Boolean).join(' · ');

  function del() {
    if (armed()) return props.onDelete();
    setArmed(true);
    setTimeout(() => setArmed(false), 3000);
  }

  return (
    <article class="entry">
      <p class="meta">{meta}</p>
      <h3>{props.a.question}</h3>
      <Show when={url}><audio src={url} controls preload="metadata" /></Show>
      <div class="rowtools">
        <Show when={url}><a class="link" href={url} download={fileName(props.a)}>Download</a></Show>
        <button type="button" class="link danger" onClick={del}>{armed() ? 'Tap again to delete' : 'Delete'}</button>
      </div>
    </article>
  );
}
