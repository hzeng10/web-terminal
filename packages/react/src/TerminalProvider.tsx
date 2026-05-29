import { createContext, useContext } from "react";
import type { TerminalConfig } from "./types";

const TerminalConfigCtx = createContext<TerminalConfig | null>(null);

interface Props {
  config: TerminalConfig;
  children: React.ReactNode;
}

export function TerminalProvider({ config, children }: Props) {
  return <TerminalConfigCtx.Provider value={config}>{children}</TerminalConfigCtx.Provider>;
}

export function useTerminalConfig(): TerminalConfig {
  const ctx = useContext(TerminalConfigCtx);
  if (!ctx) throw new Error("useTerminalConfig must be used inside <TerminalProvider>");
  return ctx;
}
