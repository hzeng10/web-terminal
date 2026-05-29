export type { TerminalTheme, WsMessage } from "web-terminal-core";

export interface TerminalConfig {
  wsUrl: string;
  theme?: import("web-terminal-core").TerminalTheme;
}

export interface SessionInfo {
  id: string;
  title: string;
}

export interface FloatingWindow {
  id: string;
  sessionId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
