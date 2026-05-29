import { createServer } from "http";
import { WebSocketServer, WebSocket } from "ws";
import express from "express";
import { existsSync } from "fs";
import { homedir } from "os";
import * as pty from "node-pty";
import { resolveShell, buildEnv } from "./pty.js";
import type { WsMessage } from "./protocol.js";

export interface ServerOptions {
  port?: number;
  workspace?: string;
  shell?: string;
  shellArgs?: string[];
  env?: Record<string, string>;
  /** Origins to allow. Pass '*' to allow all (default). */
  allowedOrigins?: string[] | "*";
}

export async function startTerminalServer(opts: ServerOptions = {}): Promise<() => Promise<void>> {
  const {
    port = 3001,
    workspace,
    shell: shellOverride,
    shellArgs: shellArgsOverride,
    env: extraEnv,
    allowedOrigins = "*",
  } = opts;

  const cwd = workspace && existsSync(workspace) ? workspace : homedir();

  const app = express();
  app.get("/health", (_req, res) => res.json({ ok: true }));

  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer });

  function isAllowed(origin: string | undefined): boolean {
    if (allowedOrigins === "*") return true;
    if (!origin) return true;
    return allowedOrigins.some((o) => origin.startsWith(o));
  }

  wss.on("connection", (ws: WebSocket, req) => {
    if (!isAllowed(req.headers.origin)) {
      ws.close(4001, "Forbidden origin");
      return;
    }

    const { cmd, args, setPs1 } = resolveShell(shellOverride);
    const resolvedArgs = shellArgsOverride ?? args;
    const env = buildEnv(extraEnv, setPs1);

    function send(msg: WsMessage) {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
    }

    let child: pty.IPty;
    try {
      child = pty.spawn(cmd, resolvedArgs, {
        name: "xterm-256color",
        cols: 80,
        rows: 24,
        cwd,
        env,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      send({
        type: "output",
        data:
          `\r\n\x1b[31m[terminal error] Could not start shell '${cmd}': ${msg}\x1b[0m\r\n` +
          `\r\n\x1b[33mCheck that your shell is correctly installed.\x1b[0m\r\n`,
      });
      ws.close();
      return;
    }

    child.onData((data: string) => send({ type: "output", data }));
    child.onExit(() =>
      send({ type: "output", data: "\r\n\x1b[31m[session ended]\x1b[0m\r\n" })
    );

    ws.on("message", (raw) => {
      let msg: { type: string; data?: string; cols?: number; rows?: number };
      try {
        msg = JSON.parse(raw.toString()) as typeof msg;
      } catch {
        return;
      }
      if (msg.type === "input" && typeof msg.data === "string") {
        child.write(msg.data);
      } else if (
        msg.type === "resize" &&
        typeof msg.cols === "number" &&
        typeof msg.rows === "number"
      ) {
        child.resize(msg.cols, msg.rows);
      }
    });

    ws.on("close", () => child.kill());
  });

  await new Promise<void>((resolve) => httpServer.listen(port, resolve));

  const { cmd } = resolveShell(shellOverride);
  console.log(`[web-terminal] listening on ws://localhost:${port}`);
  console.log(`[web-terminal] workspace: ${cwd}`);
  console.log(`[web-terminal] shell: ${cmd}`);

  return () =>
    new Promise<void>((resolve, reject) =>
      httpServer.close((err) => (err ? reject(err) : resolve()))
    );
}
