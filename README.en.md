# Tab Finder

[🇧🇷 Português (BR)](./README.md) | 🇺🇸 English

I built Tab Finder to organize my music study plans in local JSON files, search and download Guitar Pro tabs (`.gp*`) across multiple sites at once, and open them straight in TuxGuitar. It runs 100% locally on my machine, with no accounts, no cloud, and no digging through scattered browser downloads.

### What's in the app

- **JSON study plans:** decoupled plans in `./plans/*.json` validated against [`plans/plan.schema.json`](plans/plan.schema.json) — edit them by hand or have an agent generate one and import it through the UI (with a button to copy the schema).
- **Parallel search by instrument:** queries GuitarProTabs, GtpTabs, GProTab, and Songsterr concurrently (`Promise.allSettled`), prioritizing downloadable `.gp*` files and filtering by instrument (bass, guitar, acoustic, ukulele, drums, keys, and vocals).
- **Progress & local library (`./tabs/`):** tracks status (`To Study`, `Practicing`, `Mastered`), practice speed (`60%`–`100%`), notes, and favorites; supports JSON backup export/import in `./data/tracker.json`, local `.gp*` uploads, and launching straight in **TuxGuitar** (Windows, macOS, and Linux).

## How it works

- **Stack:** Node.js 20+, TypeScript, Fastify 5, Cheerio, Vitest unit suite (4 files, 43 tests), and a lightweight HTML/JS + Tailwind front-end.
- **Local hardening:** binds strictly to `127.0.0.1`, guards filenames against path traversal ([`src/utils/files.ts`](src/utils/files.ts)), restricts downloads and redirects to allowlisted HTTPS domains (anti-SSRF), escapes external data in the UI against XSS, and launches TuxGuitar via `spawn` without a shell ([`src/utils/open-tuxguitar.ts`](src/utils/open-tuxguitar.ts)).
- **Main endpoints:**
  - `/api/plans` and `/api/plans/schema` — lists, validates, imports, and removes plans in `./plans/*.json`.
  - `/api/tracker` — reads and saves progress, notes, favorites, and file links in `./data/tracker.json`.
  - `/api/search` and `/api/download` — parallel portal search and validated `.gp*` download into `./tabs/`.
  - `/api/library` and `/api/open` — manages `./tabs/` files (list, upload, delete, open folder) and opens them in TuxGuitar.

## Running locally

Prerequisites: Node.js >= 20, `pnpm` >= 10, and [TuxGuitar](https://www.tuxguitar.app/).

```bash
git clone https://github.com/lennontsky/tab-finder.git
cd tab-finder
pnpm install
pnpm dev            # runs at http://127.0.0.1:3000
```

If the TuxGuitar binary isn't in your OS default location, set `TUXGUITAR_PATH` before starting (PowerShell example):

```powershell
$env:TUXGUITAR_PATH = "C:\Program Files\tuxguitar\tuxguitar.exe"
pnpm dev
```

Validation and production shortcuts: `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm start`.

## Roadmap

- In-browser notation/tab preview and MIDI playback with alphaTab before downloading.
- Optional Playwright adapter for Ultimate Guitar to search and download tabs via headless browser.

## Other projects

- [`health-tracker`](https://github.com/lennontsky/health-tracker) — local-first family app for health, daily routines, and home tracking on a home server.
- [`finance-tracker`](https://github.com/lennontsky/finance-tracker) — self-hosted personal finance tracker spun off from `health-tracker`.
- [`homelab-bot`](https://github.com/lennontsky/homelab-bot) — home-server bot for monitoring, alerts, and homelab commands.
