# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Install dependencies
npm install

# Start server
npm start

# Development with auto-restart on file changes
npm run dev
```

Server runs at `http://localhost:3377`. No build step required — static files are served directly from `public/`.

Override Ollama connection: `OLLAMA_HOST=x.x.x.x OLLAMA_PORT=11434 npm start`

## Architecture

This is a two-layer app with no framework, bundler, or build process:

**Backend** (`src/`)
- `src/server.js` — Express server on port 3377. Serves static files from `public/` and exposes `/api/config` (GET/POST). Ollama endpoints (`/api/ollama/models`, `/api/ollama/pull`) are currently stubs.
- `src/configManager.js` — Reads and writes `~/.config/opencode/opencode.json` directly using `fs-extra`. Returns `{}` if the file doesn't exist.

**Frontend** (`public/`)
- `public/index.html` — Single-page layout with a fixed sidebar nav and multiple `<div id="view-*">` panels, all rendered in-page (no routing).
- `public/script.js` — Vanilla JS. Holds a global `config` object fetched from `/api/config`. `showView()` toggles panel visibility; `render*()` functions populate each panel from the in-memory `config`; `saveConfig()` POSTs the updated config back.
- `public/style.css` — Custom styles supplementing Tailwind (loaded via CDN in index.html).

**Data flow**: Page load → `fetchConfig()` → `/api/config` → `configManager.readConfig()` → `opencode.json`. Saves follow the reverse path and overwrite the entire file.

## Known incomplete areas

- `updateProvider()` in `script.js` is unfinished (broken at line 118).
- `saveInstructions()`, `saveRawJson()`, `pullModel()`, `deleteModel()`, and `createCustomModel()` are referenced in the HTML but not yet implemented in `script.js`.
- Ollama API endpoints in `server.js` are placeholders.
