# AGENTS.md

## Commands
- `npm start`: Runs the Express server on port 3377.
- `npm run dev`: Runs the server with `nodemon` for auto-restarts.

## Architecture
- **Backend**: Node.js/Express in `src/`. Serves static files from `public/`.
- **Frontend**: Vanilla JS in `public/`. No build process or bundler (no Webpack, Vite, etc.). Uses `showView()` for pseudo-routing.
- **Data Persistence**: Directly reads/writes `~/.config/opencode/opencode.json` via `src/configManager.js`.

## Critical Notes
- **Stubs**: Ollama API endpoints (`/api/ollama/models`, `/api/ollama/pull`) are currently placeholders in `src/server.js`.
- **No Build Step**: Changes to `public/` files take effect immediately on server reload.
- **Port**: Server uses port 3377 to avoid conflicts.
