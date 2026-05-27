# OpenCode Manager

A slick web UI for managing your OpenCode configuration and Ollama models.

## Features

- **Overview** — at-a-glance status of your config and Ollama
- **General Settings** — model selection, autoupdate, snapshots, share mode
- **Providers** — configure Ollama base URL (point to local or remote desktop)
- **Permissions** — set allow/ask/deny for bash, edit, write, read tools
- **Instructions** — manage instruction file paths
- **Raw JSON** — direct editor for opencode.json
- **Models** — view, set active, and delete installed Ollama models
- **Pull Model** — pull any model with live progress stream + recommended models
- **Custom Model** — create models with custom context length via Modelfile

## Requirements

- Node.js 18+
- Ollama running locally (or on your network)

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open in browser
open http://localhost:3377
```

## Development (auto-restart on changes)

```bash
npm run dev
```

## Pointing to a remote Ollama instance (e.g. your desktop 4090)

1. On your desktop, run: `OLLAMA_HOST=0.0.0.0 ollama serve`
2. In the app, go to **Providers** and enter your desktop's IP
3. Click **Use This IP** then **Save Provider**

## Config file location

The app reads and writes `~/.config/opencode/opencode.json` directly.
Changes take effect the next time you start an OpenCode session.

## Notes

- The app runs on port **3377** to avoid conflicts with common dev servers
- All changes are written immediately to disk — no undo in the UI (use Raw JSON tab to manually revert)
- Ollama API is expected at `localhost:11434` by default
  - Override with env vars: `OLLAMA_HOST=x.x.x.x OLLAMA_PORT=11434 npm start`
