// Practice settings and the question bank, kept in a Solid store and saved to
// localStorage. Built-in questions are never copied into storage: only edits,
// deletions and the user's own questions are saved, keyed by stable IDs.

import { createEffect, createMemo, createRoot } from 'solid-js';
import { createStore, produce, unwrap } from 'solid-js/store';
import { BUILT_IN, SECTIONS, type Question } from './questions';

const KEY = 'jqa-v2';
const OLD_KEY = 'jaja-practice-v1';

export interface Settings {
  picked: string[] | null;      // selected category ids; null = all categories
  categoriesOpen: boolean;      // category picker expanded or minimized
  mode: 'read' | 'listen';
  voice: string;                // voiceURI, '' = best available
  rate: number;
  repeat: boolean;
  keywords: boolean;
  record: boolean;
  shake: boolean;
  research: number;             // seconds
  answer: number;               // seconds
}

export interface Category { id: string; name: string; builtIn: boolean }

interface Saved {
  settings: Settings;
  customCategories: { id: string; name: string }[];
  categoryNames: Record<string, string>;   // renamed built-in categories
  hiddenCategories: string[];              // removed built-in categories
  overrides: Record<string, { text: string }>;
  deleted: string[];
  custom: Question[];
  used: string[];
}

const defaults = (): Saved => ({
  settings: {
    picked: null, categoriesOpen: true, mode: 'read', voice: '', rate: 0.95, repeat: false,
    keywords: true, record: false, shake: false, research: 300, answer: 60,
  },
  customCategories: [], categoryNames: {}, hiddenCategories: [],
  overrides: {}, deleted: [], custom: [], used: [],
});

function load(): Saved {
  let saved: Partial<Saved> | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  saved ||= migrateFromV1();
  const base = defaults();
  if (!saved || typeof saved !== 'object') return base;
  const settings = { ...base.settings, ...saved.settings } as Settings & { section?: string };
  // v2.0 stored a single section; v2.1 picks any number of categories.
  if ('section' in settings) {
    if (settings.section && settings.section !== 'all') settings.picked = [settings.section];
    delete settings.section;
  }
  if (!Array.isArray(settings.picked)) settings.picked = null;
  return {
    settings,
    customCategories: Array.isArray(saved.customCategories) ? saved.customCategories.filter(c => c?.id && c.name) : [],
    categoryNames: saved.categoryNames && typeof saved.categoryNames === 'object' ? saved.categoryNames : {},
    hiddenCategories: Array.isArray(saved.hiddenCategories) ? saved.hiddenCategories : [],
    overrides: saved.overrides && typeof saved.overrides === 'object' ? saved.overrides : {},
    deleted: Array.isArray(saved.deleted) ? saved.deleted : [],
    custom: Array.isArray(saved.custom) ? saved.custom.filter(q => q?.id && q.text) : [],
    used: Array.isArray(saved.used) ? saved.used : [],
  };
}

// Carry over settings, edits and custom questions from the first version,
// which stored questions by their text in array order.
function migrateFromV1(): Saved | null {
  let old: any;
  try { old = JSON.parse(localStorage.getItem(OLD_KEY) || 'null'); } catch {}
  if (!old || typeof old !== 'object') return null;
  const out = defaults();
  out.settings.mode = old.mode === 'listen' ? 'listen' : 'read';
  out.settings.keywords = old.showKeywords !== false;
  out.settings.record = old.record === true;
  if (SECTIONS.includes(old.topic)) out.settings.picked = [old.topic];

  const idByText = new Map(BUILT_IN.map(q => [q.text, q.id]));
  const pool: unknown = old.pools?.en;
  const sectionOf: Record<string, string> = old.categories?.en || {};
  if (Array.isArray(pool)) {
    pool.forEach((text, i) => {
      if (typeof text !== 'string' || !text.trim() || idByText.has(text)) return;
      if (i < BUILT_IN.length) {
        out.overrides[BUILT_IN[i].id] = { text };
        idByText.set(text, BUILT_IN[i].id);
      } else {
        const id = 'c' + Date.now().toString(36) + i;
        out.custom.push({ id, section: SECTIONS.includes(sectionOf[text]) ? sectionOf[text] : SECTIONS[0], text });
        idByText.set(text, id);
      }
    });
  }
  const used: unknown[] = Array.isArray(old.used?.en) ? old.used.en : [];
  out.used = used.map(t => idByText.get(t as string)).filter((x): x is string => Boolean(x));
  return out;
}

const [data, setData] = createStore<Saved>(load());
export { data };
export const settings = data.settings;

export function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  setData('settings', key, value as any);
}

export let storageOK = true;
createRoot(() => {
  createEffect(() => {
    const json = JSON.stringify(data);   // tracks every field
    try { localStorage.setItem(KEY, json); storageOK = true; } catch { storageOK = false; }
  });
});

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');

// ---- Categories ------------------------------------------------------------
// Built-in categories use their original name as their id (questions refer to
// it); custom ones get a generated id. Renames are stored separately.

export const categories = createRoot(() => createMemo<Category[]>(() => {
  const hidden = new Set(data.hiddenCategories);
  return [
    ...SECTIONS.filter(id => !hidden.has(id)).map(id => ({ id, name: data.categoryNames[id] || id, builtIn: true })),
    ...data.customCategories.map(c => ({ id: c.id, name: c.name, builtIn: false })),
  ];
}));

export const categoryName = (id: string) => categories().find(c => c.id === id)?.name ?? data.categoryNames[id] ?? id;
export const hiddenCategories = () => data.hiddenCategories.map(id => ({ id, name: data.categoryNames[id] || id }));

const nameTaken = (name: string, exceptId?: string) =>
  categories().some(c => c.id !== exceptId && c.name.toLowerCase() === name.toLowerCase());

export function addCategory(raw: string): { id?: string; error?: string } {
  const name = normalize(raw);
  if (!name) return { error: 'Give the category a name.' };
  if (nameTaken(name)) return { error: 'There’s already a category with that name.' };
  const id = 'cat-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  setData('customCategories', c => [...c, { id, name }]);
  if (data.settings.picked) setData('settings', 'picked', p => [...(p ?? []), id]);
  return { id };
}

export function renameCategory(id: string, raw: string): string {
  const name = normalize(raw);
  if (!name) return 'Give the category a name.';
  if (nameTaken(name, id)) return 'There’s already a category with that name.';
  const i = data.customCategories.findIndex(c => c.id === id);
  if (i >= 0) setData('customCategories', i, 'name', name);
  else setData('categoryNames', produce(n => { if (name === id) delete n[id]; else n[id] = name; }));
  return '';
}

/** Built-in categories are hidden (restorable); custom ones are deleted with their questions. */
export function deleteCategory(id: string) {
  setData(produce(d => {
    const i = d.customCategories.findIndex(c => c.id === id);
    if (i >= 0) {
      d.customCategories.splice(i, 1);
      d.custom = d.custom.filter(q => q.section !== id);
    } else if (!d.hiddenCategories.includes(id)) d.hiddenCategories.push(id);
    if (d.settings.picked) d.settings.picked = d.settings.picked.filter(p => p !== id);
  }));
}

export const restoreCategories = () => setData('hiddenCategories', []);

// ---- Category picking (which categories feed the bowl) ----------------------

export const isPicked = (id: string) => data.settings.picked === null || data.settings.picked.includes(id);
export const pickedCount = () => categories().filter(c => isPicked(c.id)).length;
export const pickAll = () => setData('settings', 'picked', null);
export const pickNone = () => setData('settings', 'picked', []);
export function togglePick(id: string) {
  const all = categories().map(c => c.id);
  const current = data.settings.picked ?? all;
  const next = current.includes(id) ? current.filter(x => x !== id) : [...current, id];
  setData('settings', 'picked', all.every(x => next.includes(x)) ? null : next);
}

/** Every active question: built-ins (with edits applied) plus custom ones. */
export const questions = createRoot(() => createMemo<Question[]>(() => {
  const deleted = new Set(data.deleted);
  const live = new Set(categories().map(c => c.id));
  const list = BUILT_IN.filter(q => !deleted.has(q.id) && live.has(q.section)).map(q => {
    const o = data.overrides[q.id];
    return o ? { ...q, text: o.text, edited: true } : q;
  });
  for (const q of data.custom) if (live.has(q.section)) list.push({ ...unwrap(q), custom: true });
  return list;
}));

export const deletedBuiltIns = () => { const d = new Set(data.deleted); return BUILT_IN.filter(q => d.has(q.id)); };

const exists = (text: string, exceptId?: string) =>
  questions().some(q => q.id !== exceptId && q.text.toLowerCase() === text.toLowerCase());

export function addQuestions(lines: string[], section: string) {
  const added: Question[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const text = normalize(line);
    if (!text || exists(text) || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    added.push({ id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), section, text });
  }
  if (added.length) setData('custom', c => [...c, ...added]);
  return added.length;
}

export function editQuestion(id: string, raw: string) {
  const text = normalize(raw);
  if (!text) return 'Write the question first.';
  if (exists(text, id)) return 'That question is already in the bank.';
  const i = data.custom.findIndex(q => q.id === id);
  if (i >= 0) { setData('custom', i, 'text', text); return ''; }
  const original = BUILT_IN.find(q => q.id === id)!;
  setData('overrides', produce(o => { if (original.text === text) delete o[id]; else o[id] = { text }; }));
  return '';
}

export function deleteQuestion(id: string) {
  setData(produce(d => {
    const i = d.custom.findIndex(q => q.id === id);
    if (i >= 0) d.custom.splice(i, 1);
    else if (!d.deleted.includes(id)) d.deleted.push(id);
    d.used = d.used.filter(u => u !== id);
  }));
}

export const restoreOriginal = (id: string) => setData('overrides', produce(o => { delete o[id]; }));
export const restoreDeleted = () => setData('deleted', []);
export const markUsed = (id: string) => { if (!data.used.includes(id)) setData('used', u => [...u, id]); };
export const refill = (ids: string[]) => { const drop = new Set(ids); setData('used', u => u.filter(id => !drop.has(id))); };

// Keyword cues for questions that don't have hand-written ones.
const STOP = new Set(("a an the and or but if then than so as at by for from in into of on onto to with without about above after again against all am are be because been before being below between both can could did do does doing down during each few further had has have having he her here hers herself him himself his how i im ive me more most my myself no nor not now off once only other our ours out over own same she should some such that their theirs them themselves there these they this those through too under until up very was we were what when where which while who whom why will would you your yours yourself yourselves its it it's one ones someone something thing things think make makes made way ways really just also still even much many well tell say said give like person people today dont don't").split(' '));

export function cuesFor(q: Question): string[] {
  if (q.cues?.length) return q.cues;
  const words = (q.text.toLowerCase().match(/[a-z][a-z'-]+/g) || []).filter(w => w.length > 3 && !STOP.has(w));
  const topics = [...new Set(words)].sort((a, b) => b.length - a.length).slice(0, 3);
  const t = q.text.toLowerCase();
  const angle = /^why\b/.test(t) ? 'root cause'
    : /^how\b/.test(t) ? 'one clear step'
    : /\bif you (win|were|could)\b/.test(t) ? 'first action'
    : /\bshould\b/.test(t) ? 'take a stand'
    : 'personal example';
  return [...topics, angle];
}
