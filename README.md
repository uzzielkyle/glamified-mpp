# Glamified MPP

Ms. Puerto Princesa Q&A practice that runs entirely offline. Draw a question from the bowl, think it through, then take the floor.

Built with [Solid](https://www.solidjs.com/), [solid-ui](https://www.solid-ui.com/) (shadcn/ui for Solid, on Kobalte) and Tailwind CSS v4. Vite + TypeScript, installed as a PWA.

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

After the first visit, everything is cached: the app, fonts and all 225 questions in 15 categories work with no internet. Use the browser’s **Install app** / **Add to Home Screen** to put it on a laptop or phone.

## How it works

| Area | File |
| --- | --- |
| Questions (stable IDs, categories, keyword cues) | `src/lib/questions.ts` |
| Settings, categories, question bank edits, migrations | `src/lib/store.ts` |
| About page (version, features, developer) | `src/components/About.tsx` |
| Smart voice reader | `src/lib/speech.ts` |
| Answer history + recording (IndexedDB) | `src/lib/answers.ts` |
| Crystal bowl SVG and animations | `src/lib/bowl.ts` |
| Practice stage and round flow | `src/components/Practice.tsx` |
| Design tokens (light + dark) | `src/styles.css` |
| solid-ui components | `src/components/ui/` |

## Design system

Fonts: **Bodoni Moda** (brand and headings), **Cormorant Garamond** (question text) and **Jost** (interface), bundled from Fontsource. Colours, radius and fonts are CSS variables in `src/styles.css`, using shadcn/ui's semantic names (`background`, `primary`, `muted`, `accent`, `border`, `ring`…) plus three brand tokens: `gold` (champagne accent), `blush` and the `bowl-*` set for the illustration. Change a token once and both the components and the bowl follow. Dark mode is the `.dark` class; the header menu switches Light / Dark / Match device.

Components in `src/components/ui/` are copied from solid-ui's Solid 1.x release and are yours to edit, as with shadcn/ui.

**Voice.** Questions are read with the device’s own speech engine. The reader ranks installed English voices and picks the most natural one (Google, Microsoft Natural, Apple Enhanced). It can be changed under *Voice* in the settings. Chrome’s Google voices need a connection; offline, the device’s local voices are used.

**Data.** Settings and question-bank changes live in `localStorage`; answers and recordings live in IndexedDB. Both stay in the browser they were made in. Data from the first version of the app is migrated automatically.

**Editing questions and categories.** Add, rename or remove categories and questions in the in-app question bank, or edit `src/lib/questions.ts`. Never renumber or reuse an ID: history and “already drawn” tracking use them.

## Developer

Uzziel Kyle R. Ynciong · Software Solutions Developer
Messenger: [m.me/uzzielkyle](https://m.me/uzzielkyle) · Email: uzzielynciong@gmail.com

The version number shown in the app comes from `package.json`.
