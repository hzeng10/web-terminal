# Web Terminal — Requirements Specification

## 1. Overview

A browser-based terminal that provides behaviour equivalent to the integrated terminal in Visual Studio Code. It runs as a standalone tool and is designed to be embedded inside any web application with minimal integration effort. The terminal connects to a backend server that spawns real shell processes via a pseudo-terminal (PTY), giving full interactive shell behaviour in the browser.

### Goals

- Deliver the same user experience as a native terminal embedded in an IDE.
- Be self-contained and easy to integrate: one import, one CSS file, one server process.
- Support commercial use: all dependencies must be under MIT, Apache-2.0, BSD, or ISC licenses.
- Run without modification on Linux, macOS, and Windows.

### Non-Goals (v1)

- Persistent sessions that survive a WebSocket disconnect.
- Multi-user access control or authentication.
- TLS/WSS termination (expected to be handled by a reverse proxy in production).
- Recording/playback of terminal sessions.

---

## 2. Functional Requirements

### FR-1 — Terminal Emulation

| ID | Requirement |
|---|---|
| FR-1.1 | The terminal shall render all standard ANSI/VT100/VT220 escape sequences, including colour, bold, underline, cursor positioning, and alternate screen mode. |
| FR-1.2 | The terminal shall support the full xterm-256color palette and true-colour (24-bit) colour codes. |
| FR-1.3 | All user keystrokes shall be forwarded verbatim to the shell process via a PTY master, including Ctrl sequences, arrow keys, and function keys. |
| FR-1.4 | The shell process shall receive terminal size (columns × rows) immediately on connection and on every subsequent resize. |
| FR-1.5 | Shell features that require a proper TTY — command history (↑/↓), tab completion, job control (Ctrl+C, Ctrl+Z), and interactive programs (vim, python REPL, node REPL) — shall work without any special handling in the client. |
| FR-1.6 | Each browser-side terminal session shall maintain a scrollback buffer of at least 2000 lines. |
| FR-1.7 | The cursor shall blink and be styled to match the configured theme. |

### FR-2 — Multi-Session (Tabs)

| ID | Requirement |
|---|---|
| FR-2.1 | The user shall be able to open multiple terminal sessions simultaneously, each displayed as a labelled tab. |
| FR-2.2 | Tabs shall be labelled "Terminal N" where N is a sequential number. |
| FR-2.3 | The user shall be able to create a new session by clicking a `+` button. |
| FR-2.4 | The user shall be able to close any session by clicking its `✕` button. Closing the last session shall hide the terminal pane. |
| FR-2.5 | The user shall be able to switch between sessions by clicking a tab. |
| FR-2.6 | Inactive sessions shall remain mounted and connected so that their processes continue running and their scrollback is preserved. |
| FR-2.7 | Each session shall correspond to exactly one independent shell process on the server. |

### FR-3 — Resizable Bottom Pane

| ID | Requirement |
|---|---|
| FR-3.1 | The terminal shall be displayed as a panel anchored to the bottom of the viewport. |
| FR-3.2 | A drag handle at the top of the pane shall allow the user to resize its height by dragging. |
| FR-3.3 | The minimum pane height shall be 100 px. |
| FR-3.4 | The maximum pane height shall be 60% of the current viewport height. |
| FR-3.5 | The PTY column/row count shall update automatically whenever the pane is resized. |
| FR-3.6 | The pane shall be hideable via a close (`✕`) button in the tab bar. |
| FR-3.7 | A button (e.g. in the host app's toolbar) shall allow reopening the pane. Reopening shall resume existing sessions rather than creating new ones. |

### FR-4 — Pop-Out Floating Windows

| ID | Requirement |
|---|---|
| FR-4.1 | The user shall be able to detach any tab from the bottom pane into a standalone floating window by clicking a pop-out button (`⬜`). |
| FR-4.2 | A floating window shall display a draggable title bar with the session name and a close (`✕`) button. |
| FR-4.3 | The user shall be able to reposition a floating window by dragging its title bar. |
| FR-4.4 | The user shall be able to resize a floating window by dragging a handle in its bottom-right corner. |
| FR-4.5 | A floating window shall have a minimum size of 300 × 200 px. |
| FR-4.6 | Multiple floating windows may coexist simultaneously. |
| FR-4.7 | Floating windows shall be rendered above all other page content (z-index ≥ 9000). |
| FR-4.8 | Closing a floating window shall terminate the associated shell session. |

### FR-5 — Clipboard Integration

| ID | Requirement |
|---|---|
| FR-5.1 | Selecting text in the terminal with the mouse shall automatically copy it to the system clipboard. |
| FR-5.2 | Pressing Ctrl+C when text is selected shall copy the selection to the clipboard and cancel the selection; it shall NOT send an interrupt signal to the shell. |
| FR-5.3 | Pressing Ctrl+C when no text is selected shall send an interrupt (`ETX`, `0x03`) to the shell. |
| FR-5.4 | The implementation shall use the Clipboard API where available and fall back to `execCommand('copy')` for older browsers. |

### FR-6 — Theming

| ID | Requirement |
|---|---|
| FR-6.1 | The terminal shall apply a default dark colour scheme modelled on VS Code's default dark theme. |
| FR-6.2 | The consumer shall be able to override any subset of colours: `background`, `foreground`, `cursor`, and `selectionBackground`. |
| FR-6.3 | Theme configuration shall be provided at initialisation time and apply to all sessions. |

### FR-7 — Integration API

| ID | Requirement |
|---|---|
| FR-7.1 | A framework-agnostic JavaScript class (`WebTerminal`) shall be provided for integrating the terminal into non-React environments (Vue, Svelte, plain HTML). |
| FR-7.2 | A React component set (`TerminalProvider`, `TerminalPane`, `TerminalWindow`) shall be provided for React applications. |
| FR-7.3 | The React UI shall require only two CSS imports from the host application: `@xterm/xterm/css/xterm.css` and `web-terminal-react/styles.css`. No CSS framework (e.g. Tailwind) shall be required. |
| FR-7.4 | A programmatic Node.js API (`startTerminalServer(opts)`) shall allow embedding the PTY server in-process within an existing Node application. |
| FR-7.5 | A CLI (`web-terminal-server`) shall allow starting the PTY server as a standalone process with options for port, workspace directory, shell executable, and allowed origins. |
| FR-7.6 | The server shall expose a `GET /health` HTTP endpoint returning `{ "ok": true }` for health checks. |

### FR-8 — Connection Management

| ID | Requirement |
|---|---|
| FR-8.1 | The terminal shall display a connection status message (red, in-band) when the WebSocket connection is lost. |
| FR-8.2 | The terminal shall display an error message if the shell process cannot be started. |
| FR-8.3 | Closing a browser tab or destroying a terminal session shall send a WebSocket close frame, which shall cause the server to kill the associated shell process. |

---

## 3. Non-Functional Requirements

### NFR-1 — Commercial Compatibility

All runtime and build-time third-party dependencies shall use MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, or ISC licenses. The project itself shall be MIT-licensed. A complete license table (name, version, license, commercial-use confirmation) shall be maintained in `README.md`.

### NFR-2 — Cross-Platform

The server shall run on:
- Linux (x64, arm64)
- macOS (x64, Apple Silicon)
- Windows 10/11 (x64)

The browser client shall run in all modern evergreen browsers: Chrome, Firefox, Safari, Edge.

### NFR-3 — Easy Integration

- A new React app integration shall require no more than 10 lines of code beyond installing the npm packages.
- The vanilla JS integration shall require no more than 5 lines of code beyond the import.
- No global CSS overrides, CSS custom properties, or theme tokens shall be required from the host app.

### NFR-4 — Performance

- First keystroke from user input to shell echo shall introduce no more than one additional network round-trip beyond the raw WebSocket latency.
- The client bundle contributed by `web-terminal-core` and `web-terminal-react` shall not exceed 600 kB uncompressed (including xterm.js).

### NFR-5 — Security Baseline

- The server shall validate the `Origin` header on WebSocket upgrade requests against a configurable allowlist. In production, wildcard (`*`) should be replaced with explicit origins.
- The server shall not execute commands on behalf of the user — it forwards raw keystrokes to the PTY. The shell process runs with the same OS permissions as the Node server process.

---

## 4. WebSocket Protocol Contract

### Transport

- Protocol: WebSocket (ws:// or wss://)
- Frame format: UTF-8 JSON, single-line (no embedded newlines in the JSON envelope)
- One connection = one shell session

### Message types

**Client → Server**

```
{ "type": "input",  "data": string }              // raw keystrokes (one or more characters)
{ "type": "resize", "cols": number, "rows": number } // terminal dimensions in character cells
```

**Server → Client**

```
{ "type": "output", "data": string }  // UTF-8 text, may contain ANSI escape sequences
```

---

## 5. Platform-Specific Behaviour

### Shell selection

| Platform | Default shell | Override |
|---|---|---|
| Linux / macOS | `$SHELL` env var, falling back to `/bin/bash` | `--shell /bin/zsh` |
| Windows | `cmd.exe` | `--shell powershell.exe` or `--shell pwsh.exe` |

### Shell startup

On Linux/macOS the shell is launched with `--login` so that `~/.bash_profile` / `~/.zprofile` is sourced. A custom `PS1` prompt is injected (green working directory) unless the shell's own profile overrides it.

### PTY initial size

All new sessions start at 80 columns × 24 rows. The first `resize` message from the client (sent on mount) updates this to the actual container dimensions.

---

## 6. Acceptance Criteria

| ID | Criterion |
|---|---|
| AC-1 | Typing `ls -la` in a tab shows colour-coded directory listing. |
| AC-2 | Pressing ↑ recalls the previous command. |
| AC-3 | Tab completion works for file names and commands. |
| AC-4 | Running `python3` opens an interactive REPL; `exit()` returns to the shell prompt. |
| AC-5 | Opening `vim` and pressing `:q` exits cleanly back to the shell. |
| AC-6 | Dragging the pane handle resizes the pane and the xterm canvas re-fits with no visible glitch. |
| AC-7 | Clicking `+` opens a second tab with an independent shell (different `$$` output from `echo $$`). |
| AC-8 | Clicking `⬜` moves the active tab to a floating window; the floating window is draggable and resizable. |
| AC-9 | Selecting text auto-copies; Ctrl+C with selection copies; Ctrl+C without selection sends interrupt. |
| AC-10 | Killing the server while the terminal is open shows `[disconnected]` in red inside the terminal. |
| AC-11 | `curl http://localhost:3001/health` returns `{"ok":true}`. |
| AC-12 | On Windows, `cmd.exe` opens by default; `dir` and `cd` work correctly. |
