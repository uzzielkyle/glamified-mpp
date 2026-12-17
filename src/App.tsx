import { createSignal, Match, onCleanup, Switch } from 'solid-js';
import { Crown, Library, Monitor, Moon, Sun } from 'lucide-solid';
import { toast } from 'solid-sonner';
import Practice from '~/components/Practice';
import History from '~/components/History';
import About from '~/components/About';
import Bank from '~/components/Bank';
import { Button } from '~/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu';
import { Toaster } from '~/components/ui/sonner';
import { fileName, setRescueHandler, type Answer } from '~/lib/answers';
import { setTheme, theme, type Theme } from '~/lib/theme';
import { cn } from '~/lib/utils';

type View = 'practice' | 'history' | 'about';
const viewFromHash = (): View => (location.hash === '#/history' ? 'history' : location.hash === '#/about' ? 'about' : 'practice');

export default function App() {
  const [view, setView] = createSignal<View>(viewFromHash());
  const onHash = () => { setView(viewFromHash()); scrollTo({ top: 0 }); };
  window.addEventListener('hashchange', onHash);
  onCleanup(() => window.removeEventListener('hashchange', onHash));

  let bank!: { open: (section?: string) => void; isOpen: () => boolean };

  // A recording that couldn't be stored is offered as a download instead.
  setRescueHandler((a: Answer) => {
    if (!a.blob) return;
    const url = URL.createObjectURL(a.blob);
    toast.error('Browser storage is full or blocked', {
      description: 'Download this recording before closing the app.',
      duration: Infinity,
      action: { label: 'Download', onClick: () => Object.assign(document.createElement('a'), { href: url, download: fileName(a) }).click() },
    });
  });

  const navLink = (to: View, label: string) => (
    <a
      href={to === 'practice' ? '#/' : `#/${to}`}
      aria-current={view() === to ? 'page' : undefined}
      class={cn(
        'rounded-full px-3 py-1.5 text-sm font-medium transition-colors sm:px-3.5',
        view() === to ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:text-foreground',
      )}
    >{label}</a>
  );

  const ThemeIcon = () => (theme() === 'dark' ? <Moon /> : theme() === 'light' ? <Sun /> : <Monitor />);

  return (
    <div class="min-h-dvh">
      <header class="sticky top-0 z-30 border-b bg-background/80 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div class="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <a href="#/" class="flex items-center gap-2.5">
            <span class="grid size-9 place-items-center rounded-full border border-gold/50 bg-accent text-gold">
              <Crown class="size-4" stroke-width={1.75} />
            </span>
            <span class="hidden font-display text-lg tracking-tight sm:inline">Glamified <em class="text-gold">MPP</em></span>
          </a>
          <nav class="flex items-center gap-0.5 sm:gap-1">
            {navLink('practice', 'Practice')}
            {navLink('history', 'History')}
            {navLink('about', 'About')}
            <Button variant="ghost" size="icon" class="rounded-full" aria-label="Question bank" title="Question bank" onClick={() => bank.open()}>
              <Library />
            </Button>
            <DropdownMenu placement="bottom-end">
              <DropdownMenuTrigger as={Button<'button'>} variant="ghost" size="icon" class="rounded-full" aria-label="Theme">
                <ThemeIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent class="w-40">
                <DropdownMenuRadioGroup value={theme()} onChange={v => setTheme(v as Theme)}>
                  <DropdownMenuRadioItem value="light">Light</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="dark">Dark</DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="system">Match device</DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>
        </div>
      </header>

      <Switch>
        <Match when={view() === 'practice'}><Practice openBank={s => bank.open(s)} bankOpen={() => bank.isOpen()} /></Match>
        <Match when={view() === 'history'}><History /></Match>
        <Match when={view() === 'about'}><About /></Match>
      </Switch>

      <Bank ref={api => (bank = api)} />
      <Toaster position="bottom-center" theme={theme()} />
    </div>
  );
}
