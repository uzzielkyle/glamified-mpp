import { createResource, For, Show, type JSX } from 'solid-js';
import {
  BookOpen, CheckCircle2, Clock, Crown, Download, FolderOpen, History as HistoryIcon, Layers, Mail, MessageCircle,
  Mic, Moon, ShieldCheck, Shuffle, Sparkles, Volume2, WifiOff, XCircle,
} from 'lucide-solid';
import { toast } from 'solid-sonner';
import * as store from '~/lib/store';
import * as voice from '~/lib/speech';
import { allAnswers } from '~/lib/answers';
import { canInstall, install, isInstalled } from '~/lib/install';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { cn } from '~/lib/utils';

const VERSION = __APP_VERSION__;

const DEVELOPER = {
  name: 'Uzziel Kyle R. Ynciong',
  title: 'Software Solutions Developer',
  tagline: 'Custom Business Systems, Websites, and Mobile Applications',
  messenger: 'https://m.me/uzzielkyle',
  email: 'uzzielynciong@gmail.com',
};

const CHANGELOG = [
  {
    version: '2.2.0', date: 'December 2026', items: [
      'New fonts: Bodoni Moda, Cormorant Garamond and Jost',
      'Minimize the category picker',
      'Rate each recording and note what went well and what to improve',
      'History now keeps recorded answers only',
      '“Hear it” turns off on devices without a speech voice',
    ],
  },
  {
    version: '2.1.0', date: 'December 2026', items: [
      'New name: Glamified MPP',
      'Category buttons: pick any mix of categories for the bowl',
      'Seven new categories, 225 questions in all',
      'Create, rename and remove your own categories',
      'This About page',
    ],
  },
  {
    version: '2.0.0', date: 'December 2026', items: [
      'Rebuilt as an offline app you can install',
      'Smart voice reader with word highlighting',
      'Light and dark themes',
    ],
  },
  { version: '1.0.0', date: '2026', items: ['First version'] },
];

const FEATURES: { icon: () => JSX.Element; title: string; text: string }[] = [
  { icon: () => <Shuffle />, title: 'Question bowl', text: 'Random draw, no repeats until refilled' },
  { icon: () => <Layers />, title: 'Categories', text: 'Mix any topics you want to practise' },
  { icon: () => <Volume2 />, title: 'Voice reader', text: 'Hear the question like on stage' },
  { icon: () => <Clock />, title: 'Timers', text: 'Research and answer countdowns' },
  { icon: () => <Mic />, title: 'Recording', text: 'Listen back to your answers' },
  { icon: () => <HistoryIcon />, title: 'Self-review', text: 'Rate recordings, note what to improve' },
  { icon: () => <WifiOff />, title: 'Works offline', text: 'Install it and practise anywhere' },
  { icon: () => <Moon />, title: 'Light & dark', text: 'Follows your device' },
];

function formatBytes(n: number) {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(1)} GB`;
}

/** A bento tile. */
function Tile(props: { class?: string; children: JSX.Element }) {
  return <section class={cn('rounded-xl border bg-card p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04)] sm:p-6', props.class)}>{props.children}</section>;
}

const TileTitle = (p: { children: JSX.Element }) => (
  <h2 class="mb-4 flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">{p.children}</h2>
);

function Status(props: { ok: boolean; label: string; detail?: string }) {
  return (
    <li class="flex items-start gap-3 py-2.5">
      <Show when={props.ok} fallback={<XCircle class="mt-0.5 size-4 shrink-0 text-muted-foreground" />}>
        <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-gold" />
      </Show>
      <div class="min-w-0">
        <div class="text-sm font-medium">{props.label}</div>
        <Show when={props.detail}><div class="text-xs text-muted-foreground">{props.detail}</div></Show>
      </div>
    </li>
  );
}

export default function About() {
  const [device] = createResource(async () => {
    const [voices, estimate, answers] = await Promise.all([
      voice.voicesReady(),
      navigator.storage?.estimate?.().catch(() => null) ?? Promise.resolve(null),
      allAnswers().catch(() => []),
    ]);
    return {
      voices,
      used: estimate?.usage ?? null,
      quota: estimate?.quota ?? null,
      recordings: answers.filter(a => a.blob).length,
      offline: Boolean(navigator.serviceWorker?.controller),
    };
  });

  async function doInstall() {
    if (await install()) toast.success('Installed. Open it from your home screen or app list.');
  }

  const best = () => device()?.voices[0] ?? null;

  return (
    <main class="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <p class="text-xs font-medium uppercase tracking-[0.2em] text-gold">System information</p>
      <h1 class="mt-1.5 font-display text-3xl tracking-tight sm:text-4xl">About this app</h1>

      <div class="mt-6 grid gap-4 md:grid-cols-6">
        {/* Hero */}
        <Tile class="relative overflow-hidden md:col-span-4">
          <div aria-hidden="true" class="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-[radial-gradient(circle,var(--gold-soft),transparent_70%)] opacity-70" />
          <div class="relative">
            <span class="grid size-12 place-items-center rounded-full border border-gold/50 bg-accent text-gold">
              <Crown class="size-6" stroke-width={1.5} />
            </span>
            <h2 class="mt-5 font-display text-3xl tracking-tight sm:text-4xl">Glamified <em class="text-gold">MPP</em></h2>
            <p class="mt-1 text-muted-foreground">Ms. Puerto Princesa Q&amp;A practice</p>
            <p class="mt-4 max-w-md text-sm leading-relaxed">
              Draw a question from the bowl, gather your thoughts, and answer against the clock, just like on pageant night.
            </p>
            <div class="mt-5 flex flex-wrap items-center gap-2">
              <Badge class="rounded-full px-3 py-1 font-medium">Version {VERSION}</Badge>
              <Badge variant="secondary" class="rounded-full px-3 py-1 font-medium">{store.questions().length} questions</Badge>
              <Badge variant="secondary" class="rounded-full px-3 py-1 font-medium">{store.categories().length} categories</Badge>
            </div>
          </div>
        </Tile>

        {/* Developer */}
        <Tile class="flex flex-col md:col-span-2 md:row-span-2">
          <TileTitle><Sparkles class="size-3.5" /> Developer</TileTitle>
          <h3 class="font-display text-xl leading-tight">{DEVELOPER.name}</h3>
          <p class="mt-1 text-sm font-medium text-gold">{DEVELOPER.title}</p>
          <p class="mt-2 text-sm leading-relaxed text-muted-foreground">{DEVELOPER.tagline}</p>
          <div class="mt-auto grid gap-2 pt-6">
            <Button<'a'> as="a" href={DEVELOPER.messenger} target="_blank" rel="noopener noreferrer" class="rounded-full">
              <MessageCircle /> Message on Messenger
            </Button>
            <Button<'a'> as="a" href={`mailto:${DEVELOPER.email}?subject=${encodeURIComponent('Glamified MPP')}`} variant="outline" class="rounded-full">
              <Mail /> Send an email
            </Button>
            <p class="mt-1 text-center text-xs text-muted-foreground break-all">{DEVELOPER.email}</p>
          </div>
        </Tile>

        {/* Quick numbers */}
        <Tile class="md:col-span-2">
          <BookOpen class="size-5 text-gold" />
          <div class="mt-3 font-sans text-4xl font-light tabular-nums">{store.questions().length}</div>
          <div class="text-sm text-muted-foreground">questions in the bank</div>
        </Tile>
        <Tile class="md:col-span-2">
          <FolderOpen class="size-5 text-gold" />
          <div class="mt-3 font-sans text-4xl font-light tabular-nums">{store.categories().length}</div>
          <div class="text-sm text-muted-foreground">categories to choose from</div>
        </Tile>

        {/* Features */}
        <Tile class="md:col-span-4">
          <TileTitle><Layers class="size-3.5" /> Features</TileTitle>
          <ul class="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
            <For each={FEATURES}>{f => (
              <li>
                <span class="grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground [&_svg]:size-4">{f.icon()}</span>
                <div class="mt-2.5 text-sm font-medium">{f.title}</div>
                <div class="mt-0.5 text-xs leading-snug text-muted-foreground">{f.text}</div>
              </li>
            )}</For>
          </ul>
        </Tile>

        {/* Privacy */}
        <Tile class="bg-accent/60 md:col-span-2">
          <TileTitle><ShieldCheck class="size-3.5" /> Privacy</TileTitle>
          <p class="font-display text-lg leading-snug">Everything stays on this device.</p>
          <p class="mt-2 text-sm leading-relaxed text-muted-foreground">
            Your questions, answers and recordings are saved in this browser only. Nothing is uploaded, and there are no accounts or tracking.
          </p>
        </Tile>

        {/* Device & storage */}
        <Tile class="md:col-span-3">
          <TileTitle><WifiOff class="size-3.5" /> This device</TileTitle>
          <Show when={device()} fallback={<p class="text-sm text-muted-foreground">Checking…</p>}>
            {d => (
              <>
                <ul class="divide-y">
                  <Status ok={d().offline} label={d().offline ? 'Ready to work offline' : 'Not ready offline yet'}
                    detail={d().offline ? 'The app is saved on this device.' : 'Reload the page once while online.'} />
                  <Status ok={isInstalled()} label={isInstalled() ? 'Installed as an app' : 'Running in the browser'}
                    detail={isInstalled() ? undefined : 'Install it for a full-screen app on your home screen.'} />
                  <Status ok={voice.supported && d().voices.length > 0}
                    label={!voice.supported ? 'Voice reading not supported' : d().voices.length ? `${d().voices.length} English voice${d().voices.length === 1 ? '' : 's'} found` : 'No English voice installed'}
                    detail={best() ? `Best: ${voice.voiceLabel(best())}` : undefined} />
                  <Status ok={true} label={`${d().recordings} recording${d().recordings === 1 ? '' : 's'} saved`}
                    detail={d().used !== null ? `Using ${formatBytes(d().used!)} of storage${d().quota ? ` (of ${formatBytes(d().quota!)} available)` : ''}` : undefined} />
                </ul>
                <Show when={canInstall() && !isInstalled()}>
                  <Button class="mt-4 rounded-full" onClick={doInstall}><Download /> Install app</Button>
                </Show>
              </>
            )}
          </Show>
        </Tile>

        {/* What's new */}
        <Tile class="md:col-span-3">
          <TileTitle><Sparkles class="size-3.5" /> What’s new</TileTitle>
          <ol class="grid gap-5">
            <For each={CHANGELOG}>{(entry, i) => (
              <li class="grid grid-cols-[auto_1fr] gap-x-3">
                <span class={cn('mt-1.5 size-2 rounded-full', i() === 0 ? 'bg-gold' : 'bg-border')} />
                <div>
                  <div class="flex items-baseline gap-2">
                    <span class="text-sm font-semibold">v{entry.version}</span>
                    <span class="text-xs text-muted-foreground">{entry.date}</span>
                  </div>
                  <ul class="mt-1.5 grid gap-1 text-sm text-muted-foreground">
                    <For each={entry.items}>{item => <li>{item}</li>}</For>
                  </ul>
                </div>
              </li>
            )}</For>
          </ol>
        </Tile>
      </div>

      <p class="mt-10 text-center text-xs text-muted-foreground">
        Glamified MPP v{VERSION} · Made by {DEVELOPER.name}
      </p>
    </main>
  );
}
