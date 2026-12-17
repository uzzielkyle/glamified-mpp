import { createSignal, For, Show } from 'solid-js';
import * as store from '../lib/store';
import { SECTIONS, type Question } from '../lib/questions';

/** Question bank dialog: browse by section, add, import, edit, delete, restore. */
export default function Bank(props: { ref: (api: { open: (section?: string) => void; isOpen: () => boolean }) => void }) {
  let dialog!: HTMLDialogElement, fileInput!: HTMLInputElement;
  const [section, setSection] = createSignal(SECTIONS[0]);
  const [entry, setEntry] = createSignal('');
  const [notice, setNotice] = createSignal('');
  const [open, setOpen] = createSignal(false);

  props.ref({
    open(s) {
      setSection(s && SECTIONS.includes(s) ? s : SECTIONS[0]);
      setNotice('');
      dialog.showModal();
      setOpen(true);
    },
    isOpen: open,
  });

  const items = () => store.questions().filter(q => q.section === section());

  function add(lines: string[]) {
    const n = store.addQuestions(lines, section());
    setNotice(n ? `${n} question${n === 1 ? '' : 's'} added to ${section()}.` : 'Nothing new to add. Blank lines and duplicates are skipped.');
    return n;
  }

  async function importFile() {
    const file = fileInput.files?.[0];
    if (!file) return;
    try { add((await file.text()).split(/\r?\n/)); } catch { setNotice('That file couldn’t be read.'); }
    fileInput.value = '';
  }

  return (
    <dialog class="bank" ref={dialog} aria-labelledby="bankTitle"
      onClose={() => setOpen(false)}
      onClick={e => { if (e.target === dialog) dialog.close(); }}>
      <div class="bank-head">
        <div><p class="kicker">Question bank</p><h2 id="bankTitle">Your questions</h2></div>
        <button type="button" class="close" aria-label="Close question bank" onClick={() => dialog.close()}>✕</button>
      </div>

      <label class="field">Section
        <select value={section()} onChange={e => { setSection(e.currentTarget.value); setNotice(''); }}>
          <For each={SECTIONS}>{s => <option value={s}>{s}</option>}</For>
        </select>
      </label>

      <div class="adder">
        <textarea rows="2" placeholder="Write a new question…" aria-label="New question" value={entry()}
          onInput={e => setEntry(e.currentTarget.value)}
          onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && add([entry()])) setEntry(''); }} />
        <div class="actions">
          <button type="button" class="cta small" onClick={() => { if (add([entry()])) setEntry(''); }}>Add question</button>
          <button type="button" class="ghost small" onClick={() => fileInput.click()}>Import .txt</button>
          <input type="file" ref={fileInput} accept=".txt,text/plain" hidden onChange={importFile} />
        </div>
        <p class="hint">Import a text file with one question per line. Changes save in this browser.</p>
      </div>

      <p class="notice" role="status">{notice()}</p>

      <ol class="qlist">
        <For each={items()} fallback={<li class="empty">No questions in this section yet.</li>}>
          {q => <Row q={q} notice={setNotice} />}
        </For>
      </ol>

      <Show when={store.deletedBuiltIns().length}>
        <div class="bank-foot">
          <button type="button" class="ghost small" onClick={() => { store.restoreDeleted(); setNotice('Deleted questions are back in the bank.'); }}>
            Restore {store.deletedBuiltIns().length} deleted built-in question{store.deletedBuiltIns().length === 1 ? '' : 's'}
          </button>
        </div>
      </Show>
    </dialog>
  );
}

function Row(props: { q: Question; notice: (s: string) => void }) {
  const [editing, setEditing] = createSignal(false);
  const [draft, setDraft] = createSignal('');
  const [armed, setArmed] = createSignal(false);
  let disarm = 0;

  function remove() {
    if (!armed()) { setArmed(true); clearTimeout(disarm); disarm = window.setTimeout(() => setArmed(false), 3000); return; }
    store.deleteQuestion(props.q.id);
    props.notice(props.q.custom ? 'Question deleted.' : 'Question removed. You can restore built-in questions at the bottom.');
  }

  function save() {
    const err = store.editQuestion(props.q.id, draft());
    if (err) { props.notice(err); return; }
    props.notice('Question saved.');
    setEditing(false);
  }

  return (
    <li>
      <Show when={editing()} fallback={<p>{props.q.text}</p>}>
        <textarea rows="2" aria-label="Edit question" value={draft()} onInput={e => setDraft(e.currentTarget.value)} ref={el => queueMicrotask(() => el.focus())} />
      </Show>
      <span class="tags">{props.q.custom ? 'Yours' : props.q.edited ? 'Edited' : ''}</span>
      <div class="rowtools">
        <Show when={editing()} fallback={<>
          <button type="button" class="link" onClick={() => { setDraft(props.q.text); setEditing(true); }}>Edit</button>
          <button type="button" class="link danger" onClick={remove}>{armed() ? 'Tap again to delete' : 'Delete'}</button>
          <Show when={props.q.edited}>
            <button type="button" class="link" onClick={() => { store.restoreOriginal(props.q.id); props.notice('Original wording restored.'); }}>Restore original</button>
          </Show>
        </>}>
          <button type="button" class="link" onClick={save}>Save</button>
          <button type="button" class="link" onClick={() => setEditing(false)}>Cancel</button>
        </Show>
      </div>
    </li>
  );
}
