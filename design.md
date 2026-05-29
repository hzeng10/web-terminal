# Web Terminal — Technical Design

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│  Browser                                                │
│                                                         │
│  ┌─────────────────────────────────────────────┐        │
│  │  Host Web Application                       │        │
│  │                                             │        │
│  │  ┌──────────────────────────────────────┐   │        │
│  │  │  web-terminal-react                  │   │        │
│  │  │                                      │   │        │
│  │  │  TerminalProvider (React Context)    │   │        │
│  │  │  useTerminalStore (Zustand)          │   │        │
│  │  │  TerminalPane  TerminalWindow        │   │        │
│  │  │       │               │             │   │        │
│  │  │  TerminalSession  TerminalSession    │   │        │
│  │  │       │               │             │   │        │
│  │  │  ┌────▼───────────────▼────┐        │   │        │
│  │  │  │  web-terminal-core      │        │   │        │
│  │  │  │  WebTerminal (class)    │        │   │        │
│  │  │  │  xterm.js + FitAddon   │        │   │        │
│  │  │  └──────────┬─────────────┘        │   │        │
│  │  └─────────────│────────────────────── ┘   │        │
│  └────────────────│────────────────────────── ┘        │
│                   │  WebSocket (JSON frames)            │
└───────────────────│─────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────┐
│  Node.js Server (web-terminal-server)                   │
│                                                         │
│  Express HTTP  +  ws WebSocketServer                    │
│       │                    │                            │
│  GET /health          per-connection handler            │
│                            │                            │
│                       node-pty.spawn()                  │
│                            │                            │
│                    ┌───────▼────────┐                   │
│                    │  PTY child     │  (bash / cmd.exe) │
│                    │  process       │                   │
│                    └────────────────┘                   │
└─────────────────────────────────────────────────────────┘
```

The system is split into two physical tiers (browser and Node.js server) communicating over a WebSocket. A single WebSocket connection corresponds to exactly one PTY process. There is no shared state between sessions.

---

## 2. Repository Layout

```
web-terminal/
├── package.json           # npm workspaces root; dev/build/typecheck scripts
├── tsconfig.base.json     # shared TS config (ES2022, moduleResolution: bundler)
├── packages/
│   ├── core/              # web-terminal-core
│   │   ├── src/
│   │   │   ├── WebTerminal.ts   # main class (xterm + WS + ResizeObserver)
│   │   │   ├── protocol.ts      # WsMessage union type
│   │   │   ├── theme.ts         # TerminalTheme interface + DEFAULT_THEME
│   │   │   └── index.ts         # public API exports
│   │   └── styles.css           # container reset styles
│   ├── react/             # web-terminal-react
│   │   ├── src/
│   │   │   ├── TerminalProvider.tsx   # React Context for config
│   │   │   ├── terminalStore.ts       # Zustand store
│   │   │   ├── TerminalSession.tsx    # mounts/destroys WebTerminal
│   │   │   ├── TerminalPane.tsx       # tab bar + resizable bottom pane
│   │   │   ├── TerminalWindow.tsx     # floating draggable/resizable window
│   │   │   ├── types.ts               # TerminalConfig, SessionInfo, FloatingWindow
│   │   │   └── index.ts               # public API exports
│   │   └── styles.css                 # .wt-* class definitions (no Tailwind)
│   └── server/            # web-terminal-server
│       └── src/
│           ├── index.ts    # startTerminalServer(opts) — library entry
│           ├── cli.ts      # CLI: parseArgs → startTerminalServer
│           ├── pty.ts      # resolveShell(), buildEnv()
│           └── protocol.ts # WsMessage type (mirrors core/src/protocol.ts)
└── apps/
    └── demo/              # Vite + React demo application
        ├── vite.config.ts  # resolve aliases for packages (no pre-build needed)
        └── src/
            ├── main.tsx    # mounts TerminalProvider + CSS imports
            └── App.tsx     # toolbar toggle, pane, floating windows
```

---

## 3. Module Responsibilities

### 3.1 `web-terminal-core`

**`WebTerminal` class** is the single unit of responsibility: given a DOM container and a WebSocket URL, it creates a fully functioning terminal and manages its lifetime.

Constructor sequence:
1. Instantiate `xterm.Terminal` with merged theme (DEFAULT_THEME + user partial override).
2. Load and attach `FitAddon`.
3. Call `term.open(container)` to render into the DOM.
4. Register custom key handler for Ctrl+C copy-vs-interrupt logic.
5. Register `onSelectionChange` listener for auto-copy-on-select.
6. Open `WebSocket(wsUrl)` and set up `onopen / onclose / onerror / onmessage` handlers.
7. Register `term.onData` to forward keystrokes as `{type:"input"}` frames.
8. Create `ResizeObserver` on the container; on each observation call `fitAddon.fit()` then send `{type:"resize"}`.

Public surface:

```ts
class WebTerminal {
  constructor(opts: WebTerminalOptions)
  fit(): void                                   // recalculate cols/rows from container
  focus(): void                                 // give keyboard focus
  onStatusChange(cb: (s: ConnectionStatus) => void): () => void  // returns unsubscribe fn
  destroy(): void                               // clean up all resources
}
```

`destroy()` disposes all xterm event listeners, disconnects the ResizeObserver, closes the WebSocket, and calls `term.dispose()`.

**Clipboard helpers** (`copyToClipboard`, `copyViaTextarea`) are module-private functions used by both the selection listener and the Ctrl+C handler. They prefer `navigator.clipboard.writeText` and fall back to a hidden `<textarea> + execCommand` for older browsers.

### 3.2 `web-terminal-react`

**`TerminalProvider`** — thin React Context wrapper. Provides `TerminalConfig` (`wsUrl`, optional `theme`) to the component subtree.

**`terminalStore`** — Zustand store holding all UI state:

```
paneOpen: boolean
sessions: SessionInfo[]        // {id, title}
activeSessionId: string | null
windows: FloatingWindow[]      // {id, sessionId, x, y, w, h}
```

Actions are synchronous state mutations. `popOutSession` removes the session from `sessions` and creates a `FloatingWindow` entry with default position (bottom-right, 640×400). `addSession` uses `nanoid()` for session IDs to avoid collisions.

**`TerminalSession`** — React wrapper around `WebTerminal`. Lifecycle:

- `useEffect([config.wsUrl])` — creates `WebTerminal` on mount (or when the WS URL changes), calls `destroy()` on cleanup.
- `useEffect([active])` — when `active` becomes true, calls `setTimeout(() => term.fit(), 50)` to allow the browser to paint before recalculating dimensions.
- Returns a `<div ref={containerRef}>` with `display: none` when inactive (keeps the xterm canvas mounted and the PTY alive).

**`TerminalPane`** — manages pane height state (`useState(280)`). Drag resize is implemented with `mousedown` → `mousemove` on `window` (to handle fast drags that leave the handle), clamped between `MIN_HEIGHT (100px)` and `MAX_HEIGHT_RATIO (60%) × innerHeight`.

**`TerminalWindow`** — uses refs for drag and resize state to avoid re-renders during pointer movement. Both drag and resize attach `mousemove` / `mouseup` listeners to `window` so the gesture continues if the pointer leaves the window boundary.

### 3.3 `web-terminal-server`

**`startTerminalServer(opts)`** — async factory that:
1. Creates an Express app with `GET /health`.
2. Wraps it in `http.createServer` and attaches a `WebSocketServer`.
3. On each WebSocket `connection` event: validates origin, calls `resolveShell`, calls `buildEnv`, spawns a `node-pty` child.
4. Wires child `onData` → `ws.send(output)` and `ws.onmessage` → `child.write` / `child.resize`.
5. On WS `close` → `child.kill()`.
6. Resolves the `Promise` when `httpServer.listen` fires, returning a `stop()` function.

**`resolveShell(override?)`** — platform-aware shell picker:

```
Windows          → { cmd: 'cmd.exe',  args: [],          setPs1: false }
Linux / macOS    → { cmd: $SHELL||'/bin/bash', args: ['--login'], setPs1: true }
override present → replaces cmd only; args/setPs1 follow platform defaults
```

**`buildEnv(extra?, setPs1?)`** — filters `process.env` (removes `undefined` values), adds `TERM=xterm-256color` and `COLORTERM=truecolor`, optionally injects a `PS1` prompt string for a green working-directory display, then merges caller-supplied `extra` values.

**`cli.ts`** — calls `parseArgs` (Node 18 built-in) then delegates to `startTerminalServer`. No framework dependency.

---

## 4. Data Flow

### 4.1 Session startup

```
User clicks "Terminal"
  → togglePane() [store]
  → openPane() creates a session via addSession() → id = nanoid()
  → TerminalPane renders, maps sessions → <TerminalSession>
  → TerminalSession useEffect fires
  → new WebTerminal({ container, wsUrl })
    → new WebSocket('ws://localhost:3001')
    → WebSocket onopen: status → 'connected'
  → Server: wss 'connection' event
    → origin check
    → resolveShell() → bash args
    → buildEnv()
    → pty.spawn(cmd, args, { cwd, env, cols:80, rows:24 })
    → child.onData → send { type:'output', data }
```

### 4.2 Keystroke

```
User presses key
  → xterm internal key handler → term.onData fires
  → WebTerminal: ws.send({ type:'input', data:'<char>' })
  → Server: ws 'message' → child.write(data)
  → PTY master → shell stdin
  → Shell produces output → PTY master → child.onData
  → Server: ws.send({ type:'output', data:'<ANSI>' })
  → WebTerminal: ws.onmessage → term.write(data)
  → xterm renders to canvas
```

### 4.3 Resize

```
Container size changes (pane drag / window resize / tab switch)
  → ResizeObserver callback fires
  → fitAddon.fit() → recalculates cols × rows from container px dimensions
  → ws.send({ type:'resize', cols, rows })
  → Server: child.resize(cols, rows)
  → Shell receives SIGWINCH, adjusts line wrapping
```

---

## 5. WebSocket Protocol

### Frame format

All frames are single-line UTF-8 JSON objects. Neither the client nor the server sends multi-line JSON or binary frames.

### Message catalogue

| Direction | `type` | Additional fields | Semantics |
|---|---|---|---|
| C → S | `"input"` | `data: string` | Raw keystrokes; one or more characters per frame |
| C → S | `"resize"` | `cols: number`, `rows: number` | New terminal dimensions in character cells |
| S → C | `"output"` | `data: string` | Shell output; may contain ANSI escape sequences |

The `data` field in `output` frames is passed directly to `xterm.Terminal.write()`. The client never parses ANSI itself.

### Connection lifecycle

```
Browser                      Server
  │── WS upgrade ──────────►  │
  │                           │  spawn PTY child
  │◄── (shell prompt) ──────  │  child.onData → output frame
  │── input frame ──────────► │  child.write()
  │── resize frame ──────────►│  child.resize()
  │◄── output frames ────────  │
  │                           │
  │── WS close ─────────────► │  child.kill()
  │                           │  (session ends)
```

---

## 6. Styling System

### Philosophy

The React package ships self-contained CSS so that the host application does not need Tailwind, CSS Modules, or any other styling framework.

### CSS class naming

All class names use the `wt-` prefix to avoid collisions:

| Class | Element |
|---|---|
| `.wt-pane` | Outermost pane container (flex column) |
| `.wt-drag-handle` | 4 px tall resize strip at the top of the pane |
| `.wt-tabbar` | Horizontal tab bar strip |
| `.wt-tabbar-label` | Static "TERMINAL" label |
| `.wt-tabs` | Scrollable container for tab buttons |
| `.wt-tab` | Individual tab button |
| `.wt-tab.wt-tab-active` | Active (foreground) tab |
| `.wt-tab-close` | `✕` span inside each tab |
| `.wt-tab-add` | `+` button to add a new session |
| `.wt-tabbar-actions` | Right-aligned action buttons (pop-out, close pane) |
| `.wt-action-btn` | Individual action button |
| `.wt-sessions` | Container for `<TerminalSession>` elements |
| `.wt-empty` | Empty-state message shown when no sessions exist |

`TerminalWindow` uses **inline styles only** (no class names) because its position and size are driven by JavaScript state and cannot be expressed in static CSS.

### xterm CSS

`@xterm/xterm/css/xterm.css` is not bundled into `web-terminal-react/styles.css`. It must be imported separately by the host application. This avoids duplicating the CSS when a host app also uses xterm directly.

---

## 7. TypeScript Configuration

### Base (`tsconfig.base.json`)

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM"],
    "module": "ESNext",
    "moduleResolution": "bundler",   // Vite-compatible
    "allowImportingTsExtensions": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true,
    "jsx": "react-jsx"
  }
}
```

### Server override (`packages/server/tsconfig.json`)

```jsonc
{
  "compilerOptions": {
    "module": "NodeNext",
    "moduleResolution": "NodeNext"  // required for Node.js ESM with .js extensions
  }
}
```

### React package path alias (`packages/react/tsconfig.json`)

```jsonc
{
  "compilerOptions": {
    "paths": {
      "web-terminal-core": ["../core/src/index.ts"]
    }
  }
}
```

This allows `import { WebTerminal } from 'web-terminal-core'` in `TerminalSession.tsx` to resolve at typecheck time without publishing or building the core package first.

### Demo Vite alias (`apps/demo/vite.config.ts`)

Vite resolve aliases map bare package names to source `.ts` files. CSS subpath exports require explicit alias entries that must appear **before** the bare-name aliases in the ordered array, because Vite performs string prefix matching:

```ts
resolve: {
  alias: [
    { find: 'web-terminal-core/styles.css',  replacement: '…/packages/core/styles.css' },
    { find: 'web-terminal-react/styles.css', replacement: '…/packages/react/styles.css' },
    { find: 'web-terminal-core',  replacement: '…/packages/core/src/index.ts' },
    { find: 'web-terminal-react', replacement: '…/packages/react/src/index.ts' },
  ]
}
```

---

## 8. Build System

### npm workspaces

The monorepo uses npm workspaces. `npm install` at the root installs all packages and creates symlinks so that `web-terminal-core` and `web-terminal-react` resolve correctly in the demo.

### Development (no pre-build)

Because of the Vite and TypeScript path aliases, the demo runs directly against TypeScript source. `npm run dev` launches:
1. `tsx packages/server/src/cli.ts` — runs the server with `tsx` (TypeScript execution without compilation).
2. `vite` in `apps/demo/` — serves the demo app with HMR.

### Production build

```
packages/core   → tsc (compile TS to JS for consumers)
packages/react  → tsc (same)
packages/server → tsc --module NodeNext (ESM output with .js extensions)
apps/demo       → vite build (bundles everything into dist/)
```

The demo's `dist/` can be served by any static file server. The server binary is started separately.

---

## 9. Integration Patterns

### Pattern A — React, bottom-panel layout (most common)

```tsx
// Entry point: import CSS once
import '@xterm/xterm/css/xterm.css';
import 'web-terminal-react/styles.css';

// Root: wrap with provider
<TerminalProvider config={{ wsUrl: 'ws://localhost:3001' }}>
  <AppLayout />
</TerminalProvider>

// Layout component
function AppLayout() {
  const paneOpen = useTerminalStore(s => s.paneOpen);
  const windows  = useTerminalStore(s => s.windows);
  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100vh' }}>
      <Toolbar />        {/* contains togglePane() call */}
      <Main style={{ flex:1 }} />
      {paneOpen && <TerminalPane />}
      {windows.map(w => <TerminalWindow key={w.id} window={w} />)}
    </div>
  );
}
```

### Pattern B — Vanilla JS, single terminal

```ts
import { WebTerminal } from 'web-terminal-core';

const term = new WebTerminal({
  container: document.querySelector('#shell'),
  wsUrl: 'ws://localhost:3001',
});
term.focus();
window.addEventListener('beforeunload', () => term.destroy());
```

### Pattern C — Server embedded in an existing Express app

```ts
import express from 'express';
import { startTerminalServer } from 'web-terminal-server';

const app = express();
// … existing routes …
app.listen(8080, async () => {
  await startTerminalServer({ port: 3001, allowedOrigins: ['http://localhost:8080'] });
  console.log('App on :8080, terminal WS on :3001');
});
```

---

## 10. Security Considerations

### Origin validation

The server reads the `Origin` header on WebSocket upgrade. In development mode (`allowedOrigins: '*'`) all origins are allowed. In production, pass explicit origin strings:

```ts
startTerminalServer({ allowedOrigins: ['https://myapp.example.com'] })
```

Non-browser clients (e.g., automated tests using raw WebSocket) that send no `Origin` header are allowed regardless of the allowlist.

### Process isolation

Each WebSocket connection spawns a new child shell process under the OS user running the Node.js server. There is no cross-session isolation beyond standard OS process permissions. If multi-tenant isolation is required, run the server in a container or VM per user.

### No command filtering

Input is forwarded raw to the PTY. The shell process is responsible for access control (file permissions, sudo rules, etc.). There is intentionally no command allowlist — restricting commands at the WebSocket layer is fragile and easily bypassed.

### Network exposure

The PTY server should not be exposed directly to the public internet without authentication. Recommended deployment: behind a reverse proxy (nginx, Caddy, Traefik) that handles TLS termination and, optionally, authentication middleware.
