import { createSignal, For, Match, onCleanup, Show, Switch } from 'solid-js';
import Practice from './components/Practice';
import History from './components/History';
import Bank from './components/Bank';
import { fileName, setRescueHandler, type Answer } from './lib/answers';

type View = 'practice' | 'history';
const viewFromHash = (): View => (location.hash === '#/history' ? 'history' : 'practice');

export default function App() {
  const [view, setView] = createSignal<View>(viewFromHash());
  const onHash = () => setView(viewFromHash());
  window.addEventListener('hashchange', onHash);
  onCleanup(() => window.removeEventListener('hashchange', onHash));

  let bank!: { open: (section?: string) => void; isOpen: () => boolean };

  // Recordings that couldn't be stored are offered as downloads instead.
  const [rescued, setRescued] = createSignal<{ name: string; url: string }[]>([]);
  setRescueHandler((a: Answer) => {
    if (a.blob) setRescued(r => [...r, { name: fileName(a), url: URL.createObjectURL(a.blob!) }]);
  });

  return (
    <>
      <header class="topbar">
        <a class="brand" href="#/">
          <span class="seal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 4l4.5 8L21 8l-2 11H5z" /></svg></span>
          <span>Jaja’s <em>Practice Room</em></span>
        </a>
        <nav>
          <a href="#/" aria-current={view() === 'practice' ? 'page' : undefined}>Practice</a>
          <a href="#/history" aria-current={view() === 'history' ? 'page' : undefined}>History</a>
          <button type="button" onClick={() => bank.open()}>Questions</button>
        </nav>
      </header>

      <Show when={rescued().length}>
        <div class="rescue" role="alert">
          Browser storage is full or blocked. Download these recordings before closing the app:
          <For each={rescued()}>{r => <a class="link" href={r.url} download={r.name}>{r.name}</a>}</For>
        </div>
      </Show>

      <Switch>
        <Match when={view() === 'practice'}><Practice openBank={s => bank.open(s)} bankOpen={() => bank.isOpen()} /></Match>
        <Match when={view() === 'history'}><History /></Match>
      </Switch>

      <Bank ref={api => (bank = api)} />
    </>
  );
}
