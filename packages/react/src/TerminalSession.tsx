import { useEffect, useRef } from "react";
import { WebTerminal } from "web-terminal-core";
import { useTerminalConfig } from "./TerminalProvider";

interface Props {
  sessionId: string;
  active: boolean;
}

export default function TerminalSession({ sessionId, active }: Props) {
  const config = useTerminalConfig();
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<WebTerminal | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new WebTerminal({
      container: el,
      wsUrl: config.wsUrl,
      theme: config.theme,
    });
    termRef.current = term;

    return () => {
      term.destroy();
      termRef.current = null;
    };
  }, [config.wsUrl]); // re-mount only when WS URL changes

  useEffect(() => {
    if (active) {
      // slight delay so the container has finished becoming visible
      setTimeout(() => termRef.current?.fit(), 50);
    }
  }, [active]);

  return (
    <div
      ref={containerRef}
      style={{ display: active ? "block" : "none", height: "100%", overflow: "hidden" }}
      data-session-id={sessionId}
    />
  );
}
