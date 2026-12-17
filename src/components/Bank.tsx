import { createSignal, For, Show } from 'solid-js';
import { FolderPlus, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-solid';
import { toast } from 'solid-sonner';
import * as store from '~/lib/store';
import type { Question } from '~/lib/questions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { TextField, TextFieldInput, TextFieldTextArea } from '~/components/ui/text-field';
import OptionSelect from './OptionSelect';

/** Question bank: manage categories; browse, add, import, edit, delete and restore questions. */
export default function Bank(props: { ref: (api: { open: (section?: string) => void; isOpen: () => boolean }) => void }) {
  let fileInput!: HTMLInputElement;
  const [open, setOpen] = createSignal(false);
  const [chosen, setChosen] = createSignal('');
  const [entry, setEntry] = createSignal('');
  // Category editing: 'new' | 'rename' | null
  const [catMode, setCatMode] = createSignal<'new' | 'rename' | null>(null);
  const [catName, setCatName] = createSignal('');
  const [armed, setArmed] = createSignal(false);

  const first = () => store.categories()[0]?.id ?? '';
  // Fall back to the first category if the chosen one was removed.
  const section = () => (store.categories().some(c => c.id === chosen()) ? chosen() : first());
  const current = () => store.categories().find(c => c.id === section());

  props.ref({
    open(s) { setChosen(s && store.categories().some(c => c.id === s) ? s : first()); setCatMode(null); setOpen(true); },
    isOpen: open,
  });

  const items = () => store.questions().filter(q => q.section === section());
  const deleted = () => store.deletedBuiltIns().filter(q => store.categories().some(c => c.id === q.section)).length;
  const hidden = () => store.hiddenCategories().length;
  const categoryOptions = () => store.categories().map(c => ({ value: c.id, label: c.name }));

  function saveCategory() {
    if (catMode() === 'new') {
      const { id, error } = store.addCategory(catName());
      if (error) { toast.error(error); return; }
      setChosen(id!);
      toast.success(`Category “${catName().trim()}” added. Add its first question below.`);
    } else {
      const error = store.renameCategory(section(), catName());
      if (error) { toast.error(error); return; }
      toast.success('Category renamed.');
    }
    setCatMode(null);
  }

  function removeCategory() {
    const c = current();
    if (!c) return;
    if (!armed()) { setArmed(true); setTimeout(() => setArmed(false), 3000); return; }
    setArmed(false);
    store.deleteCategory(c.id);
    toast(c.builtIn ? `“${c.name}” removed. You can restore it at the bottom of the bank.` : `“${c.name}” and its questions were deleted.`);
  }

  function add(lines: string[]) {
    const n = store.addQuestions(lines, section());
    if (n) toast.success(`${n} question${n === 1 ? '' : 's'} added to ${current()?.name}.`);
    else toast('Nothing new to add. Blank lines and duplicates are skipped.');
    return n;
  }

  async function importFile() {
    const file = fileInput.files?.[0];
    if (!file) return;
    try { add((await file.text()).split(/\r?\n/)); } catch { toast.error('That file couldn’t be read.'); }
    fileInput.value = '';
  }

  return (
    <Dialog open={open()} onOpenChange={setOpen}>
      <DialogContent class="flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-xl p-0">
        <DialogHeader class="border-b p-5 pr-12 text-left sm:p-6">
          <DialogTitle class="font-display text-2xl font-medium">Question bank</DialogTitle>
          <DialogDescription>Organise categories, add your own questions, edit wording, or remove ones you don’t want drawn.</DialogDescription>
        </DialogHeader>

        <div class="grid gap-3 border-b bg-muted/30 p-5 sm:p-6">
          <Show when={store.categories().length} fallback={<p class="text-sm text-muted-foreground">No categories yet. Create one to start adding questions.</p>}>
            <OptionSelect options={categoryOptions()} value={section()} label="Category" onChange={v => { setChosen(v); setCatMode(null); }} />
          </Show>
          <Show when={catMode()} fallback={
            <div class="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs" onClick={() => { setCatName(''); setCatMode('new'); }}><FolderPlus class="!size-3.5" /> New category</Button>
              <Show when={current()}>
                <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs" onClick={() => { setCatName(current()!.name); setCatMode('rename'); }}><Pencil class="!size-3.5" /> Rename</Button>
                <Button variant="ghost" size="sm" class="h-8 rounded-full px-3 text-xs hover:text-destructive" classList={{ '!text-destructive': armed() }} onClick={removeCategory}>
                  <Trash2 class="!size-3.5" /> {armed() ? (current()!.builtIn ? 'Tap again to remove' : 'Tap again: deletes its questions') : 'Remove category'}
                </Button>
              </Show>
            </div>
          }>
            <div class="flex flex-wrap items-center gap-2">
              <TextField value={catName()} onChange={setCatName} class="min-w-0 flex-1">
                <TextFieldInput aria-label={catMode() === 'new' ? 'New category name' : 'Category name'} placeholder="Category name" class="h-9 bg-background"
                  ref={(el: HTMLInputElement) => queueMicrotask(() => el.focus())}
                  onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter') saveCategory(); if (e.key === 'Escape') { e.stopPropagation(); setCatMode(null); } }} />
              </TextField>
              <Button size="sm" class="h-9 rounded-full" onClick={saveCategory}>{catMode() === 'new' ? 'Create' : 'Save'}</Button>
              <Button size="sm" variant="ghost" class="h-9 rounded-full" onClick={() => setCatMode(null)}>Cancel</Button>
            </div>
          </Show>
          <Show when={current()}>
          <TextField value={entry()} onChange={setEntry}>
            <TextFieldTextArea rows={2} placeholder="Write a new question…" aria-label="New question" class="min-h-[64px] resize-none bg-background"
              onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && add([entry()])) setEntry(''); }} />
          </TextField>
          <div class="flex flex-wrap items-center gap-2">
            <Button size="sm" class="rounded-full" disabled={!entry().trim()} onClick={() => { if (add([entry()])) setEntry(''); }}><Plus /> Add question</Button>
            <Button size="sm" variant="outline" class="rounded-full" onClick={() => fileInput.click()}><Upload /> Import .txt</Button>
            <input type="file" ref={fileInput} accept=".txt,text/plain" hidden onChange={importFile} />
            <span class="text-xs text-muted-foreground">One question per line.</span>
          </div>
          </Show>
        </div>

        <ol class="min-h-0 flex-1 divide-y overflow-y-auto px-5 sm:px-6">
          <For each={items()} fallback={<li class="py-10 text-center text-sm text-muted-foreground">No questions in this category yet.</li>}>
            {(q, i) => <Row q={q} n={i() + 1} />}
          </For>
        </ol>

        <Show when={deleted() || hidden()}>
          <div class="flex flex-wrap gap-1 border-t p-4 sm:px-6">
            <Show when={hidden()}>
              <Button variant="ghost" size="sm" class="rounded-full" onClick={() => { store.restoreCategories(); toast.success('Removed categories are back.'); }}>
                <RotateCcw /> Restore {hidden()} removed categor{hidden() === 1 ? 'y' : 'ies'}
              </Button>
            </Show>
            <Show when={deleted()}>
              <Button variant="ghost" size="sm" class="rounded-full" onClick={() => { store.restoreDeleted(); toast.success('Removed questions are back in the bank.'); }}>
                <RotateCcw /> Restore {deleted()} removed question{deleted() === 1 ? '' : 's'}
              </Button>
            </Show>
          </div>
        </Show>
      </DialogContent>
    </Dialog>
  );
}

function Row(props: { q: Question; n: number }) {
  const [editing, setEditing] = createSignal(false);
  const [draft, setDraft] = createSignal('');
  const [armed, setArmed] = createSignal(false);
  let timer = 0;

  function remove() {
    if (!armed()) { setArmed(true); clearTimeout(timer); timer = window.setTimeout(() => setArmed(false), 3000); return; }
    store.deleteQuestion(props.q.id);
    toast(props.q.custom ? 'Question deleted.' : 'Question removed. You can restore it at the bottom of the list.');
  }

  function save() {
    const err = store.editQuestion(props.q.id, draft());
    if (err) { toast.error(err); return; }
    setEditing(false);
    toast.success('Question saved.');
  }

  return (
    <li class="grid grid-cols-[1.75rem_1fr] gap-x-2 py-4">
      <span class="pt-0.5 font-display text-sm text-gold lining-nums tabular-nums">{props.n}</span>
      <div class="min-w-0">
        <Show when={editing()} fallback={
          <p class="text-[15px] leading-relaxed">
            {props.q.text}
            <Show when={props.q.custom || props.q.edited}>
              <Badge variant="secondary" class="ml-2 rounded-full align-middle text-[10px] font-medium">{props.q.custom ? 'Yours' : 'Edited'}</Badge>
            </Show>
          </p>
        }>
          <TextField value={draft()} onChange={setDraft}>
            <TextFieldTextArea rows={2} aria-label="Edit question" class="resize-none" ref={(el: HTMLTextAreaElement) => queueMicrotask(() => el.focus())} />
          </TextField>
        </Show>
        <div class="mt-2 flex flex-wrap gap-1">
          <Show when={editing()} fallback={<>
            <Button variant="ghost" size="sm" class="h-7 rounded-full px-2.5 text-xs text-muted-foreground" onClick={() => { setDraft(props.q.text); setEditing(true); }}><Pencil class="!size-3.5" /> Edit</Button>
            <Button variant="ghost" size="sm" class="h-7 rounded-full px-2.5 text-xs text-muted-foreground hover:text-destructive" classList={{ '!text-destructive': armed() }} onClick={remove}>
              <Trash2 class="!size-3.5" /> {armed() ? 'Tap again to delete' : 'Delete'}
            </Button>
            <Show when={props.q.edited}>
              <Button variant="ghost" size="sm" class="h-7 rounded-full px-2.5 text-xs text-muted-foreground" onClick={() => { store.restoreOriginal(props.q.id); toast('Original wording restored.'); }}><RotateCcw class="!size-3.5" /> Restore original</Button>
            </Show>
          </>}>
            <Button size="sm" class="h-7 rounded-full px-3 text-xs" onClick={save}>Save</Button>
            <Button variant="ghost" size="sm" class="h-7 rounded-full px-3 text-xs" onClick={() => setEditing(false)}>Cancel</Button>
          </Show>
        </div>
      </div>
    </li>
  );
}
