# web-terminal

A standalone, VSCode-style web terminal — multiple tabs, resizable bottom pane, pop-out floating windows, and full PTY emulation. Framework-agnostic vanilla core with a thin React wrapper; designed to be dropped into any web application in minutes.

---

## Table of Contents

- [Packages](#packages)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Running on Linux / macOS](#running-on-linux--macos)
- [Running on Windows](#running-on-windows)
- [Integration — React](#integration--react)
- [Integration — Vanilla JS](#integration--vanilla-js)
- [Server Reference](#server-reference)
- [WebSocket Protocol](#websocket-protocol)
- [Features](#features)
- [Third-Party Libraries](#third-party-libraries)
- [License](#license)

---

## Packages

| Package | NPM name | Description |
|---|---|---|
| `packages/core` | `web-terminal-core` | Framework-agnostic `WebTerminal` class (xterm.js + WebSocket) |
| `packages/react` | `web-terminal-react` | React UI: `TerminalPane`, `TerminalWindow`, `useTerminalStore` |
| `packages/server` | `web-terminal-server` | Node.js PTY server — library `startTerminalServer()` and CLI |

---

## Prerequisites

### All platforms

| Requirement | Minimum | Notes |
|---|---|---|
| Node.js | 18 LTS | `node --version` |
| npm | 9 | bundled with Node 18 |
| Python 3 | 3.8 | required by `node-gyp` to compile `node-pty` |

### Linux / macOS — additional

```bash
# Debian / Ubuntu
sudo apt install build-essential python3

# Fedora / RHEL
sudo dnf install make gcc gcc-c++ python3

# macOS (Xcode command-line tools)
xcode-select --install
```

### Windows — additional

`node-pty` compiles native C++ code and requires the Microsoft C++ build tools.

**Option A — automatic (recommended for most developers)**

```cmd
npm install --global windows-build-tools
```

> Installs Visual Studio Build Tools and Python 2 in one step. Run in an **Administrator** Command Prompt.

**Option B — manual**

1. Install [Visual Studio Build Tools 2022](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022). Select the **"Desktop development with C++"** workload.
2. Install [Python 3](https://www.python.org/downloads/windows/) and ensure it is on `PATH`.
3. Configure npm to use the installed Python: `npm config set python python3`

---

## Getting Started

```bash
# 1. Clone and install
git clone <repo-url> web-terminal
cd web-terminal
npm install

# 2. Start everything
npm run dev
```

`npm run dev` starts the PTY server on **port 3001** and the demo app on **port 5173** concurrently. Open [http://localhost:5173](http://localhost:5173) and click **Terminal** in the toolbar.

---

## Running on Linux / macOS

### Development (source, with hot reload)

```bash
cd /path/to/web-terminal
npm install
npm run dev
```

The server logs appear in yellow; the Vite dev server logs in cyan.

### Production-style run

```bash
# Build the demo app
npm run build

# Start just the PTY server (it serves the WS endpoint only; host the demo via any static server)
node --import tsx/esm packages/server/src/cli.ts \
  --port 3001 \
  --workspace /home/user/myproject \
  --origin http://localhost:8080
```

Or with `tsx` installed globally (`npm i -g tsx`):

```bash
tsx packages/server/src/cli.ts --port 3001 --workspace /home/user/myproject
```

### Choosing a different shell

```bash
# zsh
tsx packages/server/src/cli.ts --shell /bin/zsh

# fish
tsx packages/server/src/cli.ts --shell /usr/bin/fish

# Use whatever $SHELL is set to (default behaviour when --shell is omitted)
tsx packages/server/src/cli.ts
```

---

## Running on Windows

### Development (Command Prompt or PowerShell)

```cmd
cd C:\path\to\web-terminal
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

> **Tip:** If you get `node-pty` build errors during `npm install`, see the [Windows prerequisites](#windows--additional) above and re-run `npm install` after installing the build tools.

### Production-style run (Command Prompt)

```cmd
npx tsx packages\server\src\cli.ts --port 3001 --workspace C:\Users\you\myproject
```

### Production-style run (PowerShell)

```powershell
npx tsx packages/server/src/cli.ts --port 3001 --workspace C:\Users\you\myproject
```

Forward slashes work in PowerShell on Windows for Node.js paths.

### Choosing a shell on Windows

The server defaults to `cmd.exe`. You can switch to PowerShell or, if WSL is installed, bash:

```cmd
REM PowerShell
npx tsx packages\server\src\cli.ts --shell powershell.exe

REM PowerShell 7+
npx tsx packages\server\src\cli.ts --shell pwsh.exe

REM WSL bash (requires WSL installed)
npx tsx packages\server\src\cli.ts --shell "C:\Windows\System32\bash.exe"
```

### Restricting to specific origins (production)

```cmd
npx tsx packages\server\src\cli.ts --port 3001 --origin http://localhost:5173 --origin https://myapp.example.com
```

---

## Integration — React

### 1. Install

```bash
npm install web-terminal-core web-terminal-react
npm install @xterm/xterm   # peer dependency of web-terminal-core
```

### 2. Add CSS imports to your entry point

```ts
import '@xterm/xterm/css/xterm.css';
import 'web-terminal-react/styles.css';
```

### 3. Wrap your app with `TerminalProvider`

```tsx
import { TerminalProvider } from 'web-terminal-react';

export default function Root() {
  return (
    <TerminalProvider config={{ wsUrl: 'ws://localhost:3001' }}>
      <App />
    </TerminalProvider>
  );
}
```

### 4. Place `TerminalPane` and `TerminalWindow` in your layout

```tsx
import { TerminalPane, TerminalWindow, useTerminalStore } from 'web-terminal-react';

function App() {
  const paneOpen  = useTerminalStore((s) => s.paneOpen);
  const togglePane = useTerminalStore((s) => s.togglePane);
  const windows   = useTerminalStore((s) => s.windows);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>

      {/* Your toolbar */}
      <header>
        <button onClick={togglePane}>Terminal</button>
      </header>

      {/* Your main content */}
      <main style={{ flex: 1 }} />

      {/* Bottom pane — renders below your content */}
      {paneOpen && <TerminalPane />}

      {/* Floating pop-out windows — render at fixed position, z-index 9000 */}
      {windows.map((w) => <TerminalWindow key={w.id} window={w} />)}
    </div>
  );
}
```

### 5. Optional — custom theme

```tsx
<TerminalProvider config={{
  wsUrl: 'ws://localhost:3001',
  theme: {
    background: '#0d1117',
    foreground: '#e6edf3',
    cursor: '#58a6ff',
    selectionBackground: '#264f78',
  },
}}>
```

### Store actions (full reference)

```ts
const {
  paneOpen,         // boolean
  sessions,         // SessionInfo[]  — {id, title}[]
  activeSessionId,  // string | null
  windows,          // FloatingWindow[]

  openPane,         // () => void  — open pane, create a session if none exists
  closePane,        // () => void
  togglePane,       // () => void
  addSession,       // () => string  — returns new session id
  removeSession,    // (id: string) => void
  setActiveSession, // (id: string) => void
  popOutSession,    // (id: string) => void  — detaches tab to floating window
  closeWindow,      // (id: string) => void
  updateWindowPos,  // (id, x, y) => void
  updateWindowSize, // (id, w, h) => void
} = useTerminalStore.getState();
```

---

## Integration — Vanilla JS

Use `web-terminal-core` when you don't use React or want full control over the UI.

```ts
import { WebTerminal } from 'web-terminal-core';
import '@xterm/xterm/css/xterm.css';

const term = new WebTerminal({
  container: document.getElementById('term')!,  // must be a positioned div with explicit height
  wsUrl: 'ws://localhost:3001',
  theme: { background: '#0d1117' },             // optional, partial TerminalTheme
  fontFamily: 'JetBrains Mono, monospace',       // optional
  fontSize: 14,                                  // optional (default 13)
  scrollback: 5000,                              // optional (default 2000)
});

// Connection status callback
const off = term.onStatusChange((status) => {
  // status: 'connecting' | 'connected' | 'disconnected' | 'error'
  document.title = `Terminal (${status})`;
});

term.fit();    // recalculate columns/rows from container size (call after layout changes)
term.focus();  // give keyboard focus to the terminal

// Cleanup
off();          // unsubscribe status listener
term.destroy(); // close WS, disconnect ResizeObserver, dispose xterm
```

**Container requirements:**

```html
<div id="term" style="width: 800px; height: 400px; overflow: hidden;"></div>
```

The container must have an explicit pixel height (or be inside a flex/grid cell with a defined height). xterm.js calculates column/row counts from the container's bounding rect.

---

## Server Reference

### Programmatic API

```ts
import { startTerminalServer, ServerOptions } from 'web-terminal-server';

const stop = await startTerminalServer({
  port: 3001,                                     // default: 3001
  workspace: '/home/user/project',                // default: os.homedir()
  shell: '/bin/zsh',                              // default: $SHELL or /bin/bash (*nix), cmd.exe (Win)
  shellArgs: ['--login', '--noprofile'],           // override default shell args
  env: { NODE_ENV: 'development', MY_VAR: 'x' }, // merged into inherited process.env
  allowedOrigins: ['http://localhost:5173'],       // or '*' (default) to allow all origins
});

// Graceful shutdown
await stop();
```

### CLI reference

```
web-terminal-server [options]

Options:
  -p, --port <number>      WebSocket port to listen on (default: 3001)
  -w, --workspace <path>   Initial working directory for all shell sessions (default: cwd)
  -s, --shell <path>       Shell executable path
                             Linux/macOS default: $SHELL or /bin/bash
                             Windows default:     cmd.exe
  -o, --origin <url>       Allowed CORS origin; repeat flag for multiple origins
                             Omit to allow all origins (suitable for local dev)
  -h, --help               Print this help

Examples:
  tsx packages/server/src/cli.ts
  tsx packages/server/src/cli.ts --port 4000 --workspace ~/dev
  tsx packages/server/src/cli.ts --shell /bin/zsh --origin http://localhost:5173
```

### HTTP endpoint

```
GET /health  →  200  { "ok": true }
```

Use this for health checks and readiness probes.

---

## WebSocket Protocol

All frames are newline-free UTF-8 JSON. Each WebSocket connection corresponds to exactly one PTY child process; the child is killed when the connection closes.

**Client → Server**

```jsonc
{ "type": "input",  "data": "<raw keystrokes>" }
{ "type": "resize", "cols": 120, "rows": 30 }
```

**Server → Client**

```jsonc
{ "type": "output", "data": "<ANSI escape sequences + text>" }
```

The `output` data is written directly to xterm.js via `term.write()`. The client never parses ANSI sequences; xterm handles all rendering.

---

## Features

| Feature | Description |
|---|---|
| Full PTY emulation | Real shell process via `node-pty`; history (↑/↓), tab completion, Ctrl+C, interactive REPLs (python, node, vim) all work natively |
| Multiple tabs | Add (`+`), close (`✕`), switch; each tab is an independent PTY session with its own process and scrollback |
| Resizable pane | Drag the top edge of the bottom panel; bounded between 100 px and 60% of viewport height |
| Pop-out windows | Click `⬜` to detach the active tab into a draggable, SE-resizable floating window |
| Auto-copy on select | Selecting text with the mouse immediately copies it to the clipboard |
| Smart Ctrl+C | If text is selected, Ctrl+C copies it; otherwise sends interrupt to the shell |
| Theme override | Pass a `TerminalTheme` object to override background, foreground, cursor, or selection colours |
| Scrollback | 2000 lines per session (configurable via `scrollback` option in `WebTerminal`) |
| Cross-platform | Linux, macOS, Windows 11 (cmd.exe, PowerShell, WSL bash) |
| Drop-in CSS | No Tailwind or CSS framework required in the host app — import one CSS file |

---

## Third-Party Libraries

All packages listed below are commercially usable under permissive open-source licenses.

| Package | Version | License | Commercial Use | Used In |
|---|---|---|---|---|
| @xterm/xterm | ^6.0.0 | MIT | ✅ Yes | `web-terminal-core` |
| @xterm/addon-fit | ^0.11.0 | MIT | ✅ Yes | `web-terminal-core` |
| ws | ^8.21.0 | MIT | ✅ Yes | `web-terminal-server` |
| node-pty | ^1.1.0 | MIT | ✅ Yes | `web-terminal-server` |
| express | ^5.2.1 | MIT | ✅ Yes | `web-terminal-server` |
| react | ^18.3.1 | MIT | ✅ Yes | `web-terminal-react` (peer) |
| react-dom | ^18.3.1 | MIT | ✅ Yes | `web-terminal-react` (peer) |
| zustand | ^5.0.13 | MIT | ✅ Yes | `web-terminal-react` |
| nanoid | ^5.1.11 | MIT | ✅ Yes | `web-terminal-react` |
| typescript | ^5.8.0 | Apache-2.0 | ✅ Yes | dev only |
| vite | ^8.0.13 | MIT | ✅ Yes | dev only (demo) |
| @vitejs/plugin-react | ^6.0.2 | MIT | ✅ Yes | dev only (demo) |
| tsx | ^4.22.3 | MIT | ✅ Yes | dev only |
| concurrently | ^9.2.1 | MIT | ✅ Yes | dev only |

---

## License

MIT — see [LICENSE](./LICENSE).
