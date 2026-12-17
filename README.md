# Jaja’s Practice Room

Pageant Q&A practice that runs entirely offline. Draw a question from the bowl, think it through, then take the floor.

Built with [Solid](https://www.solidjs.com/) + Vite + TypeScript, installed as a PWA.

## Develop

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
```

## Build and deploy

```bash
npm run build      # outputs dist/
npm run preview    # test the production build at http://localhost:4173
```

Upload the contents of `dist/` to any static host served over **HTTPS** (GitHub Pages, Netlify, Vercel, Cloudflare Pages). HTTPS is required for installing the app, offline mode and microphone recording.

After the first visit, everything is cached: the app, fonts and all 120 questions work with no internet. Use the browser’s **Install app** / **Add to Home Screen** to put it on a laptop or phone.

## How it works

| Area | File |
| --- | --- |
| Questions (stable IDs, sections, keyword cues) | `src/lib/questions.ts` |
| Settings, question bank edits, migration from v1 | `src/lib/store.ts` |
| Smart voice reader | `src/lib/speech.ts` |
| Answer history + recording (IndexedDB) | `src/lib/answers.ts` |
| Crystal bowl SVG and animations | `src/lib/bowl.ts` |
| Practice stage and round flow | `src/components/Practice.tsx` |

**Voice.** Questions are read with the device’s own speech engine. The reader ranks installed English voices and picks the most natural one (Google, Microsoft Natural, Apple Enhanced). It can be changed under *Voice* in the settings. Chrome’s Google voices need a connection; offline, the device’s local voices are used.

**Data.** Settings and question-bank changes live in `localStorage`; answers and recordings live in IndexedDB. Both stay in the browser they were made in. Data from the first version of the app is migrated automatically.

**Editing questions.** Change wording in the in-app *Questions* bank, or in `src/lib/questions.ts`. Never renumber or reuse an ID: history and “already drawn” tracking use them.
