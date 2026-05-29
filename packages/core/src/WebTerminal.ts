import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { DEFAULT_THEME } from "./theme";
import type { TerminalTheme } from "./theme";
import type { WsMessage } from "./protocol";

export interface WebTerminalOptions {
  container: HTMLElement;
  wsUrl: string;
  theme?: Partial<TerminalTheme>;
  fontFamily?: string;
  fontSize?: number;
  scrollback?: number;
}

export type ConnectionStatus = "connecting" | "connected" | "disconnected" | "error";

export class WebTerminal {
  private term: Terminal;
  private fitAddon: FitAddon;
  private ws: WebSocket;
  private ro: ResizeObserver;
  private disposables: Array<{ dispose(): void }> = [];
  private statusListeners: Array<(s: ConnectionStatus) => void> = [];

  constructor(opts: WebTerminalOptions) {
    const theme = { ...DEFAULT_THEME, ...opts.theme };

    this.term = new Terminal({
      theme,
      cursorBlink: true,
      fontFamily: opts.fontFamily ?? 'Menlo, Consolas, "Courier New", monospace',
      fontSize: opts.fontSize ?? 13,
      scrollback: opts.scrollback ?? 2000,
    });

    this.fitAddon = new FitAddon();
    this.term.loadAddon(this.fitAddon);
    this.term.open(opts.container);
    this.fitAddon.fit();

    this.term.attachCustomKeyEventHandler((ev: KeyboardEvent) => {
      if (ev.type === "keydown" && ev.ctrlKey && (ev.key === "c" || ev.key === "C")) {
        const sel = this.term.getSelection();
        if (sel) { copyToClipboard(sel); return false; }
      }
      return true;
    });

    this.disposables.push(
      this.term.onSelectionChange(() => {
        const sel = this.term.getSelection();
        if (sel) copyToClipboard(sel);
      })
    );

    this.ws = new WebSocket(opts.wsUrl);
    this.notifyStatus("connecting");

    this.ws.onopen = () => this.notifyStatus("connected");
    this.ws.onclose = () => {
      this.notifyStatus("disconnected");
      this.term.write("\r\n\x1b[31m[disconnected]\x1b[0m\r\n");
    };
    this.ws.onerror = () => {
      this.notifyStatus("error");
      this.term.write(
        "\r\n\x1b[31m[connection error — is the terminal server running?]\x1b[0m\r\n"
      );
    };
    this.ws.onmessage = (event) => {
      let msg: WsMessage;
      try { msg = JSON.parse(event.data as string) as WsMessage; } catch { return; }
      if (msg.type === "output") this.term.write(msg.data);
    };

    this.disposables.push(
      this.term.onData((data: string) => {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: "input", data } as WsMessage));
        }
      })
    );

    this.ro = new ResizeObserver(() => {
      this.fitAddon.fit();
      if (this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({ type: "resize", cols: this.term.cols, rows: this.term.rows } as WsMessage)
        );
      }
    });
    this.ro.observe(opts.container);
  }

  fit(): void { this.fitAddon.fit(); }
  focus(): void { this.term.focus(); }

  onStatusChange(cb: (s: ConnectionStatus) => void): () => void {
    this.statusListeners.push(cb);
    return () => { this.statusListeners = this.statusListeners.filter((l) => l !== cb); };
  }

  private notifyStatus(s: ConnectionStatus): void {
    this.statusListeners.forEach((l) => l(s));
  }

  destroy(): void {
    this.disposables.forEach((d) => d.dispose());
    this.ro.disconnect();
    this.ws.close();
    this.term.dispose();
  }
}

function copyViaTextarea(text: string): void {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try { document.execCommand("copy"); } catch { /* ignore */ }
  document.body.removeChild(ta);
}

function copyToClipboard(text: string): void {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).catch(() => copyViaTextarea(text));
  } else {
    copyViaTextarea(text);
  }
}
