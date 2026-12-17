// Practice settings and the question bank, kept in a Solid store and saved to
// localStorage. Built-in questions are never copied into storage: only edits,
// deletions and Jaja's own questions are saved, keyed by stable IDs.

import { createEffect, createMemo, createRoot } from 'solid-js';
import { createStore, produce, unwrap } from 'solid-js/store';
import { BUILT_IN, SECTIONS, type Question } from './questions';

const KEY = 'jqa-v2';
const OLD_KEY = 'jaja-practice-v1';

export interface Settings {
  section: string;              // 'all' or a section name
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

interface Saved {
  settings: Settings;
  overrides: Record<string, { text: string }>;
  deleted: string[];
  custom: Question[];
  used: string[];
}

const defaults = (): Saved => ({
  settings: {
    section: 'all', mode: 'read', voice: '', rate: 0.95, repeat: false,
    keywords: true, record: false, shake: false, research: 300, answer: 60,
  },
  overrides: {}, deleted: [], custom: [], used: [],
});

function load(): Saved {
  let saved: Partial<Saved> | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {}
  saved ||= migrateFromV1();
  const base = defaults();
  if (!saved || typeof saved !== 'object') return base;
  return {
    settings: { ...base.settings, ...saved.settings },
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
  if (SECTIONS.includes(old.topic)) out.settings.section = old.topic;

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

/** Every active question: built-ins (with edits applied) plus custom ones. */
export const questions = createRoot(() => createMemo<Question[]>(() => {
  const deleted = new Set(data.deleted);
  const list = BUILT_IN.filter(q => !deleted.has(q.id)).map(q => {
    const o = data.overrides[q.id];
    return o ? { ...q, text: o.text, edited: true } : q;
  });
  for (const q of data.custom) list.push({ ...unwrap(q), custom: true });
  return list;
}));

export const deletedBuiltIns = () => { const d = new Set(data.deleted); return BUILT_IN.filter(q => d.has(q.id)); };

const normalize = (s: string) => s.trim().replace(/\s+/g, ' ');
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
