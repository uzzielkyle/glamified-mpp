// Answer history and microphone recording, stored in IndexedDB.
// The database name is unchanged from the first version so old history stays.

const DB_NAME = 'jaja-answers';   // kept from v1 so existing history stays
const STORE = 'clips';

export interface Review {
  rating?: number;      // 1–5, the candidate's own score
  well?: string;        // what went well
  improve?: string;     // what to improve next time
  updated?: number;
}

export interface Answer {
  id: string; qid?: string; question: string; section?: string; date: number; seconds?: number;
  blob?: Blob; language?: string; review?: Review;
}

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onabort = tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export const allAnswers = async () => (await withStore<Answer[]>('readonly', s => s.getAll())).sort((a, b) => b.date - a.date);
/** Answers that have a recording. Only those appear in History. */
export const recordedAnswers = async () => (await allAnswers()).filter(a => a.blob);

/** Save the candidate's notes and rating on an answer. */
export async function updateReview(id: string, review: Review) {
  const current = await withStore<Answer | undefined>('readonly', s => s.get(id));
  if (!current) throw new Error('Answer not found');
  const next: Answer = { ...current, review: { ...review, updated: Date.now() } };
  await withStore('readwrite', s => s.put(next));
  return next;
}

export const deleteAnswer = (id: string) => withStore('readwrite', s => s.delete(id));

/** Save an answer. Returns a status message for the person. */
export async function saveAnswer(answer: Answer): Promise<string> {
  try {
    await withStore('readwrite', s => s.put(answer));
    return 'Saved to Answer history.';
  } catch {
    if (!answer.blob) return 'Browser storage is unavailable, so this answer was not saved.';
    onRescue?.(answer);
    return 'Browser storage is unavailable. Download your recording before leaving.';
  }
}

export let onRescue: ((a: Answer) => void) | null = null;
export const setRescueHandler = (fn: (a: Answer) => void) => { onRescue = fn; };

/** File name for a downloaded recording. */
export function fileName(answer: Answer) {
  const type = answer.blob?.type || '';
  const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
  const stamp = new Date(answer.date).toISOString().slice(0, 16).replace(/[T:]/g, '-');
  const slug = answer.question.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 50);
  return `GlamifiedMPP-${stamp}-${slug}.${ext}`;
}

// ---- Recording -------------------------------------------------------------

let capture: { recorder: MediaRecorder; result: Promise<string> } | null = null;
export const isRecording = () => Boolean(capture);

function pickType() {
  for (const t of ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm']) {
    if (window.MediaRecorder?.isTypeSupported?.(t)) return t;
  }
  return '';
}

/** Ask for the microphone and start recording. `stillWanted()` guards against the person leaving meanwhile. */
export async function startRecording(meta: Omit<Answer, 'id' | 'date'>, stillWanted: () => boolean): Promise<boolean> {
  if (!window.MediaRecorder || !navigator.mediaDevices?.getUserMedia) throw new Error('Recording is not supported in this browser.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const release = () => stream.getTracks().forEach(t => t.stop());
  if (!stillWanted()) { release(); return false; }
  const type = pickType();
  const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
  const chunks: Blob[] = [];
  const started = Date.now();
  let resolveResult!: (m: string) => void;
  const result = new Promise<string>(r => { resolveResult = r; });
  recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = async () => {
    release();
    const answer: Answer = { ...meta, id: crypto.randomUUID(), date: started, seconds: Math.round((Date.now() - started) / 1000) };
    // Only answers with audio go to History.
    if (!chunks.length) { resolveResult('No audio was captured, so nothing was saved.'); return; }
    answer.blob = new Blob(chunks, { type: recorder.mimeType || chunks[0].type });
    resolveResult(await saveAnswer(answer));
  };
  recorder.start(250);
  capture = { recorder, result };
  return true;
}

export async function stopRecording(): Promise<string> {
  if (!capture) return '';
  const { recorder, result } = capture;
  capture = null;
  if (recorder.state !== 'inactive') recorder.stop();
  return result;
}
