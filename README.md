# Backend Craft

Backend Craft is a local-first engineering development workspace. It combines a backend curriculum map, evidence-based self-assessment, spaced revision, project records, system-design documents, architecture decision records, and a technical journal.

## Run locally

No build step or dependency installation is required.

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`.

The app stores progress in the browser’s IndexedDB. Use **Data & Backup → Export JSON backup** regularly. Data is local to the browser and is not synchronized between devices.

## Development checks

Requires Node.js 20 or newer:

```bash
npm test
npm run check
```

## Architecture

This is a static, dependency-light browser application:

- `index.html` — document shell and script loading order.
- `topic-library.js` and `topic-library.css` — question-first topic discovery, section-by-section authored lessons, bookmarks and mechanism-specific interactive studies.
- `styles.css` — shared design system and responsive layouts.
- `curriculum.js` — taxonomy and language-specific runtime tracks.
- `content/` — Markdown lesson sources; `npm run build:lessons` compiles them to `lessons-os.js`, rendered by `lesson-markdown.js`.
- `store.js` — local persistence, scheduling, assessment history, and record schemas.
- `lessons.js` — authored lesson registry and lesson rendering.
- `views.js` — page and workspace rendering, including the data-derived content coverage tracker.
- `ui.js` — shared shell, search palette, notifications, and UI helpers.
- `app.js` — routing, events, and application startup.
- `tests/` — Node built-in smoke tests for the data model and curriculum.

The library opens on direct questions rather than domain tiles. Search finds authored lessons and interactive studies first; the optional complete map and mapped-only search results are labeled separately. Authored lessons open in a progressive reader that saves the current and visited sections locally. Routes include `#library`, `#library-<domain>`, `#library-<domain>-<topic>`, `#library-<domain>-<topic>-<concept>`, and `#library-demo-{cpu,program,http,tcp,schedule,btree}`. The old `topic-library.html` URL redirects to the integrated route. The **Content coverage** page reports authored lessons separately from curriculum topic titles.

## Current product boundaries

The app has useful working local workflows, but it is not yet a multi-user production service. There is no server API, authentication, cloud database, cross-device sync, automated grading, or backend job processing. The curriculum map is much broader than the written lesson library; see `CONTENT_STATUS.md` for the measured current coverage.
