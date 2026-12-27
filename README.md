# Tab Finder — Local-First Multi-Provider Scraping & Study Workflow Tool

> **Language:** English | [Português (BR)](./README.pt-BR.md)

A 100% local-first web application to manage decoupled **Music Study Plans** (JSON Schema validated), search and download Guitar Pro tablatures (`.gp`, `.gp3`, `.gp4`, `.gp5`, `.gpx`) across multiple providers, and launch everything directly in **TuxGuitar**.

---

## Architecture

```mermaid
flowchart LR
  UI["Web UI (public/index.html + public/js/app.js)"] --> API["Fastify 5 API (127.0.0.1 loopback)"]
  API --> Providers["Parallel Providers via Promise.allSettled"]
  API --> PlanStore["JSON Schema Plan Store (plans/*.json + data/tracker.json)"]
  API --> FileStore["Path-Safe File Store (tabs/*.gp*)"]
  API --> Launcher["Cross-Platform OS Launcher (TuxGuitar / OS Handler)"]
```

- **Web UI:** Vanilla ES module interface styled with Tailwind CSS dark mode. External scraper fields are rendered via safe DOM APIs (`createElement` + `textContent`), template HTML interpolations are escaped with `escapeHtml()`, and every external link validates `http:`/`https:` via `sanitizeHttpUrl()`.
- **Fastify 5 API:** Bound strictly to `127.0.0.1` loopback with a `1 MiB` global `bodyLimit` and a route-scoped `bodyLimit` (~`33.4 MiB`) dedicated exclusively to `POST /api/library/upload` (`25 MiB` binary in Base64 + JSON envelope).
- **Parallel Providers via `Promise.allSettled`:** Queries **GuitarProTabs**, **GtpTabs**, **GProTab**, and **Songsterr** concurrently with isolated failure handling and manual-redirect SSRF validation during download URL resolution.
- **JSON Schema Plan Store:** Reads, validates, normalizes, and persists study plans in `./plans/*.json` against `plans/plan.schema.json`, while tracking progress, favorites, and file links in `./data/tracker.json`.
- **Path-Safe File Store:** Sanitizes filenames, rejects path traversal (`../`, `\`, null bytes), verifies allowed `.gp*` extensions and binary magic headers, and guards remote downloads with strict HTTPS allowlist validation and hop-by-hop manual redirects.
- **Cross-Platform OS Launcher:** Discovers `TuxGuitar` via `TUXGUITAR_PATH`, standard Windows/macOS/Linux locations, or `PATH`, falling back to the OS default handler (`Start-Process`, `open`, `xdg-open`) and native file explorer.

---

## Views & Features

1. **Home:**
   - Global progress summary and dynamic breakdown for every study plan loaded from `./plans/*.json`.
   - **Studying Now** panel with direct shortcuts to open tabs in TuxGuitar or search online.
   - **Favorites** quick-access grid combining favorited library files and tracker songs.
   - **Recent Tabs** list showing the latest files saved in `./tabs/`.
   - Quick online tab search bar.
2. **Study Tracker:**
   - Plans dynamically loaded from `./plans/*.json` plus support for custom songs.
   - Status tracking (`To Study`, `Practicing`, `Mastered`), practice speed (`60%`, `75%`, `85%`, `100%`), personal notes, favorites filter, and per-plan tips.
   - Direct `./tabs/` integration: auto-detects already-downloaded files, lets you link any local file to launch straight in **TuxGuitar**, or triggers **Search & Download .gp** with automatic linking.
   - Automatic persistence of progress, favorites, and file links in `./data/tracker.json` (git-ignored) + JSON Backup Export/Import.
3. **Search Tabs:**
   - Parallel search (`Promise.allSettled`) across **GuitarProTabs (`guitarprotabs.org`)**, **GtpTabs (`gtptabs.com`)**, **GProTab (`gprotab.net`)**, and **Songsterr (`songsterr.com`)**.
   - Always prioritizes downloadable `.gp*` files for TuxGuitar and matches the target instrument.
   - **Instrument Filter Chips (with live counts):** *All*, *Bass*, *Guitar*, *Acoustic*, *Ukulele*, *Drums*, *Keys*, and *Vocals*, auto-selected based on the active Study Plan (with toggles for *"Downloadable only"* and *"Include unlisted tracks"*).
   - After downloading a `.gp*` file (or importing one from disk via **Import .gp**), the result card switches directly to **Open in TuxGuitar**.
4. **My Library (`./tabs/`):**
   - Live counter in the navigation bar, instant search, type/instrument/favorites filters, and sorting (*Most recent* / *Name A–Z*).
   - Displays which Study Tracker song(s) are linked to each local file.
   - Actions to **Open in TuxGuitar**, **Favorite**, **Delete**, and **Open `./tabs` folder**.

---

## Security Hardening

- **SSRF Protection on Downloads & Resolvers:** `validateDownloadUrl()` enforces `https:` only, rejects embedded credentials (`user:pass@`) and custom ports, and requires an exact match against the configured provider host allowlist. `fetchSafeDownload()` uses `redirect: 'manual'` (max `5` hops) with a single shared timeout and re-validates every hop **before** issuing the next request, including inside provider download-URL resolvers.
- **Scoped Request Limits:** The Fastify server binds exclusively to `127.0.0.1`, sets a `1 MiB` global `bodyLimit`, and enables the elevated Base64 upload limit only on `POST /api/library/upload`. Pre-allocation `content-length` and post-read byte-size checks bound downloaded binaries between `100` bytes and `25 MiB`, rejecting HTML responses disguised as tabs.
- **Path Traversal Protection:** `resolveSafeTabPath()` rejects `/`, `\`, `..`, null bytes, and disallowed extensions, ensuring every read, write, open, and delete stays strictly inside `./tabs/`.
- **Frontend XSS & Protocol Defense:** Search result cards and provider status pills are constructed with DOM APIs (`createElement` + `textContent`) rather than `innerHTML`. All external URLs pass through `sanitizeHttpUrl()` (allowing only `http:` and `https:`), and all remaining template interpolations are escaped with `escapeHtml()`.

---

## Creating Study Plans with AI Agents

Study plans live decoupled in `./plans/*.json` following [`plans/plan.schema.json`](plans/plan.schema.json):

- **Via directory:** ask an AI agent to generate JSON matching `plans/plan.schema.json`, save it as `./plans/my-plan.json`, and click **↻ Reload plans** in the UI.
- **Via Web UI:** click **+ Import Plan**, copy the prompt + JSON Schema with **Copy prompt + Schema**, paste the generated output (even wrapped in markdown fences), and save — the server validates and writes it to `./plans/`.

Example plan:

```json
{
  "$schema": "./plan.schema.json",
  "id": "rhcp-slap-bass",
  "name": "Red Hot Chili Peppers",
  "instrument": "Bass",
  "accent": "emerald",
  "searchArtist": "Red Hot Chili Peppers",
  "externalLinks": ["songsterr", "ultimate-guitar"],
  "levels": {
    "1": "Level 1: Groove & Ghost Notes"
  },
  "songs": [
    {
      "id": "rhcp-1",
      "level": 1,
      "title": "Californication",
      "metaLabel": "Album",
      "meta": "Californication",
      "training": "Melodic phrasing and dynamic control."
    }
  ]
}
```

---

## Project Structure

```text
tab-finder/
├── .github/
│   └── workflows/
│       └── ci.yml             # GitHub Actions CI (frozen install, typecheck, build, test)
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json              # Typecheck config (src + tests)
├── tsconfig.build.json        # Production build config (src -> dist)
├── vitest.config.ts           # Vitest Node test runner config
├── .gitignore
├── README.md                  # English documentation (default)
├── README.pt-BR.md            # Portuguese documentation
├── plans/                     # Decoupled study plans (*.json)
│   ├── plan.schema.json       # Official JSON Schema for validation & agents
│   └── *.json                 # Study plan definitions
├── data/                      # Tracker progress & file links (tracker.json, git-ignored)
├── tabs/                      # Local .gp* files (git-ignored)
├── public/
│   ├── index.html             # Unified dark-mode UI (Tailwind CSS)
│   └── js/
│       └── app.js             # UI state, safe DOM rendering, auto-match & persistence
├── src/
│   ├── server.ts              # Fastify 5 API server & static hosting
│   ├── providers/
│   │   ├── types.ts
│   │   ├── guitarprotabs.ts
│   │   ├── gtptabs.ts
│   │   ├── gprotab.ts
│   │   └── songsterr.ts
│   └── utils/
│       ├── files.ts           # Filename sanitization, magic bytes, SSRF & path-traversal guards
│       ├── instruments.ts     # Normalized track classification by instrument
│       ├── open-tuxguitar.ts  # Cross-platform TuxGuitar & file manager launcher
│       ├── plans-store.ts     # Study plan loading, validation & persistence
│       └── tracker-store.ts   # Safe read/write for ./data/tracker.json
└── tests/
    ├── server.test.ts         # SSRF redirect & bodyLimit integration tests
    └── utils/
        ├── files.test.ts
        ├── instruments.test.ts
        └── plans-store.test.ts
```

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20` (CI runs on Node `22`)
- **pnpm** `>= 10` (CI runs on pnpm `11`)
- **TuxGuitar** installed locally to open downloaded tabs

### Install & Run

```bash
pnpm install
pnpm dev
```

Open **http://127.0.0.1:3000** in your browser.

### Typecheck, Build, Tests & Production Start

```bash
pnpm typecheck
pnpm build
pnpm test
pnpm start
```

GitHub Actions (`.github/workflows/ci.yml`) runs with least-privilege `permissions: contents: read` on `ubuntu-latest`, executing:

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
```

No API keys, secrets, or `.env` files are required.

---

## TuxGuitar Configuration

1. When clicking **Open in TuxGuitar**, the server searches for the executable in this order:
   - `TUXGUITAR_PATH` environment variable (custom installation path);
   - Standard OS installation paths (Windows, macOS, Linux) or `tuxguitar` in `PATH`;
   - OS default application handler fallback (`Start-Process` on Windows, `open` on macOS, `xdg-open` on Linux).
2. Example setting a custom path in PowerShell (Windows):

```powershell
$env:TUXGUITAR_PATH = "C:\Program Files\tuxguitar\tuxguitar.exe"
pnpm dev
```

---

## REST API

- `GET /api/health` — Health check returning the active `tabsDir`.
- `GET /api/plans` — Lists and validates all study plans in `./plans/*.json`.
- `GET /api/plans/schema` — Returns the official JSON Schema (`plans/plan.schema.json`).
- `POST /api/plans` — Validates and saves a study plan JSON file in `./plans/`.
- `DELETE /api/plans/:id` — Deletes a study plan from `./plans/` by slug `id`.
- `GET /api/tracker` / `PUT /api/tracker` — Reads and persists tracker state in `./data/tracker.json`.
- `GET /api/search?q=<term>&artist=<opt>&song=<opt>&instrument=<opt>` — Queries configured providers in parallel and returns unified results prioritizing downloadable `.gp*` files and instrument match (`bass`, `guitar`, `acoustic`, `ukulele`, `drums`, `keys`, `vocals`, `strings`).
- `POST /api/download` — Downloads a validated `.gp*` binary from an allowlisted HTTPS provider (manual redirects with per-hop SSRF validation) into `./tabs/`.
- `GET /api/library` — Lists local `.gp*` files in `./tabs/`.
- `POST /api/library/upload` — Imports a local `.gp*` file (Base64, route-scoped `bodyLimit`) into `./tabs/` with optional tracker linking.
- `POST /api/open` — Validates filename against path traversal and opens it in TuxGuitar.
- `DELETE /api/library/:filename` — Deletes a file from `./tabs/` and cleans orphaned tracker references.
- `POST /api/library/open-folder` — Opens `./tabs/` in the OS file manager.

---

## Roadmap — Phase 2

- **In-browser preview with alphaTab:** render notation/tablature and MIDI playback directly in the web UI before downloading.
- **Playwright Ultimate Guitar adapter:** optional headless-browser integration for querying and downloading tabs from Ultimate Guitar.
