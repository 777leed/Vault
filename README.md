# Vault

Vault is a local vinyl player for audio projects. Import audio with **+**, drag a sleeve onto the platter, and drop an image on the record to replace its cover. Right-click a sleeve for notes, tags, favorites, download and removal. Space toggles playback, L toggles listening mode, and / focuses search.

## Run the review build

Extract the whole review ZIP. It includes a prebuilt dist folder and requires Python 3.9+ to serve it locally. No npm install is needed to review the web app.

- Windows — double-click Start-Vault.bat or run `py -3 launch.py`.
- macOS and Linux — open a terminal here and run `python3 launch.py`.

Use http://127.0.0.1:48731/ in a normal browser window. Stop other Vault launchers first. The first visit caches the offline app. If an older service worker shows the previous build, wait for installation, close the old Vault tabs and reopen. Press Ctrl+C in the terminal to stop serving.

For a clean review, use a separate browser profile. No private library files ship with the package.

## Data and compatibility

At the previous offline origin and browser profile, Vault indexes the old groove-vault library once into vault-v2. Existing audio stays in the old database and is referenced on demand. Edits and removals affect only the new catalog. Do not delete the old database while using its audio. Returning to the old app will not show changes from this version. Hosted, development, and desktop origins have separate storage.

New audio goes to the origin private file system (OPFS) or IndexedDB when OPFS is unavailable. Dexie keeps the catalog in IndexedDB. Keep original files backed up. Clearing browser data can delete your library. Import is local and does not sync or watch folders.

## Develop

Use Node 24 and npm. A source checkout excludes the generated dist folder.

    npm ci
    npm test
    npm run dev

Development runs at http://127.0.0.1:5173/ to isolate it from installed service workers. Run `npm run build` for type checking and production output. Use `npm run preview` or the Python launcher to serve the production build. The PWA caches local assets and codec metadata parsers. Audio is never included in the service worker cache.

The optional browser smoke test requires Python Playwright and Chromium. With the production server running, run `python tests/browser.py` using a fresh temporary browser context. Set CHROMIUM to override the executable. Test audio is synthesized in memory.

## Desktop

The Tauri 2 shell targets the same React UI and uses the webview's storage. Install the [Tauri platform prerequisites](https://v2.tauri.app/start/prerequisites/) and Rust 1.92 or newer, then run `npm run tauri dev` or `npm run tauri build`. Native packaging has not been verified on this machine. No filesystem permissions or background folder scanner are enabled.

## Code map

- src/main.tsx, RecordStack.tsx, Turntable.tsx, Details.tsx — interface and controls
- src/store.ts — Zustand state, playback and import queue
- src/storage.ts and search.ts — Dexie, OPFS, duplicate handling, metadata and search
- src/audio.ts — HTMLAudioElement and Web Audio gain
- src/deck.svg and motion.ts — SVG hardware, cover changes and record motion
- src/player.css and Vault.module.css — shared and component styles
- src-tauri — native shell, configuration and icons

Fonts are distributed with their licenses under public/assets.
