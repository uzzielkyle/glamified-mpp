import { createSignal, For, Show } from 'solid-js';
import { Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-solid';
import { toast } from 'solid-sonner';
import * as store from '~/lib/store';
import { SECTIONS, type Question } from '~/lib/questions';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '~/components/ui/dialog';
import { TextField, TextFieldTextArea } from '~/components/ui/text-field';
import OptionSelect from './OptionSelect';

const SECTION_OPTIONS = SECTIONS.map(s => ({ value: s, label: s }));

/** Question bank: browse by section, add, import, edit, delete, restore. */
export default function Bank(props: { ref: (api: { open: (section?: string) => void; isOpen: () => boolean }) => void }) {
  let fileInput!: HTMLInputElement;
  const [open, setOpen] = createSignal(false);
  const [section, setSection] = createSignal(SECTIONS[0]);
  const [entry, setEntry] = createSignal('');

  props.ref({
    open(s) { setSection(s && SECTIONS.includes(s) ? s : SECTIONS[0]); setOpen(true); },
    isOpen: open,
  });

  const items = () => store.questions().filter(q => q.section === section());
  const deleted = () => store.deletedBuiltIns().length;

  function add(lines: string[]) {
    const n = store.addQuestions(lines, section());
    if (n) toast.success(`${n} question${n === 1 ? '' : 's'} added to ${section()}.`);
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
          <DialogTitle class="font-serif text-2xl font-medium">Question bank</DialogTitle>
          <DialogDescription>Add your own, edit wording, or remove questions you don’t want drawn.</DialogDescription>
        </DialogHeader>

        <div class="grid gap-3 border-b bg-muted/30 p-5 sm:p-6">
          <OptionSelect options={SECTION_OPTIONS} value={section()} label="Section" onChange={setSection} />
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
        </div>

        <ol class="min-h-0 flex-1 divide-y overflow-y-auto px-5 sm:px-6">
          <For each={items()} fallback={<li class="py-10 text-center text-sm text-muted-foreground">No questions in this section yet.</li>}>
            {(q, i) => <Row q={q} n={i() + 1} />}
          </For>
        </ol>

        <Show when={deleted()}>
          <div class="border-t p-4 sm:px-6">
            <Button variant="ghost" size="sm" class="rounded-full" onClick={() => { store.restoreDeleted(); toast.success('Removed questions are back in the bank.'); }}>
              <RotateCcw /> Restore {deleted()} removed built-in question{deleted() === 1 ? '' : 's'}
            </Button>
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
      <span class="pt-0.5 font-serif text-sm text-gold lining-nums tabular-nums">{props.n}</span>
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
