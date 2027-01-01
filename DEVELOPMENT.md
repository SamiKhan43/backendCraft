# Backend Craft — development notes

## Current architecture

Backend Craft is a static, local-first Vanilla JavaScript application. It has no server-side backend or build system. Run it with `python3 -m http.server 8000`; Node.js 20+ is used for tests and syntax checks.

- `index.html` loads the application shell and scripts.
- `curriculum.js` builds the 22-domain taxonomy from `TAX`; `store.js` owns progress and local data.
- `lessons.js`, `lessons-http.js`, `lessons-api.js`, and `lessons-os.js` register authored lessons. The 31 domain 01 Markdown sources in `content/` compile to `lessons-os.js` with `npm run build:lessons`.
- `topic-library.js` renders question-first discovery, the progressive lesson reader, persisted section visits/bookmarks, and mechanism-specific interactive studies; `topic-library.css` contains its isolated styles.
- `app.js`, `ui.js`, and `views.js` provide routing, shared navigation, and workspace views.
- `db.js` persists progress in IndexedDB and keeps the existing localStorage/JSON backup compatibility.

## Measured content

The Generic runtime track contains 22 domains, 129 topic groups and 554 concepts. There are 64 registered lesson entries: 31 Markdown, 23 full 14-part lessons, and 10 compact lessons. The other 490 concepts remain mapped but do not yet have authored lessons. Library discovery surfaces authored questions first; the complete map and mapped-only search results remain available with their status clearly labeled. Existing lesson formats are split into focused sections in the library view, with the current section and visited sections saved per concept. Three API/contract lessons have independent approval; the 31 domain 01 lessons are author-checked but not independently reviewed. See `CURRICULUM_INVENTORY.md` and `CONTENT_STATUS.md`.

## Development checks

```bash
npm test
npm run check
```

The app remains local-first: there is no authentication, cloud sync, automated grading, or server-side execution. Export a JSON backup before moving browsers or clearing local data.
