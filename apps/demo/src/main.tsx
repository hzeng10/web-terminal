import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { TerminalProvider } from "web-terminal-react";
import "@xterm/xterm/css/xterm.css";
import "web-terminal-react/styles.css";
import App from "./App";

const WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) ?? "ws://localhost:3001";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <TerminalProvider config={{ wsUrl: WS_URL }}>
      <App />
    </TerminalProvider>
  </StrictMode>
);
