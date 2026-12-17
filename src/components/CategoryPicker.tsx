import { createMemo, For, Show } from 'solid-js';
import { Check, ChevronDown, Settings2 } from 'lucide-solid';
import * as store from '~/lib/store';
import { cn } from '~/lib/utils';

/** Tap-to-select category chips. Only questions from picked categories go in the bowl. */
export default function CategoryPicker(props: { disabled: boolean; onChange: () => void; onManage: () => void }) {
  const counts = createMemo(() => {
    const m = new Map<string, number>();
    for (const q of store.questions()) m.set(q.section, (m.get(q.section) ?? 0) + 1);
    return m;
  });
  const total = () => store.categories().length;
  const picked = () => store.pickedCount();

  const act = (fn: () => void) => () => { if (props.disabled) return; fn(); props.onChange(); };
  const open = () => store.settings.categoriesOpen;
  const toggleOpen = () => store.setSetting('categoriesOpen', !open());
  const summary = () => {
    const names = store.categories().filter(c => store.isPicked(c.id)).map(c => c.name);
    if (!names.length) return 'None selected';
    if (names.length === total()) return 'All categories';
    return names.join(', ');
  };

  return (
    <div class="mb-5">
      <div class="mb-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <button type="button" aria-expanded={open()} aria-controls="category-chips" onClick={toggleOpen}
          class="group flex min-w-0 items-center gap-1.5 rounded-md text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown class={cn('size-4 shrink-0 text-muted-foreground transition-transform group-hover:text-foreground', !open() && '-rotate-90')} />
          <span class="font-medium">Categories</span>
          <span class="font-normal text-muted-foreground">· {picked() === total() ? 'all' : `${picked()} of ${total()}`} selected</span>
        </button>
        <div class="flex items-center gap-3 text-sm">
          <Show when={open()}>
            <button type="button" class="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50" disabled={props.disabled || picked() === total()} onClick={act(store.pickAll)}>All</button>
            <button type="button" class="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50" disabled={props.disabled || picked() === 0} onClick={act(store.pickNone)}>Clear</button>
          </Show>
          <button type="button" class="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={props.onManage}>
            <Settings2 class="size-3.5" /> Manage
          </button>
        </div>
      </div>
      <Show when={!open()}>
        <button type="button" onClick={toggleOpen}
          class="w-full truncate rounded-full border bg-card px-4 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-gold/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {summary()}
        </button>
      </Show>
      <Show when={open()}>
      <div id="category-chips" class="-mx-4 grid auto-cols-max grid-flow-col grid-rows-2 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Question categories">
        <For each={store.categories()}>{c => {
          const on = () => store.isPicked(c.id);
          return (
            <button
              type="button"
              aria-pressed={on()}
              disabled={props.disabled}
              onClick={act(() => store.togglePick(c.id))}
              class={cn(
                'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors sm:h-9 sm:px-3.5 sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
                on()
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'bg-card text-muted-foreground hover:border-gold/60 hover:text-foreground',
              )}
            >
              <Show when={on()}><Check class="size-3.5" stroke-width={2.5} /></Show>
              {c.name}
              <span class={cn('text-xs tabular-nums', on() ? 'opacity-70' : 'opacity-60')}>{counts().get(c.id) ?? 0}</span>
            </button>
          );
        }}</For>
      </div>
      </Show>
    </div>
  );
}
