# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install                          # install all workspaces
npm run dev                          # start server (:3001) + demo (:5173) concurrently
npm run build                        # build all packages + demo in dependency order
npm run typecheck                    # type-check core, react, and demo (not server)

# individual packages
npx tsc --noEmit -p packages/core/tsconfig.json
npx tsc --noEmit -p packages/react/tsconfig.json
npx tsc --noEmit -p apps/demo/tsconfig.json

# run server standalone
npx tsx packages/server/src/cli.ts --port 3001 --workspace /some/dir

# build demo only
cd apps/demo && npx vite build
```

## Architecture

npm workspaces monorepo. Three publishable packages + one demo app.

```
packages/
  core/     web-terminal-core        — framework-agnostic (xterm.js + WebSocket)
  react/    web-terminal-react       — React UI (pane, tabs, floating windows, store)
  server/   web-terminal-server      — Node.js PTY server (ws + node-pty + express)
apps/
  demo/     Vite + React demo        — integrates the React package
```

### Data flow

1. `TerminalProvider` (React context) holds `{ wsUrl, theme }` config.
2. `useTerminalStore` (Zustand) manages pane open/close, sessions (tabs), floating windows.
3. `TerminalPane` renders tab bar + one `TerminalSession` per session (all mounted, inactive ones `display:none` to preserve scrollback).
4. `TerminalSession` creates a `WebTerminal` (core) on mount, destroys it on unmount.
5. `WebTerminal` (core class) owns xterm `Terminal`, `FitAddon`, `WebSocket`, and `ResizeObserver`. It handles all input forwarding, output rendering, and resize sync.
6. On the server, each WebSocket connection spawns one `node-pty` child process (bash/cmd.exe) and proxies raw I/O. The child is killed on disconnect.

### Wire protocol

Both sides exchange newline-free JSON frames:

```
Client → Server: { type:"input", data:string } | { type:"resize", cols:number, rows:number }
Server → Client: { type:"output", data:string }
```

Defined in `packages/core/src/protocol.ts` and mirrored in `packages/server/src/protocol.ts`.

### Vite alias strategy

`apps/demo/vite.config.ts` maps the package names to their TypeScript source directly, so the demo runs against the raw source without any pre-build step. CSS subpath exports (`web-terminal-react/styles.css`) need their own alias entries that come **before** the bare-name aliases in the ordered array.

### Styling

`packages/react` ships its own `styles.css` using flat `.wt-*` class names — **no Tailwind required in the host app**. `TerminalWindow.tsx` uses inline styles exclusively. The xterm internal CSS lives in `@xterm/xterm/css/xterm.css` which consumers must import separately.

### TypeScript configs

- `tsconfig.base.json` (root): `module: ESNext`, `moduleResolution: bundler`, shared by core, react, demo.
- `packages/server/tsconfig.json`: overrides to `module: NodeNext`, `moduleResolution: NodeNext` — required for Node.js ESM.
- `packages/react/tsconfig.json`: adds a `paths` entry so `import … from "web-terminal-core"` resolves to `../core/src/index.ts` without a build step.
